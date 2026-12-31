import type { BrowserContext, Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { TITIK_LAUT, TITIK_UDARA } from "../../bersama/lingkungan";
import type { BahanGenangan, Berita, DeretLaut, DeretUdara, Gempa, Hasil, Langkah, LokasiBerita, Penerbangan, Peringatan, Pesawat, Prakiraan, RekamanHari, RingkasLalin, TitikPanas } from "../../bersama/tipe";
import { ubinContoh } from "../ubin-contoh";

// Data contoh, hanya untuk tes. Waktu dikunci supaya hasilnya sama kapan pun dijalankan.
export const KINI = new Date("2026-12-27T04:30:00Z");
const JAM = 3_600_000;
const kecamatan = JSON.parse(readFileSync("bersama/kecamatan.json", "utf8")) as { kode: string }[];
const lahan = JSON.parse(readFileSync("bersama/genangan.json", "utf8")) as Record<string, { tinggi: [number, number] }>;
const lalu = (menit: number) => new Date(KINI.getTime() - menit * 60_000).toISOString();

const hasil = <T>(data: T, menit = 2): Hasil<T> => ({ sumber: "salinan server", status: "terbaru", diambilPada: lalu(menit), berlakuPada: lalu(menit), atribusi: "BMKG", data });

const cuaca: [number, string][] = [
  [3, "Berawan"],
  [61, "Hujan Ringan"],
  [95, "Hujan Petir"],
  [1, "Cerah Berawan"],
];
const langkah = (i: number): Langkah[] =>
  Array.from({ length: 20 }, (_, n) => {
    const [kode, nama] = cuaca[(i + n) % cuaca.length]!;
    return [Date.parse("2026-12-26T15:00:00Z") + n * 3 * JAM, 22 + ((i + n) % 9), kode, nama, 80, 12.5, "W", 70];
  });

export const prakiraan = Object.fromEntries(kecamatan.map((k, i): [string, Prakiraan] => [k.kode, { analisis: lalu(600), diambilPada: lalu(40), langkah: langkah(i) }]));
export const peringatan: Peringatan[] = [
  {
    id: "contoh-1",
    judul: "Contoh untuk tes",
    kejadian: "Hujan Lebat dan Petir",
    keparahan: "Moderate",
    berlaku: "2026-12-27T03:00:00.000Z",
    habis: "2026-12-27T07:00:00.000Z",
    uraian: "Uraian contoh untuk tes.",
    tautan: "https://www.bmkg.go.id/alerts/contoh",
    kecamatan: ["52.71.02", "52.71.01", "52.01.14"],
    poligon: [[[116.05, -8.45], [116.2, -8.45], [116.2, -8.65], [116.05, -8.65], [116.05, -8.45]], [[116.8, -8.6], [117.1, -8.6], [117.1, -8.9], [116.8, -8.9], [116.8, -8.6]]],
  },
];
export const gempa: Gempa[] = [
  { waktu: lalu(6), bujur: 116.45, lintang: -8.3, magnitudo: 4.1, kedalamanKm: 10, wilayah: "Pusat gempa berada di laut, contoh untuk tes", dirasakan: "III Lombok Utara", potensi: null, jarakKm: 34 },
  { waktu: lalu(3000), bujur: 118.9, lintang: -9.4, magnitudo: 3.6, kedalamanKm: 20, wilayah: "Pusat gempa berada di laut, contoh kedua", dirasakan: null, potensi: null, jarakKm: 297 },
];
const arsip = { sejak: "2026-12-26T02:00:00.000Z", terekam: { "2026-12-26": 40, "2026-12-27": 26 }, gempa: 2, peringatan: 1, prakiraan: 1080, slotHariIni: Array.from({ length: 26 }, (_, i) => Date.parse("2026-12-26T22:00:00Z") + i * JAM / 4) };


const deret = (n: number, isi: (ke: number) => number) => Array.from({ length: n }, (_, i) => isi(i));
export const laut = Object.fromEntries(
  TITIK_LAUT.map((t, i): [string, DeretLaut] => [
    t.id,
    { mulai: Date.parse("2026-12-26T00:00:00Z"), ombak: deret(96, () => 0.5 + i * 0.3), arahOmbak: deret(96, () => 200), periode: deret(96, () => 9), angin: deret(96, () => 12 + i), arahAngin: deret(96, () => 270), hembusan: deret(96, () => 22) },
  ]),
);
export const udara = Object.fromEntries(TITIK_UDARA.map((t, i): [string, DeretUdara] => [t.id, { mulai: Date.parse("2026-12-25T00:00:00Z"), pm25: deret(120, () => 8 + i * 12) }]));
// Letaknya di tengah peta saat seluruh pulau tampak, supaya ikonnya bisa diketuk oleh tes.
export const panas: TitikPanas[] = [
  { waktu: lalu(300), bujur: 116.28, lintang: -8.585, satelit: "NOAA-21", keyakinan: "sedang", dayaMw: 5.4 },
  { waktu: lalu(320), bujur: 117.4, lintang: -8.6, satelit: "NOAA-20", keyakinan: "tinggi", dayaMw: 9 },
];

// Hujan berhari-hari di Mataram, sedang di Lembar, dan hampir tidak ada di tempat lain.
const mmPerJam = (kode: string) => (kode.startsWith("52.71") ? 5 : kode === "52.01.02" ? 2.5 : 0.1);
export const genangan: BahanGenangan = {
  hujan: Object.fromEntries(kecamatan.map((k) => [k.kode, { mulai: Date.parse("2026-12-24T16:00:00Z"), mm: deret(144, () => mmPerJam(k.kode)) }])),
  debit: Object.fromEntries(kecamatan.map((k) => [k.kode, Object.fromEntries([25, 26, 27, 28, 29].map((t) => [`2026-12-${t}`, k.kode.startsWith("52.71") ? lahan[k.kode]!.tinggi[1] + 1 : 0.4]))])),
};

const KOPANG: LokasiBerita = { id: "52.02.09", nama: "Kopang", tingkat: "kecamatan", kode: "52.02.09", lon: 116.3615, lat: -8.607 };
const LOTIM: LokasiBerita = { id: "lombok-timur", nama: "Lombok Timur", tingkat: "kabupaten", kode: null, lon: 116.54, lat: -8.55 };
const SEKOTONG: LokasiBerita = { id: "52.01.07", nama: "Sekotong", tingkat: "kecamatan", kode: "52.01.07", lon: 115.9732, lat: -8.8038 };
const satuBerita = (nomor: number, menit: number, isi: Partial<Berita> = {}): Berita => ({ judul: `Contoh berita ${nomor} untuk tes`, media: "ANTARA NTB", waktu: lalu(menit), tautan: `https://contoh.test/berita-${nomor}`, lokasi: null, dilindungi: false, lain: [], ...isi });
export const berita: Berita[] = [
  satuBerita(1, 10, { lokasi: KOPANG, lain: [{ media: "Radar Lombok", tautan: "https://contoh.test/radar-1" }] }),
  satuBerita(2, 60, { lokasi: KOPANG, media: "Suara NTB" }),
  satuBerita(3, 90, { lokasi: LOTIM }),
  satuBerita(4, 100),
  satuBerita(5, 110, { dilindungi: true }),
  ...Array.from({ length: 5 }, (_, i) => satuBerita(6 + i, 600 + i * 60, i ? {} : { lokasi: SEKOTONG })),
];

const jam = (teks: string) => new Date(`2026-12-${teks}:00+08:00`).toISOString();
const terbang = (arah: Penerbangan["arah"], nomor: string, kota: string, jadwal: string, status: string, isi: Partial<Penerbangan> = {}): Penerbangan => ({ arah, nomor, maskapai: "Maskapai Contoh", kota, jadwal: jam(jadwal), perkiraan: null, nyata: null, status, ...isi });
export const penerbangan: Penerbangan[] = [
  terbang("datang", "TS-101", "Bima", "27T10:00", "sudah mendarat", { nyata: jam("27T09:55") }),
  terbang("datang", "TS-102", "Denpasar", "27T12:10", "sudah mendarat", { nyata: jam("27T12:05") }),
  terbang("datang", "TS-103", "Surabaya", "27T12:40", "tidak beroperasi"),
  terbang("datang", "TS-104", "Jakarta", "27T13:00", "terlambat", { perkiraan: jam("27T13:20") }),
  terbang("datang", "TS-105", "Makassar", "27T15:00", "sesuai jadwal"),
  terbang("berangkat", "TS-201", "Kuala Lumpur", "27T12:50", "sesuai jadwal"),
  terbang("berangkat", "TS-202", "Jakarta", "28T06:00", "sesuai jadwal"),
];
export const pesawat = (bujur = 116.28, detikLalu = 5): Pesawat[] => [
  { hex: "8a0001", panggilan: "TES104", tipe: "A320", bujur, lintang: -8.6, ketinggianKaki: 10_000, arah: 135, kecepatanKnot: 250, posisiPada: new Date(KINI.getTime() - detikLalu * 1000).toISOString() },
];
export const lalin: RingkasLalin[] = [
  { id: "mataram", kota: "Mataram", ruas: 16, ramai: 3, padat: 2, macet: 1, tutup: 1 },
  { id: "praya", kota: "Praya", ruas: 7, ramai: 0, padat: 0, macet: 0, tutup: 0 },
  { id: "selong", kota: "Selong", ruas: 0, ramai: 0, padat: 0, macet: 0, tutup: 0 },
];
// Empat jalan mendatar di tengah pulau, satu untuk tiap tingkat, dihitung ulang ke koordinat ubin yang diminta.
const RUAS = [[0.2, -8.5], [0.5, -8.56], [0.7, -8.62], [1, -8.68]] as const;
export function ubinLalin(alamat: string): Buffer {
  const [z, x, y] = alamat.split("/").slice(-3).map(Number) as [number, number, number];
  const titikUbin = (lon: number, lat: number): [number, number] => {
    const r = (lat * Math.PI) / 180;
    const n = 2 ** z;
    return [Math.round((((lon + 180) / 360) * n - x) * 4096), Math.round((((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n - y) * 4096)];
  };
  return Buffer.from(ubinContoh(RUAS.map(([tingkat, lat]) => ({ tingkat, garis: [titikUbin(116.2, lat), titikUbin(116.42, lat)] }))));
}

// Unsur orbit contohnya bertanggal 30 Desember, masih dalam batas umur yang diterima situs.
const orbit = JSON.parse(readFileSync("tests/orbit-contoh.json", "utf8")) as unknown[];
const kotakLaut = Array.from({ length: 400 }, (_, i) => [115.775 + (i % 20) * 0.05, -9.125 + Math.floor(i / 20) * 0.05] as const);
export const suhuLaut = (hari = "2026-12-26") => ({ hari, kotak: kotakLaut.filter(([x, y]) => x < 116.05 || y < -8.9).map(([x, y], i) => [+x.toFixed(3), +y.toFixed(3), 29 + (i % 10) / 10, 1.2, 5, i % 5]) });
export const laporanWarga = [
  { geometry: { coordinates: [116.28, -8.62] }, properties: { pkey: "101", created_at: "2026-12-27T01:00:00Z", disaster_type: "flood", text: "Contoh laporan untuk tes" } },
  { geometry: { coordinates: [118.7, -8.5] }, properties: { pkey: "102", created_at: "2026-12-27T02:00:00Z", disaster_type: "wind", text: "Di luar Lombok" } },
];

export type Isi = Partial<Record<"orbit" | "suhu-laut" | "gempa" | "peringatan" | "prakiraan" | "laut" | "udara" | "panas" | "berita" | "penerbangan" | "lalin" | "pesawat" | "arsip" | "genangan", unknown>>;
export const LENGKAP: Isi = { orbit: hasil(orbit), "suhu-laut": hasil(suhuLaut()), gempa: hasil(gempa), peringatan: hasil(peringatan), prakiraan: hasil(prakiraan), laut: hasil(laut), udara: hasil(udara), panas: hasil(panas), berita: hasil(berita), penerbangan: hasil(penerbangan), lalin: { ...hasil(lalin), alasan: null }, pesawat: { ...hasil([]), sumber: "adsb.lol" }, arsip, genangan: hasil(genangan) };
export const KOSONG: Isi = { orbit: hasil([]), "suhu-laut": hasil(null), gempa: hasil([]), peringatan: hasil([]), prakiraan: hasil({}), laut: hasil({}), udara: hasil({}), panas: hasil([]), berita: hasil([]), penerbangan: hasil([]), lalin: { ...hasil([]), alasan: null }, pesawat: { ...hasil([]), sumber: "adsb.lol" }, arsip: { sejak: null, gempa: 0, peringatan: 0, prakiraan: 0, slotHariIni: [] }, genangan: hasil({ hujan: {}, debit: {} }) };
export const LAMA: Isi = { orbit: hasil(orbit, 600), "suhu-laut": hasil(suhuLaut("2026-12-18"), 240), gempa: hasil(gempa, 180), peringatan: hasil(peringatan, 180), prakiraan: hasil(prakiraan, 180), laut: hasil(laut, 240), udara: hasil(udara, 240), panas: hasil(panas, 240), berita: hasil(berita, 240), penerbangan: hasil(penerbangan, 240), lalin: { ...hasil(lalin, 240), alasan: "gagal" }, pesawat: { ...hasil([], 240), sumber: "adsb.lol" }, arsip, genangan: hasil(genangan, 600) };

// Server mencatat dari 10.00 sampai 20.00 WITA pada 26 Desember, dan tidak mencatat hari-hari sebelumnya.
const KEMARIN = Date.parse("2026-12-26T00:00:00+08:00");
export const rekaman = (hari: string): RekamanHari => {
  const ada = hari === "2026-12-26";
  return {
    hari,
    slot: ada ? Array.from({ length: 40 }, (_, i) => KEMARIN + 10 * JAM + (i * JAM) / 4) : [],
    gempa: ada ? [{ ...gempa[0]!, waktu: "2026-12-26T05:00:00.000Z", wilayah: "Pusat gempa di laut, contoh dari arsip" }] : [],
    peringatan: ada ? [{ ...peringatan[0]!, id: "contoh-arsip", berlaku: "2026-12-26T04:00:00.000Z", habis: "2026-12-26T08:00:00.000Z" }] : [],
    prakiraan: ada ? Object.fromEntries(Object.entries(prakiraan).map(([kode, p]) => [kode, { ...p, langkah: p.langkah.map(([w, ...isi]): Langkah => [w - 24 * JAM, ...isi]) }])) : {},
    laut: ada ? Object.fromEntries(Object.entries(laut).map(([id, d]) => [id, { ...d, mulai: d.mulai - 24 * JAM }])) : {},
    udara: ada ? udara : {},
    genangan: ada ? genangan : { hujan: {}, debit: {} },
    panas: [],
    berita: [],
    penerbangan: ada ? penerbangan.slice(0, 2).map((p) => ({ ...p, jadwal: p.jadwal.replace("-27T", "-26T"), nyata: p.nyata!.replace("-27T", "-26T") })) : [],
    jejak: ada ? [{ ...pesawat()[0]!, posisiPada: "2026-12-26T05:58:00.000Z" }] : [],
  };
};

const crc = (isi: Buffer) => {
  let c = ~0;
  for (const b of isi) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
};
function png(lebar: number, tinggi: number, warna: (x: number, y: number) => [number, number, number, number]): Buffer {
  const baris = Buffer.alloc((lebar * 4 + 1) * tinggi);
  for (let y = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++) baris.set(warna(x, y), y * (lebar * 4 + 1) + 1 + x * 4);
  const potong = (nama: string, isi: Buffer) => {
    const badan = Buffer.concat([Buffer.from(nama), isi]);
    const [panjang, periksa] = [Buffer.alloc(4), Buffer.alloc(4)];
    panjang.writeUInt32BE(isi.length);
    periksa.writeUInt32BE(crc(badan));
    return Buffer.concat([panjang, badan, periksa]);
  };
  const kepala = Buffer.alloc(13);
  kepala.writeUInt32BE(lebar, 0);
  kepala.writeUInt32BE(tinggi, 4);
  kepala.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), potong("IHDR", kepala), potong("IDAT", deflateSync(baris)), potong("IEND", Buffer.alloc(0))]);
}
const abu = (n: number): [number, number, number, number] => [n, n, n, 255];
// Satu gumpalan awan yang bergeser ke timur mengikuti jamnya, dan gambar tanpa isi seperti yang sesekali dikirim NASA.
const awanContoh = (jam: number) => png(218, 184, (x, y) => (Math.hypot(x - 90 - jam, y - 80) < 24 ? [0, 0, 115, 255] : abu(110)));
// Citra cahaya tampak: laut cerah gelap, awannya putih.
const awanSiangContoh = (jam: number) => png(437, 368, (x, y) => abu(Math.hypot(x - 180 - jam, y - 160) < 48 ? 225 : 25));
const warnaHujan = JSON.parse(readFileSync("src/data/warna-hujan.json", "utf8")) as number[];
// Hujan 1 mm per jam di utara Rinjani, dan ubin tanpa isi yang berarti tidak ada hujan.
const HUJAN_SATELIT = png(256, 256, (x, y) => (x > 170 && x < 190 && y > 100 && y < 140 ? [warnaHujan[40]! >> 16, (warnaHujan[40]! >> 8) & 255, warnaHujan[40]! & 255, 255] : [0, 0, 0, 0]));
const TANPA_ISI = png(218, 184, () => [0, 0, 0, 0]);
const CAHAYA = png(256, 256, (x, y) => abu(90 + ((x + y) % 120)));
const GELAP = png(256, 256, () => abu(4));

