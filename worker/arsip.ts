import {
  ALAMAT, ATRIBUSI_BMKG, JEDA_BMKG_MS, KECAMATAN, gabungGempa, tautanPeringatanNtb, uraiGempa, uraiPeringatan, uraiPrakiraan,
} from "../bersama/bmkg";
import {
  ALAMAT_LINGKUNGAN, ATRIBUSI_LAUT, ATRIBUSI_PANAS, ATRIBUSI_UDARA, SATELIT_PANAS, alamatPanas, uraiLaut, uraiTitikPanas, uraiUdara, type SumberPanas,
} from "../bersama/lingkungan";
import { ATRIBUSI_BERITA } from "../bersama/berita";
import { ATRIBUSI_GENANGAN, alamatGenangan, potongDeret, potongGenangan, tanggalIso, uraiGenangan } from "../bersama/genangan";
import { ATRIBUSI_ORBIT, SATELIT, alamatOrbit, uraiOrbit, type Orbit } from "../bersama/orbit";
import { ATRIBUSI_BANDARA } from "../bersama/penerbangan";
import { ALAMAT_SUHU_LAUT, ATRIBUSI_SUHU_LAUT, uraiSuhuLaut } from "../bersama/suhu-laut";
import type { CatatanArsip, DeretLaut, DeretUdara, Gempa, Hasil, Peringatan, TitikPanas } from "../bersama/tipe";

export type Ambil = (url: string) => Promise<Response>;

export const MENIT = 60_000;
export const HARI = 24 * 60 * MENIT;
export const SIMPAN_HARI = 30;
const SLOT_MS = 15 * MENIT;
// BMKG kadang menolak server beberapa menit. Dua percobaan ulang selesai jauh sebelum ronde 15 menit berikutnya.
const COBA_BMKG = 3;
const JEDA_COBA_BMKG_MS = 3 * MENIT;
const ULANG_PRAKIRAAN_MS = 2 * 60 * MENIT;
// Paket gratis membatasi 50 permintaan keluar per panggilan, dan BMKG meminta jeda.
const PRAKIRAAN_SEKALI_JALAN = 18;
const WITA_MS = 8 * 60 * MENIT;
// Model Open-Meteo diperbarui beberapa jam sekali, dan satelit titik panas lewat beberapa kali sehari.
const ULANG_MODEL_MS = 55 * MENIT;
const ULANG_PANAS_MS = 25 * MENIT;
// Satu ronde genangan memakai 93 dari 10.000 panggilan gratis Open-Meteo per hari, jadi cukup tiga jam sekali.
const ULANG_GENANGAN_MS = 175 * MENIT;
// CelesTrak memblokir alamat yang mengunduh berkas yang sama lebih dari sekali dalam dua jam.
const ULANG_ORBIT_MS = 6 * 60 * MENIT;
const JEDA_ORBIT_MS = 125 * MENIT;
// Data NOAA terbit sekali sehari.
const ULANG_SUHU_LAUT_MS = 6 * 60 * MENIT;
const JEDA_SUHU_LAUT_MS = 30 * MENIT;
// Batas umur sebelum statusnya ditulis terlambat. Yang tidak disebut memakai 20 menit.
const SEGAR_MS: Record<string, number> = { laut: 180 * MENIT, udara: 180 * MENIT, panas: 180 * MENIT, berita: 90 * MENIT, genangan: 400 * MENIT, orbit: 2 * HARI, "suhu-laut": HARI };
const PANAS_MS = 3 * HARI;
// Langkah prakiraan berjarak 3 jam. Satu langkah di luar tepi hari diperlukan untuk jam di dekat tengah malam.
const LANGKAH_MS = 3 * 60 * MENIT;
const KOSONG = { laut: "{}", udara: "{}", berita: "[]", genangan: '{"hujan":{},"debit":{}}', orbit: "[]", "suhu-laut": "null" };
const ATRIBUSI: Record<string, string> = { laut: ATRIBUSI_LAUT, udara: ATRIBUSI_UDARA, panas: ATRIBUSI_PANAS, berita: ATRIBUSI_BERITA, penerbangan: ATRIBUSI_BANDARA, genangan: ATRIBUSI_GENANGAN, orbit: ATRIBUSI_ORBIT, "suhu-laut": ATRIBUSI_SUHU_LAUT };
export type JenisSalinan = "laut" | "udara" | "berita" | "genangan" | "orbit" | "suhu-laut";

