import { DurableObject } from "cloudflare:workers";
import type { CatatanArsip, Gempa, Hasil as HasilData, Peringatan, TitikPanas } from "../bersama/tipe";
import { Arsip } from "./arsip";
import { SUMBER_PESAWAT, type Pesawat, type SumberPesawat } from "./pesawat";

export interface Env {
  PEMANTAU: DurableObjectNamespace<Pemantau>;
  ADSBLOL_KEY?: string;
  FIRMS_MAP_KEY?: string;
}

interface Hasil {
  sumber: string;
  status: "terbaru" | "terlambat" | "gagal";
  diambilPada: string;
  berlakuPada: string | null;
  atribusi: string;
  data: Pesawat[];
}

interface CatatanUji extends Record<string, SqlStorageValue> {
  pada: number;
  sumber: string;
  kode: number;
  ms: number;
  jumlah: number | null;
  catatan: string;
}

const UMUR_CACHE_MS = 30_000;
const BATAS_TUNGGU_MS = 8_000;
const JEDA_DITOLAK_MS = 15 * 60 * 1000;
const SIMPAN_MS = 7 * 24 * 60 * 60 * 1000;

const jumlahItem = (isi: string) => isi.split("<item>").length - 1;
const UJI_LAIN: { nama: string; url: string; hitung: (isi: string) => number }[] = [
  { nama: "ANTARA kabar-ntb", url: "https://mataram.antaranews.com/rss/kabar-ntb.xml", hitung: jumlahItem },
  { nama: "ANTARA lombok-barat", url: "https://mataram.antaranews.com/rss/kabar-ntb-lombok-barat.xml", hitung: jumlahItem },
];

const ambil = (url: string, tambahan: Record<string, string> = {}) =>
  fetch(url, {
    headers: { ...tambahan, "User-Agent": "peta-nonkomersial/0.1", Accept: "application/json, application/xml, text/xml, text/csv" },
    signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
  });

