import { ALAMAT, ATRIBUSI_BMKG, JEDA_BMKG_MS, KECAMATAN, gabungGempa, tautanPeringatanNtb, uraiGempa, uraiPeringatan, uraiPrakiraan } from "../bersama/bmkg";
import { diDalam } from "../bersama/geo";
import { ALAMAT_LINGKUNGAN, ATRIBUSI_LAUT, ATRIBUSI_UDARA, jamKe, uraiLaut, uraiUdara, waktuJamKe } from "../bersama/lingkungan";
import type { Berita, CatatanArsip, DeretLaut, DeretUdara, Gempa, Hasil, Langkah, Penerbangan, Peringatan, Prakiraan, StatusData, TitikPanas } from "../bersama/tipe";
import { KECAMATAN_UTAMA } from "./nama";
import { ZONA } from "./zona";

const MENIT = 60_000;
export const JARAK_DEKAT_KM = 500;
export type DaftarPrakiraan = Record<string, Prakiraan>;
export type Jenis = "gempa" | "peringatan" | "prakiraan" | "laut" | "udara" | "panas" | "berita" | "penerbangan";

export interface Keadaan {
  gempa: Hasil<Gempa[]> | null;
  peringatan: Hasil<Peringatan[]> | null;
  prakiraan: Hasil<DaftarPrakiraan> | null;
  laut: Hasil<Record<string, DeretLaut>> | null;
  udara: Hasil<Record<string, DeretUdara>> | null;
  panas: Hasil<TitikPanas[]> | null;
  berita: Hasil<Berita[]> | null;
  penerbangan: Hasil<Penerbangan[]> | null;
  arsip: CatatanArsip | null;
  sedang: Set<Jenis>;
}

export const keadaan: Keadaan = { gempa: null, peringatan: null, prakiraan: null, laut: null, udara: null, panas: null, berita: null, penerbangan: null, arsip: null, sedang: new Set() };

const BATAS_SEGAR: Record<Jenis, number> = { gempa: 10 * MENIT, peringatan: 20 * MENIT, prakiraan: 60 * MENIT, laut: 180 * MENIT, udara: 180 * MENIT, panas: 180 * MENIT, berita: 90 * MENIT, penerbangan: 20 * MENIT };
const ULANG: Record<Jenis, number> = { gempa: 2 * MENIT, peringatan: 5 * MENIT, prakiraan: 15 * MENIT, laut: 30 * MENIT, udara: 30 * MENIT, panas: 15 * MENIT, berita: 10 * MENIT, penerbangan: 5 * MENIT };
const BATAS_ANALISIS_MS = 30 * 60 * MENIT;

// Umur dihitung ulang di sini karena jawaban bisa datang dari simpanan saat luring.
export function statusData(jenis: Jenis, kini = Date.now()): StatusData {
  const hasil = keadaan[jenis];
  if (!hasil?.diambilPada) return "gagal";
  if (kini - Date.parse(hasil.diambilPada) > BATAS_SEGAR[jenis]) return "terlambat";
  if (jenis === "prakiraan" && hasil.berlakuPada && kini - Date.parse(hasil.berlakuPada) > BATAS_ANALISIS_MS) return "terlambat";
  return "terbaru";
}

async function minta(url: string): Promise<Response> {
  const respons = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  return respons;
}

let antrean: Promise<unknown> = Promise.resolve();
// BMKG meminta jeda antar permintaan, jadi semua panggilan dari browser antre di satu jalur.
function mintaBmkg(url: string): Promise<string> {
  const hasil = antrean.then(() => minta(url)).then((r) => r.text());
  antrean = hasil.catch(() => {}).then(() => new Promise((lanjut) => setTimeout(lanjut, JEDA_BMKG_MS)));
  return hasil;
}

const langsung = <T>(data: T, berlakuPada: string | null, sumber = "langsung dari BMKG", atribusi = ATRIBUSI_BMKG): Hasil<T> => ({
  sumber,
  status: "terbaru",
  diambilPada: new Date().toISOString(),
  berlakuPada,
  atribusi,
  data,
});

