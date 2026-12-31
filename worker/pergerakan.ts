import { MEDIA, gabungMirip, uraiRss } from "../bersama/berita";
import { ATRIBUSI_LALIN, KOTA_LALIN, ZOOM_CITRA, ringkasUbin, ubinDi, ubinLombok } from "../bersama/lalin";
import { ALAMAT_BANDARA, kunciTerbang, uraiPenerbangan } from "../bersama/penerbangan";
import type { Berita, Hasil, Penerbangan, Pesawat, RingkasLalin } from "../bersama/tipe";
import { HARI, MENIT, SIMPAN_HARI, awalHariWita, type Ambil, type Arsip } from "./arsip";

const ULANG_BERITA_MS = 25 * MENIT;
const TAMPIL_BERITA_MS = 3 * HARI;
const ULANG_BANDARA_MS = 5 * MENIT;
// Setelah gagal, papan bandara ditanya lagi lebih cepat, tetapi tidak di setiap kunjungan.
const JEDA_GAGAL_MS = 2 * MENIT;
const LAPORAN_CUKUP = 3;
// Menahan pengirim iseng supaya tidak bisa mengosongkan semua pin sekaligus.
const LAPORAN_PER_JAM = 30;
// TomTom memberi 200.000 ubin gratis per bulan. Berhenti di 90 persen supaya tidak pernah lewat.
// Belum pasti apakah citra dan lalu lintas dihitung terpisah, jadi keduanya berbagi batas yang sama.
export const JATAH_UBIN = 180_000;
export const JATAH_CITRA = 90_000;
// Satu orang yang menjelajah lama tidak boleh menghabiskan citra sebulan dalam sehari.
export const JATAH_CITRA_HARI = 6_000;
const UMUR_UBIN_MAKS_MS = 5 * MENIT;
// Jam sibuk WITA untuk catatan uji lalu lintas.
const JAM_SIBUK = [7, 12, 17];

const UBIN = "https://api.tomtom.com/traffic/map/4/tile/flow/relative";
const CITRA = "https://api.tomtom.com/map/1/tile/sat/main";
export type JawabanUbin = { alasan: "jatah" | "gagal" } | { isi: ArrayBuffer; sampai: number };

export class Pergerakan {
  private ubin = new Map<string, { isi: ArrayBuffer; pada: number; sampai: number }>();
  private berjalan = new Map<string, Promise<JawabanUbin>>();
  private papan: Promise<unknown> | null = null;
  private papanDicoba = 0;
  private laporanJam = { jam: 0, jumlah: 0 };