// Satu objek untuk semua pengunjung, jadi sumber dipanggil paling sering sekali per 30 detik.
// Cache API tidak dipakai karena tidak berfungsi di alamat workers.dev.
export class Pemantau extends DurableObject<Env> {
  private terakhir: { pada: number; hasil: Hasil } | null = null;
  private berjalan: Promise<Hasil> | null = null;
  private jeda = new Map<string, number>();
  private arsip: Arsip;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.arsip = new Arsip(ctx.storage.sql);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS uji (pada INTEGER, sumber TEXT, kode INTEGER, ms INTEGER, jumlah INTEGER, catatan TEXT)",
    );
  }

  async pesawat(): Promise<Hasil> {
    if (this.terakhir && Date.now() - this.terakhir.pada < UMUR_CACHE_MS) return this.terakhir.hasil;
    this.berjalan ??= this.ambilPesawat().finally(() => (this.berjalan = null));
    return this.berjalan;
  }

  private async ambilPesawat(): Promise<Hasil> {
    for (const sumber of SUMBER_PESAWAT) {
      if ((this.jeda.get(sumber.nama) ?? 0) > Date.now()) continue;
      const { catatan, data } = await this.cobaPesawat(sumber);
      if (!data) {
        this.simpan([catatan]);
        continue;
      }
      const hasil: Hasil = {
        sumber: sumber.nama,
        status: "terbaru",
        diambilPada: new Date(catatan.pada).toISOString(),
        berlakuPada: data.map((p) => p.posisiPada).sort().at(-1) ?? new Date(catatan.pada).toISOString(),
        atribusi: sumber.atribusi,
        data,
      };
      this.terakhir = { pada: Date.now(), hasil };
      return hasil;
    }
    // Jeda yang sama berlaku setelah gagal, supaya sumber yang sedang bermasalah tidak dibanjiri.
    const lama = this.terakhir?.hasil;
    const hasil: Hasil = lama
      ? { ...lama, status: "terlambat" }
      : { sumber: "tidak ada", status: "gagal", diambilPada: new Date().toISOString(), berlakuPada: null, atribusi: "", data: [] };
    this.terakhir = { pada: Date.now(), hasil };
    return hasil;
  }

  private async cobaPesawat(sumber: SumberPesawat): Promise<{ catatan: CatatanUji; data: Pesawat[] | null }> {
    const pada = Date.now();
    const catatan: CatatanUji = { pada, sumber: sumber.nama, kode: 0, ms: 0, jumlah: null, catatan: "" };
    try {
      const nilai = sumber.kunci && this.env[sumber.kunci.rahasia];
      const respons = await ambil(sumber.url, nilai ? { [sumber.kunci!.header]: nilai } : {});
      catatan.kode = respons.status;
      if (!respons.ok) {
        const tunggu = Number(respons.headers.get("retry-after")) * 1000;
        if (respons.status === 403 || respons.status === 429) this.jeda.set(sumber.nama, pada + (tunggu || JEDA_DITOLAK_MS));
        const isi = (await respons.text()).replace(/<[^>]*>|\s+/g, " ").trim();
        throw new Error(`HTTP ${respons.status}, retry-after ${respons.headers.get("retry-after") ?? "tidak ada"}, ${isi.slice(0, 90)}`);
      }
      this.jeda.delete(sumber.nama);
      const data = sumber.urai(await respons.json());
      catatan.jumlah = data.length;
      catatan.catatan = data.slice(0, 5).map((p) => p.panggilan ?? p.hex).join(" ");
      return { catatan, data };
    } catch (galat) {
      catatan.catatan = String(galat).slice(0, 160);
      return { catatan, data: null };
    } finally {
      catatan.ms = Date.now() - pada;
    }
  }

  private async cobaLain(uji: (typeof UJI_LAIN)[number]): Promise<CatatanUji> {
    const pada = Date.now();
    const catatan: CatatanUji = { pada, sumber: uji.nama, kode: 0, ms: 0, jumlah: null, catatan: "" };
    try {
      const respons = await ambil(uji.url);
      catatan.kode = respons.status;
      const isi = await respons.text();
      if (respons.ok) catatan.jumlah = uji.hitung(isi);
    } catch (galat) {
      catatan.catatan = String(galat).slice(0, 160);
    }
    catatan.ms = Date.now() - pada;
    return catatan;
  }

  private simpan(daftar: CatatanUji[]): void {
    for (const c of daftar) {
      this.ctx.storage.sql.exec("INSERT INTO uji VALUES (?, ?, ?, ?, ?, ?)", c.pada, c.sumber, c.kode, c.ms, c.jumlah, c.catatan);
    }
  }

  // Sumber pesawat tidak diuji terjadwal selama key adsb.lol belum ada, karena penolakannya selalu sama.
  async catatBerkala(): Promise<void> {
    const pesawat = this.env.ADSBLOL_KEY ? SUMBER_PESAWAT.filter((s) => s.kunci) : [];
    const [uji] = await Promise.all([
      Promise.all([...pesawat.map((s) => this.cobaPesawat(s).then((h) => h.catatan)), ...UJI_LAIN.map((u) => this.cobaLain(u))]),
      this.arsip.catat(ambil, this.env.FIRMS_MAP_KEY),
    ]);
    this.simpan(uji);
    this.ctx.storage.sql.exec("DELETE FROM uji WHERE pada < ?", Date.now() - SIMPAN_MS);
  }

  async gempa(): Promise<HasilData<Gempa[]>> {
    return this.arsip.gempa();
  }

  async peringatan(): Promise<HasilData<Peringatan[]>> {
    return this.arsip.peringatan();
  }

  async prakiraan(): Promise<string> {
    return this.arsip.prakiraan();
  }

  async salinan(jenis: "laut" | "udara"): Promise<string> {
    return this.arsip.salinan(jenis);
  }

  async panas(): Promise<HasilData<TitikPanas[]>> {
    return this.arsip.panas();
  }

  async catatanArsip(): Promise<CatatanArsip> {
    return this.arsip.catatan();
  }

  async laporan(): Promise<{ ringkasan: unknown[]; rinci: CatatanUji[] }> {
    const sql = this.ctx.storage.sql;
    return {
      ringkasan: sql
        .exec(
          `SELECT sumber, COUNT(*) AS percobaan, SUM(kode = 200) AS berhasil, SUM(jumlah > 0) AS berisi,
                  MAX(jumlah) AS terbanyak, ROUND(AVG(ms)) AS rata_ms, MIN(pada) AS mulai, MAX(pada) AS akhir
           FROM uji GROUP BY sumber ORDER BY sumber`,
        )
        .toArray(),
      rinci: sql.exec<CatatanUji>("SELECT * FROM uji ORDER BY pada DESC LIMIT 700").toArray(),
    };
  }
}

const pemantau = (env: Env) => env.PEMANTAU.get(env.PEMANTAU.idFromName("lombok"), { locationHint: "apac" });

export default {
  async fetch(permintaan, env) {
    const { pathname } = new URL(permintaan.url);
    if (permintaan.method !== "GET") return new Response("Metode tidak didukung", { status: 405 });
    const simpan = (detik: number) => ({ headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": detik ? `public, max-age=${detik}` : "no-store" } });
    const objek = pemantau(env);
    switch (pathname) {
      case "/api/gempa":
        return Response.json(await objek.gempa(), simpan(60));
      case "/api/peringatan":
        return Response.json(await objek.peringatan(), simpan(60));
      case "/api/prakiraan":
        return new Response(await objek.prakiraan(), simpan(300));
      case "/api/laut":
      case "/api/udara":
        return new Response(await objek.salinan(pathname === "/api/laut" ? "laut" : "udara"), simpan(300));
      case "/api/panas":
        return Response.json(await objek.panas(), simpan(300));
      case "/api/arsip":
        return Response.json(await objek.catatanArsip(), simpan(60));
      case "/api/pesawat":
        return Response.json(await objek.pesawat(), simpan(15));
      case "/api/uji":
        return Response.json(await objek.laporan(), simpan(0));
      default:
        return Response.json({ galat: "Alamat API tidak dikenal" }, { status: 404 });
    }
  },
  async scheduled(_jadwal, env) {
    await pemantau(env).catatBerkala();
  },
} satisfies ExportedHandler<Env>;