export interface Nasa {
  awanKosong?: string[];
  malamGelap?: string[];
}
export async function pasangNasa(halaman: Page, { awanKosong = [], malamGelap = [] }: Nasa = {}): Promise<void> {
  await halaman.route("https://gibs.earthdata.nasa.gov/**", (rute) => {
    const alamat = decodeURIComponent(rute.request().url());
    const headers = { "access-control-allow-origin": "*" };
    if (alamat.endsWith(".xml")) {
      const domain = alamat.includes("IMERG") ? "2026-12-25/2026-12-26T22:00:00Z/PT30M" : alamat.includes("Himawari") ? "2026-12-25T18:00:00Z/2026-12-25T23:50:00Z/PT10M,2026-12-26/2026-12-27T02:30:00Z/PT10M,2026-12-27T02:50:00Z/2026-12-27T04:00:00Z/PT10M" : "2026-12-10/2026-12-25/P1D";
      return rute.fulfill({ headers, contentType: "text/xml", body: `<Domains><Domain>${domain}</Domain></Domains>` });
    }
    if (alamat.includes("IMERG")) return rute.fulfill({ headers, contentType: "image/png", body: HUJAN_SATELIT });
    const jam = alamat.match(/TIME=\d{4}-\d\d-\d\dT(\d\d):(\d\d)/);
    const isi = jam ? (awanKosong.includes(`${jam[1]}:${jam[2]}`) ? TANPA_ISI : (alamat.includes("Band3") ? awanSiangContoh : awanContoh)(Number(jam[1]) * 6 + Number(jam[2]) / 10)) : malamGelap.some((t) => alamat.includes(t)) ? GELAP : CAHAYA;
    return rute.fulfill({ headers, contentType: "image/png", body: isi });
  });
}

