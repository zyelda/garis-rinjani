import { DurableObject } from "cloudflare:workers";
import type { Gempa, Hasil as HasilData, Penerbangan, Peringatan, Pesawat, TitikPanas } from "../bersama/tipe";
import { Arsip, HARI, SIMPAN_HARI, awalHariWita, type JenisSalinan } from "./arsip";
import { Pergerakan, type JawabanUbin } from "./pergerakan";
import { SUMBER_PESAWAT, type SumberPesawat } from "./pesawat";

export interface Env {
  PEMANTAU: DurableObjectNamespace<Pemantau>;
  ADSBLOL_KEY?: string;
  FIRMS_MAP_KEY?: string;
  TOMTOM_KEY?: string;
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
  private pergerakan: Pergerakan;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.arsip = new Arsip(ctx.storage.sql);
    this.pergerakan = new Pergerakan(ctx.storage.sql, this.arsip);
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
      this.pergerakan.catatJejak(data);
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

  private simpan(daftar: CatatanUji[]): void {
    for (const c of daftar) {
      this.ctx.storage.sql.exec("INSERT INTO uji VALUES (?, ?, ?, ?, ?, ?)", c.pada, c.sumber, c.kode, c.ms, c.jumlah, c.catatan);
    }
  }

  async catatBerkala(): Promise<void> {
    const [lalin] = await Promise.all([this.pergerakan.ujiJamSibuk(ambil, this.env.TOMTOM_KEY), this.arsip.catat(ambil, this.env.FIRMS_MAP_KEY), this.pergerakan.catat(ambil)]);
    this.simpan(lalin.map((l) => ({ pada: Date.now(), sumber: `TomTom ${l.kota}`, kode: 200, ms: 0, jumlah: l.ruas, catatan: `ramai ${l.ramai}, padat ${l.padat}, macet ${l.macet}, tutup ${l.tutup}` })));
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

  async hari(awal: number): Promise<string> {
    return this.arsip.hari(awal, this.pergerakan.hari(awal));
  }

  async salinan(jenis: JenisSalinan): Promise<string> {
    return this.arsip.salinan(jenis);
  }

  async penerbangan(): Promise<HasilData<Penerbangan[]>> {
    return this.pergerakan.penerbangan(ambil);
  }

  async ringkasanLalin(): Promise<unknown> {
    return this.pergerakan.ringkasanLalin(ambil, this.env.TOMTOM_KEY);
  }

  async ubinLalin(z: number, x: number, y: number): Promise<JawabanUbin> {
    return this.pergerakan.ubinLalin(ambil, this.env.TOMTOM_KEY, z, x, y);
  }

  async ubinCitra(z: number, x: number, y: number): Promise<JawabanUbin> {
    return this.pergerakan.ubinCitra(ambil, this.env.TOMTOM_KEY, z, x, y);
  }

  async orbit(): Promise<string> {
    await this.arsip.catatOrbit(ambil);
    return this.arsip.salinan("orbit");
  }

  async suhuLaut(): Promise<string> {
    await this.arsip.catatSuhuLaut(ambil);
    return this.arsip.salinan("suhu-laut");
  }

  async lapor(tautan: string): Promise<boolean> {
    return this.pergerakan.lapor(tautan);
  }

  async panas(): Promise<HasilData<TitikPanas[]>> {
    return this.arsip.panas();
  }

  async catatanArsip(): Promise<string> {
    return this.arsip.catatan();
  }

  async laporan(): Promise<Record<string, unknown>> {
    const sql = this.ctx.storage.sql;
    return {
      ubinTomTomBulanIni: this.pergerakan.terpakai(),
      laporanLokasi: this.pergerakan.laporan(),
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

async function terimaLaporan(permintaan: Request, env: Env): Promise<Response> {
  // Situs lain tidak boleh mengirim laporan lewat browser pengunjungnya.
  if ((permintaan.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin") return Response.json({ galat: "Asal permintaan ditolak" }, { status: 403 });
  const isi = (await permintaan.json().catch(() => null)) as { tautan?: unknown } | null;
  const diterima = typeof isi?.tautan === "string" && isi.tautan.length < 500 && (await pemantau(env).lapor(isi.tautan));
  return Response.json({ diterima }, { status: diterima ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}

function awalRekaman(tanggal: string): number | null {
  const awal = /^\d{4}-\d\d-\d\d$/.test(tanggal) ? Date.parse(`${tanggal}T00:00:00+08:00`) : Number.NaN;
  const hariIni = awalHariWita(Date.now());
  return awal <= hariIni && awal > hariIni - SIMPAN_HARI * HARI ? awal : null;
}

async function kirimUbin(env: Env, jenis: string, letak: number[]): Promise<Response> {
  const [z, x, y] = letak as [number, number, number];
  const citra = jenis === "citra";
  const jawaban = await (citra ? pemantau(env).ubinCitra(z, x, y) : pemantau(env).ubinLalin(z, x, y));
  if ("alasan" in jawaban) return Response.json({ alasan: jawaban.alasan }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const sisa = Math.max(0, Math.floor((jawaban.sampai - Date.now()) / 1000));
  return new Response(jawaban.isi, { headers: { "Content-Type": citra ? "image/jpeg" : "application/x-protobuf", "Cache-Control": sisa ? `private, max-age=${sisa}` : "no-store" } });
}

export default {
  async fetch(permintaan, env) {
    const { pathname } = new URL(permintaan.url);
    if (permintaan.method === "POST" && pathname === "/api/lapor") return terimaLaporan(permintaan, env);
    if (permintaan.method !== "GET") return new Response("Metode tidak didukung", { status: 405 });
    const simpan = (detik: number) => ({ headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": detik ? `public, max-age=${detik}` : "no-store" } });
    const objek = pemantau(env);
    const ubin = pathname.match(/^\/api\/(lalin|citra)\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})$/);
    if (ubin) {
      // Situs lain tidak boleh memakai jatah TomTom lewat browser pengunjungnya.
      if ((permintaan.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin") return Response.json({ galat: "Asal permintaan ditolak" }, { status: 403 });
      return kirimUbin(env, ubin[1]!, ubin.slice(2).map(Number));
    }
    if (pathname.startsWith("/api/hari/")) {
      const awal = awalRekaman(pathname.slice("/api/hari/".length));
      if (awal === null) return Response.json({ galat: `Arsip hanya memuat ${SIMPAN_HARI} hari terakhir` }, { status: 404 });
      // Hari yang sudah lewat hampir tidak berubah lagi, jadi boleh disimpan browser lebih lama.
      return new Response(await objek.hari(awal), simpan(awal < awalHariWita(Date.now()) ? 1800 : 60));
    }
    switch (pathname) {
      case "/api/gempa":
        return Response.json(await objek.gempa(), simpan(60));
      case "/api/peringatan":
        return Response.json(await objek.peringatan(), simpan(60));
      case "/api/prakiraan":
        return new Response(await objek.prakiraan(), simpan(300));
      case "/api/laut":
      case "/api/udara":
      case "/api/berita":
      case "/api/genangan":
        return new Response(await objek.salinan(pathname.slice(5) as JenisSalinan), simpan(300));
      case "/api/orbit":
        return new Response(await objek.orbit(), simpan(1800));
      case "/api/suhu-laut":
        return new Response(await objek.suhuLaut(), simpan(1800));
      case "/api/penerbangan":
        return Response.json(await objek.penerbangan(), simpan(60));
      case "/api/lalin":
        return Response.json(await objek.ringkasanLalin(), simpan(60));
      case "/api/panas":
        return Response.json(await objek.panas(), simpan(300));
      case "/api/arsip":
        return new Response(await objek.catatanArsip(), simpan(60));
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