  constructor(
    private readonly sql: SqlStorage,
    private readonly arsip: Arsip,
  ) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS berita (tautan TEXT PRIMARY KEY, waktu INTEGER, isi TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS lapor_lokasi (tautan TEXT PRIMARY KEY, jumlah INTEGER, pada INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS penerbangan (kunci TEXT PRIMARY KEY, jadwal INTEGER, isi TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS jejak (hex TEXT, waktu INTEGER, isi TEXT, PRIMARY KEY (hex, waktu)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS jatah (bulan TEXT PRIMARY KEY, jumlah INTEGER) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS berita_waktu ON berita (waktu);
      CREATE INDEX IF NOT EXISTS penerbangan_jadwal ON penerbangan (jadwal);
      CREATE INDEX IF NOT EXISTS jejak_waktu ON jejak (waktu);
    `);
  }

  async catat(ambil: Ambil): Promise<void> {
    if (this.arsip.umur("berita") > ULANG_BERITA_MS) await this.arsip.coba("berita", () => this.catatBerita(ambil));
    const batas = Date.now() - SIMPAN_HARI * HARI;
    this.sql.exec("DELETE FROM berita WHERE waktu < ?", batas);
    this.sql.exec("DELETE FROM lapor_lokasi WHERE pada < ?", batas);
    this.sql.exec("DELETE FROM penerbangan WHERE jadwal < ?", batas);
    this.sql.exec("DELETE FROM jejak WHERE waktu < ?", batas);
  }

  private async catatBerita(ambil: Ambil): Promise<string> {
    const gagal: string[] = [];
    const semua = MEDIA.flatMap((media) => media.rss.map((url) => ({ media, url })));
    await Promise.all(
      semua.map(async ({ media, url }) => {
        try {
          for (const b of uraiRss(await this.arsip.baca(ambil, url), media)) this.sql.exec("INSERT OR REPLACE INTO berita VALUES (?, ?, ?)", b.tautan, Date.parse(b.waktu), JSON.stringify(b));
        } catch (galat) {
          gagal.push(`${media.nama} ${String(galat)}`.slice(0, 70));
        }
      }),
    );
    if (gagal.length === semua.length) throw new Error(gagal[0]);
    this.susunBerita();
    return gagal.join(", ");
  }

  // Disusun sekali di sini, supaya tiap pengunjung cukup menerima salinan jadi.
  private susunBerita(): void {
    this.sql.exec("INSERT OR REPLACE INTO salinan VALUES ('berita', ?)", JSON.stringify(this.beritaAntara(Date.now() - TAMPIL_BERITA_MS, Number.MAX_SAFE_INTEGER)));
  }

  private beritaAntara(dari: number, sampai: number): Berita[] {
    const diragukan = new Set(this.sql.exec<{ tautan: string }>("SELECT tautan FROM lapor_lokasi WHERE jumlah >= ?", LAPORAN_CUKUP).toArray().map((l) => l.tautan));
    const daftar = this.sql
      .exec<{ isi: string }>("SELECT isi FROM berita WHERE waktu >= ? AND waktu < ?", dari, sampai)
      .toArray()
      .map((b) => JSON.parse(b.isi) as Berita);
    // Diperiksa setelah digabung, supaya lokasi yang dilaporkan tidak kembali lewat berita kembarannya.
    return gabungMirip(daftar).map((b) => (diragukan.has(b.tautan) ? { ...b, lokasi: null } : b));
  }

  // Bagian arsip satu hari yang diurus kelas ini, disambung ke Arsip.hari().
  hari(awal: number): string {
    const gabung = (kueri: string, ...isi: number[]) => `[${this.sql.exec<{ isi: string }>(kueri, ...isi).toArray().map((b) => b.isi).join(",")}]`;
    const jadwal = gabung("SELECT isi FROM penerbangan WHERE jadwal >= ? AND jadwal < ? ORDER BY jadwal", awal, awal + HARI);
    // Satu posisi per pesawat per menit sudah cukup, karena peta tidak mengira-ngira letak di antaranya.
    const jejak = gabung("SELECT isi, MAX(waktu) FROM jejak WHERE waktu >= ? AND waktu < ? GROUP BY hex, waktu / 60000 LIMIT 3000", awal, awal + HARI);
    return `"berita":${JSON.stringify(this.beritaAntara(awal - TAMPIL_BERITA_MS + HARI, awal + HARI))},"penerbangan":${jadwal},"jejak":${jejak}`;
  }

  // Yang disimpan hanya tautan berita dan jumlah laporannya, tanpa data pelapor.
  lapor(tautan: string): boolean {
    const jam = Math.floor(Date.now() / (60 * MENIT));
    if (this.laporanJam.jam !== jam) this.laporanJam = { jam, jumlah: 0 };
    if (this.laporanJam.jumlah >= LAPORAN_PER_JAM) return false;
    if (!this.sql.exec("SELECT 1 FROM berita WHERE tautan = ?", tautan).toArray().length) return false;
    this.laporanJam.jumlah++;
    this.sql.exec("INSERT INTO lapor_lokasi VALUES (?1, 1, ?2) ON CONFLICT(tautan) DO UPDATE SET jumlah = jumlah + 1, pada = ?2", tautan, Date.now());
    this.susunBerita();
    return true;
  }

  laporan(): unknown[] {
    return this.sql.exec("SELECT tautan, jumlah FROM lapor_lokasi ORDER BY jumlah DESC, pada DESC LIMIT 50").toArray();
  }

  async penerbangan(ambil: Ambil): Promise<Hasil<Penerbangan[]>> {
    if (this.arsip.umur("penerbangan") > ULANG_BANDARA_MS && Date.now() - this.papanDicoba > JEDA_GAGAL_MS) {
      this.papanDicoba = Date.now();
      this.papan = this.arsip.coba("penerbangan", () => this.catatPenerbangan(ambil)).finally(() => (this.papan = null));
    }
    await this.papan;
    const awal = awalHariWita(Date.now());
    const data = this.sql
      .exec<{ isi: string }>("SELECT isi FROM penerbangan WHERE jadwal >= ? AND jadwal < ? ORDER BY jadwal", awal, awal + 2 * HARI)
      .toArray()
      .map((p) => JSON.parse(p.isi) as Penerbangan);
    return this.arsip.bungkus("penerbangan", data, null);
  }

  private async catatPenerbangan(ambil: Ambil): Promise<string> {
    const hasil = await Promise.allSettled(ALAMAT_BANDARA.map(async (url) => uraiPenerbangan(JSON.parse(await this.arsip.baca(ambil, url)))));
    const gagal = hasil.filter((h) => h.status === "rejected");
    if (gagal.length === hasil.length) throw gagal[0]!.reason;
    for (const p of hasil.flatMap((h) => (h.status === "fulfilled" ? h.value : []))) {
      this.sql.exec("INSERT OR REPLACE INTO penerbangan VALUES (?, ?, ?)", kunciTerbang(p), Date.parse(p.jadwal), JSON.stringify(p));
    }
    return gagal.length ? `${gagal.length} dari ${hasil.length} papan gagal, ${String(gagal[0]!.reason).slice(0, 80)}` : "";
  }

  catatJejak(daftar: Pesawat[]): void {
    for (const p of daftar) this.sql.exec("INSERT OR IGNORE INTO jejak VALUES (?, ?, ?)", p.hex, Date.parse(p.posisiPada), JSON.stringify(p));
  }

  async ubinLalin(ambil: Ambil, kunci: string | undefined, z: number, x: number, y: number): Promise<JawabanUbin> {
    if (!kunci || !ubinLombok([z, x, y])) return { alasan: "gagal" };
    const nama = `${z}/${x}/${y}`;
    const ada = this.ubin.get(nama);
    if (ada && ada.sampai > Date.now()) return ada;
    let kerja = this.berjalan.get(nama);
    if (!kerja) this.berjalan.set(nama, (kerja = this.ambilUbin(ambil, kunci, nama).finally(() => this.berjalan.delete(nama))));
    return kerja;
  }

  // Ubin hanya ditahan di memori sampai batas waktu yang ditulis TomTom di jawabannya, lalu dibuang.
  private async ambilUbin(ambil: Ambil, kunci: string, nama: string): Promise<JawabanUbin> {
    if (this.terpakai() >= JATAH_UBIN) return { alasan: "jatah" };
    this.sql.exec("INSERT INTO jatah VALUES (?, 1) ON CONFLICT(bulan) DO UPDATE SET jumlah = jumlah + 1", this.bulan());
    try {
      const respons = await ambil(`${UBIN}/${nama}.pbf?key=${kunci}`);
      if (respons.status === 429) return { alasan: "jatah" };
      if (!respons.ok) return { alasan: "gagal" };
      const isi = await respons.arrayBuffer();
      const kini = Date.now();
      const batas = respons.headers.get("cache-control")?.includes("no-store") ? kini : Date.parse(respons.headers.get("expires") ?? "");
      const sampai = Number.isNaN(batas) ? kini : Math.min(batas, kini + UMUR_UBIN_MAKS_MS);
      for (const [lama, u] of this.ubin) if (u.sampai <= kini) this.ubin.delete(lama);
      if (sampai > kini) this.ubin.set(nama, { isi, pada: kini, sampai });
      return { isi, sampai };
    } catch {
      return { alasan: "gagal" };
    }
  }

  private bulan = () => new Date().toISOString().slice(0, 7);
  private hitung = (nama: string) => this.sql.exec<{ jumlah: number }>("SELECT jumlah FROM jatah WHERE bulan = ?", nama).toArray()[0]?.jumlah ?? 0;
  terpakai(): number {
    return this.hitung(this.bulan()) + this.hitung(`citra ${this.bulan()}`);
  }

  // Citranya tidak ditahan di server. Berapa lama browser boleh menyimpannya mengikuti jawaban TomTom.
  async ubinCitra(ambil: Ambil, kunci: string | undefined, z: number, x: number, y: number): Promise<JawabanUbin> {
    if (!kunci || !ubinLombok([z, x, y], ZOOM_CITRA)) return { alasan: "gagal" };
    const [bulan, hari] = [`citra ${this.bulan()}`, `citra ${new Date().toISOString().slice(0, 10)}`];
    if (this.terpakai() >= JATAH_UBIN || this.hitung(bulan) >= JATAH_CITRA || this.hitung(hari) >= JATAH_CITRA_HARI) return { alasan: "jatah" };
    for (const nama of [bulan, hari]) this.sql.exec("INSERT INTO jatah VALUES (?, 1) ON CONFLICT(bulan) DO UPDATE SET jumlah = jumlah + 1", nama);
    try {
      const respons = await ambil(`${CITRA}/${z}/${x}/${y}.jpg?key=${kunci}`);
      if (respons.status === 429) return { alasan: "jatah" };
      if (!respons.ok || !respons.headers.get("content-type")?.startsWith("image/")) return { alasan: "gagal" };
      const aturan = respons.headers.get("cache-control") ?? "";
      const umur = /no-store|no-cache/.test(aturan) ? 0 : Number(aturan.match(/max-age=(\d+)/)?.[1] ?? 0);
      return { isi: await respons.arrayBuffer(), sampai: Date.now() + umur * 1000 };
    } catch {
      return { alasan: "gagal" };
    }
  }

  async ringkasanLalin(ambil: Ambil, kunci: string | undefined): Promise<Hasil<RingkasLalin[]> & { alasan: "jatah" | "gagal" | null }> {
    const data: RingkasLalin[] = [];
    let alasan: "jatah" | "gagal" | null = null;
    for (const { id, kota, lon, lat } of KOTA_LALIN) {
      const jawaban = await this.ubinLalin(ambil, kunci, ...ubinDi(lon, lat, 12));
      if ("alasan" in jawaban) alasan = jawaban.alasan;
      else data.push(ringkasUbin(id, kota, new Uint8Array(jawaban.isi)));
    }
    const pada = data.length ? new Date().toISOString() : null;
    return { sumber: "TomTom lewat server", status: pada ? "terbaru" : "gagal", diambilPada: pada, berlakuPada: pada, atribusi: ATRIBUSI_LALIN, data, alasan };
  }

  // Dijalankan jadwal server di jam sibuk, supaya cakupan Mataram dan Praya terbukti dari data berhari-hari.
  async ujiJamSibuk(ambil: Ambil, kunci: string | undefined): Promise<RingkasLalin[]> {
    const wita = new Date(Date.now() + 8 * 60 * MENIT);
    if (!JAM_SIBUK.includes(wita.getUTCHours()) || wita.getUTCMinutes() >= 45) return [];
    return (await this.ringkasanLalin(ambil, kunci)).data;
  }
}