const SIMPANAN_UBIN = "laporan/ubin";
// Ubin asli diunduh sekali lalu dipakai ulang, supaya puluhan tes tidak membebani penyedia peta yang gratis.
export async function pasangUbin(halaman: Page | BrowserContext): Promise<void> {
  mkdirSync(SIMPANAN_UBIN, { recursive: true });
  await halaman.route(/^https:\/\/tiles\.(maps\.eox\.at|mapterhorn\.com|openfreemap\.org)\//, async (rute) => {
    const berkas = `${SIMPANAN_UBIN}/${createHash("sha1").update(rute.request().url()).digest("hex")}`;
    if (!existsSync(berkas)) {
      const respons = await rute.fetch({ timeout: 20_000 }).catch(() => null);
      // Halaman yang ditutup di tengah unduhan membuat isinya tidak bisa dibaca lagi.
      const isi = respons?.ok() ? await respons.body().catch(() => null) : null;
      if (!isi) return rute.abort().catch(() => {});
      const sementara = `${berkas}.${process.pid}`;
      writeFileSync(sementara, JSON.stringify({ jenis: respons!.headers()["content-type"] ?? "", isi: isi.toString("base64") }));
      try {
        renameSync(sementara, berkas);
      } catch {
        // Windows menolak kalau pekerja lain sedang membaca berkas yang sama. Isinya sama, jadi salinan ini dibuang.
        rmSync(sementara, { force: true });
      }
    }
    const { jenis, isi } = JSON.parse(readFileSync(berkas, "utf8")) as { jenis: string; isi: string };
    return rute.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: jenis, body: Buffer.from(isi, "base64") });
  });
}

