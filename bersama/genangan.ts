import daftar from "./genangan.json";
import type { Angka, BahanGenangan, DeretHujan, Kecamatan } from "./tipe";

interface Lahan {
  // Persen luas kecamatan yang kemiringannya paling banyak 1,5 derajat.
  landai: number;
  sungai: [bujur: number, lintang: number];
  // Debit harian yang hanya dilampaui 10 persen dan 2 persen dari semua hari pada 2023 sampai 2025.
  tinggi: [number, number];
}
export const LAHAN = daftar as unknown as Record<string, Lahan>;
export const ATRIBUSI_GENANGAN = "Open-Meteo.com, model hujan dan debit sungai GloFAS dari Copernicus";

const JAM_MS = 3_600_000;
const HARI_MS = 24 * JAM_MS;
const WITA_MS = 8 * JAM_MS;
export const tanggalIso = (ms: number) => new Date(ms + WITA_MS).toISOString().slice(0, 10);

const letak = (titik: [number, number][]) => `latitude=${titik.map((t) => t[1])}&longitude=${titik.map((t) => t[0])}`;
// Beberapa kecamatan memakai sungai yang sama, jadi tiap kotak sungai cukup diminta sekali.
const SUNGAI = [...new Map(Object.values(LAHAN).map((l) => [String(l.sungai), l.sungai])).values()];
export const alamatGenangan = (kecamatan: Kecamatan[]) => ({
  // Dua hari ke belakang, karena yang dihitung adalah hujan selama 24 jam sebelum jam yang dipilih.
  hujan: `https://api.open-meteo.com/v1/forecast?${letak(kecamatan.map((k) => [k.lon, k.lat]))}&timeformat=unixtime&past_days=2&forecast_days=4&hourly=precipitation`,
  debit: `https://flood-api.open-meteo.com/v1/flood?${letak(SUNGAI)}&past_days=2&forecast_days=4&daily=river_discharge`,
});

export function uraiGenangan(kecamatan: Kecamatan[], hujan: unknown, debit: unknown): BahanGenangan {
  const h = hujan as { hourly?: { time: number[]; precipitation: Angka[] } }[];
  const d = debit as { daily?: { time: string[]; river_discharge: Angka[] } }[];
  if (!Array.isArray(h) || h.length !== kecamatan.length || h.some((t) => !t.hourly?.time?.length || t.hourly.precipitation?.length !== t.hourly.time.length)) throw new Error("bentuk data hujan Open-Meteo berubah");
  if (!Array.isArray(d) || d.length !== SUNGAI.length || d.some((t) => !t.daily?.time?.length || t.daily.river_discharge?.length !== t.daily.time.length)) throw new Error("bentuk data debit Open-Meteo berubah");
  const perSungai = new Map(SUNGAI.map((s, i) => [String(s), Object.fromEntries(d[i]!.daily!.time.map((t, j) => [t, d[i]!.daily!.river_discharge[j] ?? null]))]));
  return {
    hujan: Object.fromEntries(kecamatan.map((k, i) => [k.kode, { mulai: h[i]!.hourly!.time[0]! * 1000, mm: h[i]!.hourly!.precipitation }])),
    debit: Object.fromEntries(kecamatan.map((k) => [k.kode, perSungai.get(String(LAHAN[k.kode]!.sungai))!])),
  };
}

// Angka Open-Meteo untuk jam 13.00 adalah hujan yang turun dari 12.00 sampai 13.00.
export function hujanSehari(deret: DeretHujan | undefined, waktu: number): number | null {
  if (!deret) return null;
  const akhir = Math.floor((waktu - deret.mulai) / JAM_MS);
  const nilai = deret.mm.slice(Math.max(0, akhir - 23), akhir + 1).filter((n) => n !== null);
  return akhir < 23 || nilai.length < 24 ? null : nilai.reduce((a, b) => a + b, 0);
}

export type Indikasi = 0 | 1 | 2 | 3;
export const NAMA_INDIKASI = ["Tidak ada indikasi", "Indikasi kecil", "Indikasi sedang", "Indikasi besar"] as const;
// BMKG menyebut 50 mm sehari "lebat" dan 100 mm "sangat lebat". Batas 20 mm dan cara menjumlahnya dibuat Garis Rinjani.
export const BATAS_HUJAN = [20, 50, 100] as const;
const LANDAI_MIN = 5;

export interface HasilGenangan {
  hujan: number;
  debit: number | null;
  landai: number;
  tinggi: [number, number];
  indikasi: Indikasi;
}

export function hitungGenangan(kode: string, bahan: BahanGenangan, waktu: Date): HasilGenangan | null {
  const hujan = hujanSehari(bahan.hujan[kode], waktu.getTime());
  const lahan = LAHAN[kode];
  if (hujan === null || !lahan) return null;
  const debit = bahan.debit[kode]?.[tanggalIso(waktu.getTime())] ?? null;
  const derajatHujan = BATAS_HUJAN.filter((b) => hujan >= b).length;
  const derajatDebit = lahan.tinggi.filter((b) => debit !== null && debit >= b).length;
  // Pada musim hujan debit sering di atas biasanya, jadi tanpa hujan setempat bobotnya diturunkan satu.
  const angka = derajatHujan ? derajatHujan + derajatDebit : Math.max(0, derajatDebit - 1);
  const indikasi = lahan.landai < LANDAI_MIN ? 0 : angka >= 4 ? 3 : angka >= 2 ? 2 : angka;
  return { hujan, debit, landai: lahan.landai, tinggi: lahan.tinggi, indikasi: indikasi as Indikasi };
}

// Potongan untuk arsip: hujan dari sehari sebelumnya sampai akhir hari itu, dan debit hari itu saja.
export function potongGenangan(bahan: BahanGenangan, awal: number): BahanGenangan {
  const hari = tanggalIso(awal);
  return {
    hujan: Object.fromEntries(Object.entries(bahan.hujan).map(([kode, d]) => [kode, potongDeret(d, awal - HARI_MS, awal + HARI_MS)])),
    debit: Object.fromEntries(Object.entries(bahan.debit).map(([kode, d]) => [kode, { [hari]: d[hari] ?? null }])),
  };
}

// Semua larik di dalamnya sejajar per jam mulai dari `mulai`. Batasnya diikutkan, supaya jam 24.00 tetap punya angka.
export function potongDeret<T extends { mulai: number }>(deret: T, dari: number, sampai: number): T {
  const [a, b] = [dari, sampai].map((t) => Math.round((t - deret.mulai) / JAM_MS)) as [number, number];
  const geser = Math.max(0, a);
  return Object.fromEntries(Object.entries(deret).map(([nama, isi]) => [nama, Array.isArray(isi) ? isi.slice(geser, b + 1) : deret.mulai + geser * JAM_MS])) as T;
}