const tunggu = (ms: number) => new Promise((lanjut) => setTimeout(lanjut, ms));
export const awalHariWita = (kini: number) => Math.floor((kini + WITA_MS) / HARI) * HARI - WITA_MS;
const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

export class Arsip {
  // Jawaban disimpan di memori sampai ronde berikutnya, karena paket gratis membatasi jumlah baris yang dibaca per hari.
  private siap = new Map<string, string>();

  constructor(private readonly sql: SqlStorage) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS gempa (kunci TEXT PRIMARY KEY, waktu INTEGER, isi TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS peringatan (id TEXT PRIMARY KEY, tautan TEXT, berlaku INTEGER, habis INTEGER, isi TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS langkah (kode TEXT, waktu INTEGER, isi TEXT, PRIMARY KEY (kode, waktu)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS desa (kode TEXT PRIMARY KEY, pada INTEGER, analisis TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS ambilan (jenis TEXT PRIMARY KEY, berhasil INTEGER, galat TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS salinan (jenis TEXT PRIMARY KEY, isi TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS panas (kunci TEXT PRIMARY KEY, waktu INTEGER, isi TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS dicoba (jenis TEXT PRIMARY KEY, pada INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS slot (pada INTEGER PRIMARY KEY) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS harian (jenis TEXT, hari TEXT, isi TEXT, PRIMARY KEY (jenis, hari)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS langkah_waktu ON langkah (waktu);
    `);
  }

  async catat(ambil: Ambil, kunciFirms?: string): Promise<void> {
    const segarkan = () => this.siap.clear();
    await Promise.all([this.catatBmkg(ambil).finally(segarkan), this.catatLingkungan(ambil, kunciFirms).finally(segarkan), this.catatOrbit(ambil), this.catatSuhuLaut(ambil)]);
  }

  private sekali(kunci: string, susun: () => string): string {
    let isi = this.siap.get(kunci);
    if (isi === undefined) this.siap.set(kunci, (isi = susun()));
    return isi;
  }

  // Salinan hari ini ditimpa tiap ronde, jadi yang tersisa di arsip adalah hitungan terakhir untuk hari itu.
  private simpanHari(jenis: string, isi: unknown): void {
    this.sql.exec("INSERT OR REPLACE INTO harian VALUES (?, ?, ?)", jenis, tanggalIso(Date.now()), JSON.stringify(isi));
  }

  private async catatLingkungan(ambil: Ambil, kunciFirms?: string): Promise<void> {
    const json = async (url: string) => JSON.parse(await this.baca(ambil, url)) as unknown;
    const simpan = (jenis: string, isi: unknown) => this.sql.exec("INSERT OR REPLACE INTO salinan VALUES (?, ?)", jenis, JSON.stringify(isi));
    const awal = awalHariWita(Date.now());
    const potong = <T extends DeretLaut | DeretUdara>(isi: Record<string, T>, dari: number) => Object.fromEntries(Object.entries(isi).map(([id, d]) => [id, potongDeret(d, dari, awal + HARI)]));
    if (this.umur("laut") > ULANG_MODEL_MS) {
      await this.coba("laut", async () => {
        const laut = uraiLaut(await json(ALAMAT_LINGKUNGAN.ombak), await json(ALAMAT_LINGKUNGAN.angin));
        simpan("laut", laut);
        this.simpanHari("laut", potong(laut, awal));
      });
    }
    if (this.umur("udara") > ULANG_MODEL_MS) {
      await this.coba("udara", async () => {
        const udara = uraiUdara(await json(ALAMAT_LINGKUNGAN.udara));
        simpan("udara", udara);
        // Kategori udara memakai rata-rata 24 jam, jadi hari sebelumnya ikut disimpan.
        this.simpanHari("udara", potong(udara, awal - HARI));
      });
    }
    if (this.umur("genangan") > ULANG_GENANGAN_MS) {
      await this.coba("genangan", async () => {
        const alamat = alamatGenangan(KECAMATAN);
        const bahan = uraiGenangan(KECAMATAN, await json(alamat.hujan), await json(alamat.debit));
        simpan("genangan", bahan);
        this.simpanHari("genangan", potongGenangan(bahan, awal));
      });
    }
    if (this.umur("panas") > ULANG_PANAS_MS) await this.coba("panas", () => this.catatPanas(ambil, kunciFirms));
    this.sql.exec("DELETE FROM panas WHERE waktu < ?", Date.now() - SIMPAN_HARI * HARI);
    this.sql.exec("DELETE FROM harian WHERE hari < ?", tanggalIso(Date.now() - SIMPAN_HARI * HARI));
  }

  // Percobaan yang gagal ikut dicatat, supaya jedanya tetap berlaku setelah server dinyalakan ulang.
  private bolehCoba(jenis: string, ulang: number, jeda: number): boolean {
    const pada = this.sql.exec<{ pada: number }>("SELECT pada FROM dicoba WHERE jenis = ?", jenis).toArray()[0]?.pada ?? 0;
    if (this.umur(jenis) < ulang || Date.now() - pada < jeda) return false;
    this.sql.exec("INSERT OR REPLACE INTO dicoba VALUES (?, ?)", jenis, Date.now());
    return true;
  }

  async catatOrbit(ambil: Ambil): Promise<void> {
    const lama = JSON.parse(this.isiSalinan("orbit")) as Orbit[];
    // CelesTrak kadang hanya menjawab sebagian. Yang belum lengkap dicoba lagi lebih cepat.
    if (!this.bolehCoba("orbit", lama.length < SATELIT.length ? JEDA_ORBIT_MS : ULANG_ORBIT_MS, JEDA_ORBIT_MS)) return;
    await this.coba("orbit", async () => {
      const hasil = await Promise.allSettled(SATELIT.map(async ({ id }) => uraiOrbit(await this.baca(ambil, alamatOrbit(id)), id)));
      const baru = hasil.flatMap((h) => (h.status === "fulfilled" ? [h.value] : []));
      const gagal = hasil.find((h) => h.status === "rejected");
      if (!baru.length) throw gagal!.reason;
      const isi = SATELIT.flatMap(({ id }) => [...baru, ...lama].find((o) => o.id === id) ?? []);
      this.sql.exec("INSERT OR REPLACE INTO salinan VALUES ('orbit', ?)", JSON.stringify(isi));
      return gagal ? String(gagal.reason).slice(0, 100) : "";
    });
  }

  async catatSuhuLaut(ambil: Ambil): Promise<void> {
    if (!this.bolehCoba("suhu-laut", ULANG_SUHU_LAUT_MS, JEDA_SUHU_LAUT_MS)) return;
    await this.coba("suhu-laut", async () => {
      this.sql.exec("INSERT OR REPLACE INTO salinan VALUES ('suhu-laut', ?)", JSON.stringify(uraiSuhuLaut(JSON.parse(await this.baca(ambil, ALAMAT_SUHU_LAUT)))));
    });
  }

  private async catatPanas(ambil: Ambil, kunci?: string): Promise<string> {
    if (!kunci) throw new Error("key FIRMS belum dipasang di Cloudflare");
    const gagal: string[] = [];
    const sumber = Object.keys(SATELIT_PANAS) as SumberPanas[];
    await Promise.all(
      sumber.map(async (s) => {
        try {
          for (const t of uraiTitikPanas(await this.baca(ambil, alamatPanas(kunci, s)), s)) {
            this.sql.exec("INSERT OR REPLACE INTO panas VALUES (?, ?, ?)", `${t.waktu} ${t.satelit} ${t.bujur} ${t.lintang}`, Date.parse(t.waktu), JSON.stringify(t));
          }
        } catch (galat) {
          gagal.push(`${SATELIT_PANAS[s]} ${String(galat).replaceAll(kunci, "")}`.slice(0, 80));
        }
      }),
    );
    if (gagal.length === sumber.length) throw new Error(gagal[0]);
    return gagal.join(", ");
  }

  private async catatBmkg(ambil: Ambil): Promise<void> {
    const kini = Date.now();
    let [gempa, peringatan] = [false, false];
    for (let ke = 0; ke < COBA_BMKG && !(gempa && peringatan); ke++) {
      if (ke) await tunggu(JEDA_COBA_BMKG_MS);
      gempa ||= await this.coba("gempa", () => this.catatGempa(ambil));
      await tunggu(JEDA_BMKG_MS);
      peringatan ||= await this.coba("peringatan", () => this.catatPeringatan(ambil));
    }
    if (gempa && peringatan) this.sql.exec("INSERT OR IGNORE INTO slot VALUES (?)", Math.floor(kini / SLOT_MS) * SLOT_MS);
    await this.coba("prakiraan", () => this.catatPrakiraan(ambil));
    const batas = kini - SIMPAN_HARI * HARI;
    this.sql.exec("DELETE FROM gempa WHERE waktu < ?", batas);
    this.sql.exec("DELETE FROM peringatan WHERE habis < ?", batas);
    this.sql.exec("DELETE FROM langkah WHERE waktu < ?", batas);
    this.sql.exec("DELETE FROM slot WHERE pada < ?", batas);
  }

  umur(jenis: string): number {
    return Date.now() - (this.sql.exec<{ berhasil: number | null }>("SELECT berhasil FROM ambilan WHERE jenis = ?", jenis).toArray()[0]?.berhasil ?? 0);
  }

  async coba(jenis: string, kerja: () => Promise<unknown>): Promise<boolean> {
    try {
      const kabar = await kerja();
      const sebagian = typeof kabar === "string" ? kabar : "";
      this.sql.exec("INSERT INTO ambilan VALUES (?1, ?2, ?3) ON CONFLICT(jenis) DO UPDATE SET berhasil = ?2, galat = ?3", jenis, Date.now(), sebagian);
      return true;
    } catch (galat) {
      this.sql.exec("INSERT INTO ambilan VALUES (?1, NULL, ?2) ON CONFLICT(jenis) DO UPDATE SET galat = ?2", jenis, String(galat).slice(0, 160));
      return false;
    }
  }

  async baca(ambil: Ambil, url: string): Promise<string> {
    const respons = await ambil(url);
    if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
    return respons.text();
  }

  private async catatGempa(ambil: Ambil): Promise<void> {
    const terbaru = uraiGempa(JSON.parse(await this.baca(ambil, ALAMAT.gempa)));
    await tunggu(JEDA_BMKG_MS);
    const dirasakan = uraiGempa(JSON.parse(await this.baca(ambil, ALAMAT.dirasakan)));
    for (const g of gabungGempa(terbaru, dirasakan)) {
      this.sql.exec("INSERT OR IGNORE INTO gempa VALUES (?, ?, ?)", `${g.waktu} ${g.bujur} ${g.lintang}`, Date.parse(g.waktu), JSON.stringify(g));
    }
  }

  private async catatPeringatan(ambil: Ambil): Promise<void> {
    for (const tautan of tautanPeringatanNtb(await this.baca(ambil, ALAMAT.peringatan)).slice(0, 5)) {
      if (this.sql.exec("SELECT 1 FROM peringatan WHERE tautan = ?", tautan).toArray().length) continue;
      await tunggu(JEDA_BMKG_MS);
      const p = uraiPeringatan(await this.baca(ambil, tautan), tautan);
      if (p) this.sql.exec("INSERT OR REPLACE INTO peringatan VALUES (?, ?, ?, ?, ?)", p.id, tautan, Date.parse(p.berlaku), Date.parse(p.habis), JSON.stringify(p));
    }
  }

  private async catatPrakiraan(ambil: Ambil): Promise<string> {
    const kini = Date.now();
    const dicatat = new Map(this.sql.exec<{ kode: string; pada: number; analisis: string | null }>("SELECT * FROM desa").toArray().map((d) => [d.kode, d]));
    const giliran = KECAMATAN.filter((k) => k.wakil && kini - (dicatat.get(k.kode)?.pada ?? 0) > ULANG_PRAKIRAAN_MS)
      .sort((a, b) => (dicatat.get(a.kode)?.pada ?? 0) - (dicatat.get(b.kode)?.pada ?? 0))
      .slice(0, PRAKIRAAN_SEKALI_JALAN);
    let berhasil = 0;
    let galatTerakhir = "";
    for (const k of giliran) {
      await tunggu(JEDA_BMKG_MS);
      try {
        const { analisis, langkah } = uraiPrakiraan(JSON.parse(await this.baca(ambil, ALAMAT.cuaca(k.wakil!.desa))));
        if (analisis !== (dicatat.get(k.kode)?.analisis ?? null) || !dicatat.has(k.kode)) {
          for (const l of langkah) this.sql.exec("INSERT OR REPLACE INTO langkah VALUES (?, ?, ?)", k.kode, l[0], JSON.stringify(l));
        }
        this.sql.exec("INSERT OR REPLACE INTO desa VALUES (?, ?, ?)", k.kode, Date.now(), analisis);
        berhasil++;
      } catch (galat) {
        galatTerakhir = String(galat).slice(0, 100);
        // Ditolak karena terlalu sering: sisanya menunggu ronde berikutnya.
        if (/HTTP (403|429)/.test(galatTerakhir)) break;
      }
    }
    if (berhasil === giliran.length) return "";
    const kabar = `${giliran.length - berhasil} dari ${giliran.length} belum terambil, ${galatTerakhir}`;
    if (!berhasil) throw new Error(kabar);
    return kabar;
  }

  bungkus<T>(jenis: string, data: T, berlakuPada: string | null): Hasil<T> {
    const catatan = this.sql.exec<{ berhasil: number | null }>("SELECT berhasil FROM ambilan WHERE jenis = ?", jenis).toArray()[0];
    const berhasil = catatan?.berhasil ?? null;
    return {
      sumber: "salinan server",
      status: berhasil === null ? "gagal" : Date.now() - berhasil <= (SEGAR_MS[jenis] ?? 20 * MENIT) ? "terbaru" : "terlambat",
      diambilPada: iso(berhasil),
      berlakuPada,
      atribusi: ATRIBUSI[jenis] ?? ATRIBUSI_BMKG,
      data,
    };
  }

  gempa(): Hasil<Gempa[]> {
    const data = this.sql.exec<{ isi: string }>("SELECT isi FROM gempa ORDER BY waktu DESC LIMIT 40").toArray().map((b) => JSON.parse(b.isi) as Gempa);
    return this.bungkus("gempa", data, data[0]?.waktu ?? null);
  }

  peringatan(): Hasil<Peringatan[]> {
    const data = this.sql
      .exec<{ isi: string }>("SELECT isi FROM peringatan WHERE habis > ? ORDER BY berlaku DESC", Date.now() - HARI)
      .toArray()
      .map((b) => JSON.parse(b.isi) as Peringatan);
    return this.bungkus("peringatan", data, data[0]?.berlaku ?? null);
  }

  // Langkah disimpan sebagai teks JSON dan disambung apa adanya, supaya hemat jatah CPU gratis.
  // Tanpa INDEXED BY, SQLite memilih menyapu seluruh arsip 30 hari untuk menghindari pengurutan.
  private langkahAntara(dari: number, sampai: number): { kode: string; pada: number; analisis: string | null; langkah: string }[] {
    return this.sql
      .exec<{ kode: string; pada: number; analisis: string | null; langkah: string }>(
        `SELECT d.kode, d.pada, d.analisis, group_concat(l.isi) AS langkah
         FROM (SELECT * FROM langkah INDEXED BY langkah_waktu WHERE waktu >= ? AND waktu < ? ORDER BY kode, waktu) l JOIN desa d ON d.kode = l.kode GROUP BY d.kode`,
        dari,
        sampai,
      )
      .toArray();
  }

  prakiraan(): string {
    // Kuncinya memuat tanggal, supaya setelah tengah malam langkah kemarin tidak ikut terkirim.
    const awal = awalHariWita(Date.now());
    return this.sekali(`prakiraan ${awal}`, () => {
      const baris = this.langkahAntara(awal - LANGKAH_MS, Number.MAX_SAFE_INTEGER);
      const analisis = baris.map((b) => b.analisis).filter((a) => a !== null).sort().at(-1) ?? null;
      const { data: _, ...kepala } = this.bungkus("prakiraan", null, analisis);
      const isi = baris.map((b) => `"${b.kode}":{"analisis":${JSON.stringify(b.analisis)},"diambilPada":"${iso(b.pada)}","langkah":[${b.langkah}]}`);
      return `${JSON.stringify(kepala).slice(0, -1)},"data":{${isi.join(",")}}}`;
    });
  }

  // Satu hari dari arsip, untuk mesin waktu. `tambahan` berisi berita, penerbangan, dan jejak dari pergerakan.ts.
  hari(awal: number, tambahan: string): string {
    const akhir = awal + HARI;
    const hari = tanggalIso(awal);
    const gabung = (kueri: string, ...isi: number[]) => `[${this.sql.exec<{ isi: string }>(kueri, ...isi).toArray().map((b) => b.isi).join(",")}]`;
    const model = Object.fromEntries(this.sql.exec<{ jenis: string; isi: string }>("SELECT jenis, isi FROM harian WHERE hari = ?", hari).toArray().map((b) => [b.jenis, b.isi]));
    const slot = this.sql.exec<{ pada: number }>("SELECT pada FROM slot WHERE pada >= ? AND pada < ? ORDER BY pada", awal, akhir).toArray().map((s) => s.pada);
    // Yang tersimpan hanya prakiraan terakhir untuk tiap jam, sehingga waktu hitung aslinya tidak ikut dikirim.
    const prakiraan = this.langkahAntara(awal - LANGKAH_MS, akhir + LANGKAH_MS).map((b) => `"${b.kode}":{"analisis":null,"diambilPada":"${iso(slot.at(-1) ?? awal)}","langkah":[${b.langkah}]}`);
    return `{"hari":"${hari}","slot":[${slot}],"gempa":${gabung("SELECT isi FROM gempa WHERE waktu < ? ORDER BY waktu DESC LIMIT 40", akhir)},"peringatan":${gabung("SELECT isi FROM peringatan WHERE habis > ? AND berlaku < ? ORDER BY berlaku DESC", awal, akhir)},"prakiraan":{${prakiraan.join(",")}},"laut":${model.laut ?? "{}"},"udara":${model.udara ?? "{}"},"genangan":${model.genangan ?? KOSONG.genangan},"panas":${gabung("SELECT isi FROM panas WHERE waktu >= ? AND waktu < ? ORDER BY waktu DESC LIMIT 600", awal - HARI, akhir)},${tambahan}}`;
  }

  // Disambung sebagai teks, sama seperti prakiraan.
  private isiSalinan(jenis: JenisSalinan): string {
    return this.sql.exec<{ isi: string }>("SELECT isi FROM salinan WHERE jenis = ?", jenis).toArray()[0]?.isi ?? KOSONG[jenis];
  }

  salinan(jenis: JenisSalinan): string {
    const isi = this.isiSalinan(jenis);
    const { data: _, ...kepala } = this.bungkus(jenis, null, null);
    return `${JSON.stringify(kepala).slice(0, -1)},"data":${isi}}`;
  }

  panas(): Hasil<TitikPanas[]> {
    const data = this.sql
      .exec<{ isi: string }>("SELECT isi FROM panas WHERE waktu > ? ORDER BY waktu DESC LIMIT 400", Date.now() - PANAS_MS)
      .toArray()
      .map((b) => JSON.parse(b.isi) as TitikPanas);
    return this.bungkus("panas", data, data[0]?.waktu ?? null);
  }

  catatan(): string {
    return this.sekali(`catatan ${awalHariWita(Date.now())}`, () => JSON.stringify(this.hitungCatatan()));
  }

  private hitungCatatan(): CatatanArsip {
    const satu = (kueri: string) => (this.sql.exec<{ n: number | null }>(kueri).toArray()[0]?.n ?? null) as number | null;
    return {
      sejak: iso(satu("SELECT MIN(pada) AS n FROM slot")),
      gempa: satu("SELECT COUNT(*) AS n FROM gempa") ?? 0,
      peringatan: satu("SELECT COUNT(*) AS n FROM peringatan") ?? 0,
      prakiraan: satu("SELECT COUNT(*) AS n FROM langkah") ?? 0,
      kendala: this.sql.exec<{ jenis: string; galat: string }>("SELECT jenis, galat FROM ambilan WHERE galat <> ''").toArray().map((b) => `${b.jenis}: ${b.galat}`),
      slotHariIni: this.sql.exec<{ pada: number }>("SELECT pada FROM slot WHERE pada >= ? ORDER BY pada", awalHariWita(Date.now())).toArray().map((s) => s.pada),
      terekam: Object.fromEntries(
        this.sql.exec<{ hari: number; n: number }>("SELECT CAST((pada + ?) / ? AS INTEGER) AS hari, COUNT(*) AS n FROM slot GROUP BY 1", WITA_MS, HARI).toArray().map((s) => [tanggalIso(s.hari * HARI - WITA_MS), s.n]),
      ),
    };
  }
}