export async function pasangContoh(halaman: Page, isi: Isi | "gagal", luar: "kosong" | "gagal" = "kosong"): Promise<void> {
  await halaman.clock.setFixedTime(KINI);
  await pasangUbin(halaman);
  await halaman.route("**/api/*", (rute) => {
    const nama = new URL(rute.request().url()).pathname.split("/").pop() as keyof Isi;
    return isi === "gagal" ? rute.abort() : rute.fulfill({ json: isi[nama] });
  });
  await halaman.route("**/api/hari/*", (rute) => (isi === "gagal" ? rute.abort() : rute.fulfill({ json: rekaman(rute.request().url().slice(-10)) })));
  await halaman.route("**/api/lalin/*/*/*", (rute) => (isi === "gagal" ? rute.abort() : rute.fulfill({ contentType: "application/x-protobuf", body: ubinLalin(rute.request().url()) })));
  await halaman.route("**/api/citra/*/*/*", (rute) => (isi === "gagal" ? rute.abort() : rute.fulfill({ contentType: "image/png", body: CAHAYA })));
  await halaman.route("https://data.petabencana.id/**", (rute) => (isi === "gagal" ? rute.abort() : rute.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { statusCode: 200, result: { type: "FeatureCollection", features: isi === KOSONG ? [] : laporanWarga } } })));
  await halaman.route(/celestrak\.org|galuhmedia|mandalikafm|siar\.us/, (rute) => rute.abort());
  await halaman.route("https://www.bmkg.go.id/**", (rute) => {
    if (luar === "gagal") return rute.abort();
    return rute.fulfill({ headers: { "access-control-allow-origin": "*" }, body: rute.request().url().includes("alerts") ? "<rss></rss>" : "{}" });
  });
  await halaman.route("https://*.open-meteo.com/**", (rute) => rute.abort());
  if (luar === "gagal") await halaman.route("https://gibs.earthdata.nasa.gov/**", (rute) => rute.abort());
  else await pasangNasa(halaman);
}
