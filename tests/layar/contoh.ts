import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Gempa, Hasil, Langkah, Peringatan, Prakiraan } from "../../bersama/tipe";

// Data contoh, hanya untuk tes. Waktu dikunci supaya hasilnya sama kapan pun dijalankan.
export const KINI = new Date("2026-12-27T04:30:00Z");
const JAM = 3_600_000;
const kecamatan = JSON.parse(readFileSync("bersama/kecamatan.json", "utf8")) as { kode: string }[];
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
    poligon: [[[116.05, -8.45], [116.2, -8.45], [116.2, -8.65], [116.05, -8.65], [116.05, -8.45]]],
  },
];
export const gempa: Gempa[] = [
  { waktu: lalu(6), bujur: 116.45, lintang: -8.3, magnitudo: 4.1, kedalamanKm: 10, wilayah: "Pusat gempa berada di laut, contoh untuk tes", dirasakan: "III Lombok Utara", potensi: null, jarakKm: 34 },
  { waktu: lalu(3000), bujur: 118.9, lintang: -9.4, magnitudo: 3.6, kedalamanKm: 20, wilayah: "Pusat gempa berada di laut, contoh kedua", dirasakan: null, potensi: null, jarakKm: 297 },
];
const arsip = { sejak: lalu(390), gempa: 2, peringatan: 1, prakiraan: 1080, slotHariIni: Array.from({ length: 26 }, (_, i) => Date.parse("2026-12-26T22:00:00Z") + i * JAM / 4) };

export type Isi = Partial<Record<"gempa" | "peringatan" | "prakiraan" | "arsip", unknown>>;
export const LENGKAP: Isi = { gempa: hasil(gempa), peringatan: hasil(peringatan), prakiraan: hasil(prakiraan), arsip };
export const KOSONG: Isi = { gempa: hasil([]), peringatan: hasil([]), prakiraan: hasil({}), arsip: { sejak: null, gempa: 0, peringatan: 0, prakiraan: 0, slotHariIni: [] } };
export const LAMA: Isi = { gempa: hasil(gempa, 180), peringatan: hasil(peringatan, 180), prakiraan: hasil(prakiraan, 180), arsip };

export async function pasangContoh(halaman: Page, isi: Isi | "gagal", bmkg: "kosong" | "gagal" = "kosong"): Promise<void> {
  await halaman.clock.setFixedTime(KINI);
  await halaman.route("**/api/*", (rute) => {
    const nama = new URL(rute.request().url()).pathname.split("/").pop() as keyof Isi;
    return isi === "gagal" ? rute.abort() : rute.fulfill({ json: isi[nama] });
  });
  await halaman.route("https://www.bmkg.go.id/**", (rute) => {
    if (bmkg === "gagal") return rute.abort();
    return rute.fulfill({ headers: { "access-control-allow-origin": "*" }, body: rute.request().url().includes("alerts") ? "<rss></rss>" : "{}" });
  });
}