async function gempaLangsung(): Promise<Hasil<Gempa[]>> {
  const terbaru = uraiGempa(JSON.parse(await mintaBmkg(ALAMAT.gempa)));
  const data = gabungGempa(terbaru, uraiGempa(JSON.parse(await mintaBmkg(ALAMAT.dirasakan))), keadaan.gempa?.data ?? []);
  return langsung(data, data[0]?.waktu ?? null);
}

async function peringatanLangsung(): Promise<Hasil<Peringatan[]>> {
  const lama = keadaan.peringatan?.data ?? [];
  const baru: Peringatan[] = [];
  for (const tautan of tautanPeringatanNtb(await mintaBmkg(ALAMAT.peringatan))) {
    if (lama.some((p) => p.tautan === tautan)) continue;
    const p = uraiPeringatan(await mintaBmkg(tautan), tautan);
    if (p) baru.push(p);
  }
  const data = [...baru, ...lama].sort((a, b) => b.berlaku.localeCompare(a.berlaku));
  return langsung(data, data[0]?.berlaku ?? null);
}

const mintaJson = (url: string) => minta(url).then((r) => r.json() as Promise<unknown>);
const lautLangsung = async () => langsung(uraiLaut(...(await Promise.all([mintaJson(ALAMAT_LINGKUNGAN.ombak), mintaJson(ALAMAT_LINGKUNGAN.angin)]))), null, "langsung dari Open-Meteo", ATRIBUSI_LAUT);
const udaraLangsung = async () => langsung(uraiUdara(await mintaJson(ALAMAT_LINGKUNGAN.udara)), null, "langsung dari Open-Meteo", ATRIBUSI_UDARA);

const LANGSUNG: Partial<Record<Jenis, () => Promise<Hasil<unknown>>>> = { gempa: gempaLangsung, peringatan: peringatanLangsung, laut: lautLangsung, udara: udaraLangsung };
// Open-Meteo diambil server sekali untuk semua orang. Browser hanya memintanya sendiri kalau salinan itu tidak ada atau basi.
const perluLangsung = (jenis: Jenis) => jenis === "gempa" || jenis === "peringatan" || statusData(jenis) !== "terbaru";
const terakhir = new Map<Jenis | "arsip", number>();
let kabari: (jenis: Jenis | "arsip") => void = () => {};

function terima<J extends Jenis>(jenis: J, hasil: NonNullable<Keadaan[J]>): void {
  const lama = keadaan[jenis]?.diambilPada;
  if (!hasil.diambilPada || (lama && lama > hasil.diambilPada)) return;
  keadaan[jenis] = hasil as Keadaan[J];
  kabari(jenis);
}

async function perbarui(jenis: Jenis): Promise<void> {
  terakhir.set(jenis, Date.now());
  keadaan.sedang.add(jenis);
  // Salinan server tampil lebih dulu, lalu diganti data langsung dari BMKG kalau berhasil.
  await minta(`/api/${jenis}`)
    .then((r) => r.json())
    .then((hasil) => terima(jenis, hasil))
    .catch(() => {});
  if (LANGSUNG[jenis] && perluLangsung(jenis)) {
    await LANGSUNG[jenis]()
      .then((hasil) => terima(jenis, hasil as never))
      .catch(() => {});
  }
  keadaan.sedang.delete(jenis);
  if (jenis === "prakiraan" && !keadaan.prakiraan) for (const kode of KECAMATAN_UTAMA) void lengkapiPrakiraan(kode);
  kabari(jenis);
}

function perbaruiArsip(): void {
  terakhir.set("arsip", Date.now());
  minta("/api/arsip")
    .then((r) => r.json())
    .then((isi: CatatanArsip) => {
      keadaan.arsip = isi;
      kabari("arsip");
    })
    .catch(() => {});
}

export function perbaruiYangPerlu(paksa = false): void {
  if (document.hidden) return;
  const kini = Date.now();
  for (const jenis of Object.keys(ULANG) as Jenis[]) {
    if (!keadaan.sedang.has(jenis) && (paksa || kini - (terakhir.get(jenis) ?? 0) >= ULANG[jenis])) void perbarui(jenis);
  }
  if (paksa || kini - (terakhir.get("arsip") ?? 0) >= 15 * MENIT) perbaruiArsip();
}

export function mulaiData(saatBerubah: (jenis: Jenis | "arsip") => void): void {
  kabari = saatBerubah;
  perbaruiYangPerlu(true);
  setInterval(perbaruiYangPerlu, 30_000);
  document.addEventListener("visibilitychange", () => perbaruiYangPerlu());
  addEventListener("online", () => perbaruiYangPerlu(true));
}

const dicoba = new Set<string>();
// Dipakai kalau salinan server belum memuat kecamatan yang dibuka.
export async function lengkapiPrakiraan(kode: string): Promise<void> {
  const k = KECAMATAN.find((d) => d.kode === kode);
  if (!k?.wakil || keadaan.prakiraan?.data[kode] || keadaan.sedang.has("prakiraan") || dicoba.has(kode)) return;
  dicoba.add(kode);
  try {
    const { analisis, langkah } = uraiPrakiraan(JSON.parse(await mintaBmkg(ALAMAT.cuaca(k.wakil.desa))));
    const diambilPada = new Date().toISOString();
    const data = { ...keadaan.prakiraan?.data, [kode]: { analisis, diambilPada, langkah } };
    keadaan.prakiraan = { ...(keadaan.prakiraan ?? langsung({}, analisis)), data };
  } catch {
    setTimeout(() => dicoba.delete(kode), 60_000);
  }
  kabari("prakiraan");
}

const SETENGAH_LANGKAH_MS = 90 * MENIT;

export function langkahPada(kode: string, waktu: Date): Langkah | null {
  const t = waktu.getTime();
  let terdekat: Langkah | null = null;
  for (const l of keadaan.prakiraan?.data[kode]?.langkah ?? []) {
    if (Math.abs(l[0] - t) <= SETENGAH_LANGKAH_MS && (!terdekat || Math.abs(l[0] - t) < Math.abs(terdekat[0] - t))) terdekat = l;
  }
  return terdekat;
}

export const peringatanPada = (waktu: Date): Peringatan[] =>
  (keadaan.peringatan?.data ?? []).filter((p) => p.kecamatan.length > 0 && Date.parse(p.berlaku) <= waktu.getTime() && waktu.getTime() < Date.parse(p.habis));

export const gempaDekat = (): Gempa[] => (keadaan.gempa?.data ?? []).filter((g) => g.jarakKm <= JARAK_DEKAT_KM);
export interface KeadaanLaut {
  waktu: Date;
  ombak: number | null;
  arahOmbak: number | null;
  periode: number | null;
  angin: number | null;
  arahAngin: number | null;
  hembusan: number | null;
}
export function lautPada(id: string, waktu: Date): KeadaanLaut | null {
  const d = keadaan.laut?.data[id];
  if (!d) return null;
  const i = jamKe(d, waktu);
  const ambil = (deret: (number | null)[]) => deret[i] ?? null;
  if (ambil(d.ombak) === null && ambil(d.angin) === null) return null;
  return { waktu: waktuJamKe(d, i), ombak: ambil(d.ombak), arahOmbak: ambil(d.arahOmbak), periode: ambil(d.periode), angin: ambil(d.angin), arahAngin: ambil(d.arahAngin), hembusan: ambil(d.hembusan) };
}

// Kotak pengambilan ikut memuat tepi Bali dan Sumbawa, jadi disaring lagi dengan zona Lombok.
export const panasPada = (waktu: Date): TitikPanas[] =>
  (keadaan.panas?.data ?? []).filter((p) => {
    const umur = waktu.getTime() - Date.parse(p.waktu);
    return umur >= 0 && umur < 24 * 60 * MENIT && diDalam([p.bujur, p.lintang], ZONA);
  });
export const kunciPanas = (p: TitikPanas) => `${p.waktu} ${p.satelit} ${p.bujur} ${p.lintang}`;
export const kunciGempa = (g: Gempa) => `${g.waktu} ${g.bujur} ${g.lintang}`;
