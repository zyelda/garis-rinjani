import { ALAMAT, ATRIBUSI_BMKG, JEDA_BMKG_MS, KECAMATAN, gabungGempa, tautanPeringatanNtb, uraiGempa, uraiPeringatan, uraiPrakiraan } from "../bersama/bmkg";
import { diDalam } from "../bersama/geo";
import { ALAMAT_LINGKUNGAN, ATRIBUSI_LAUT, ATRIBUSI_UDARA, jamKe, uraiLaut, uraiUdara, waktuJamKe } from "../bersama/lingkungan";
import type { BahanGenangan, Berita, CatatanArsip, DeretLaut, DeretUdara, Gempa, Hasil, Langkah, Penerbangan, Peringatan, Prakiraan, RekamanHari, StatusData, TitikPanas } from "../bersama/tipe";
import { KECAMATAN_UTAMA } from "./nama";
import { padaMenitWita, tanggalIsoWita } from "./waktu";
import { ZONA } from "./zona";

const MENIT = 60_000;
export const JARAK_DEKAT_KM = 500;
export type DaftarPrakiraan = Record<string, Prakiraan>;
export type Jenis = "gempa" | "peringatan" | "prakiraan" | "laut" | "udara" | "panas" | "berita" | "penerbangan" | "genangan";

export interface Keadaan {
  gempa: Hasil<Gempa[]> | null;
  peringatan: Hasil<Peringatan[]> | null;
  prakiraan: Hasil<DaftarPrakiraan> | null;
  laut: Hasil<Record<string, DeretLaut>> | null;
  udara: Hasil<Record<string, DeretUdara>> | null;
  panas: Hasil<TitikPanas[]> | null;
  berita: Hasil<Berita[]> | null;
  penerbangan: Hasil<Penerbangan[]> | null;
  genangan: Hasil<BahanGenangan> | null;
  arsip: CatatanArsip | null;
  sedang: Set<Jenis>;
}

const tanpaIsi = (): Keadaan => ({ gempa: null, peringatan: null, prakiraan: null, laut: null, udara: null, panas: null, berita: null, penerbangan: null, genangan: null, arsip: null, sedang: new Set() });
export const keadaanKini = tanpaIsi();
// Yang ditampilkan: data langsung, atau rekaman hari yang dipilih di mesin waktu.
export let keadaan = keadaanKini;

const BATAS_SEGAR: Record<Jenis, number> = { gempa: 10 * MENIT, peringatan: 20 * MENIT, prakiraan: 60 * MENIT, laut: 180 * MENIT, udara: 180 * MENIT, panas: 180 * MENIT, berita: 90 * MENIT, penerbangan: 20 * MENIT, genangan: 400 * MENIT };
const ULANG: Record<Jenis, number> = { gempa: 2 * MENIT, peringatan: 5 * MENIT, prakiraan: 15 * MENIT, laut: 30 * MENIT, udara: 30 * MENIT, panas: 15 * MENIT, berita: 10 * MENIT, penerbangan: 5 * MENIT, genangan: 30 * MENIT };
// Bahan genangan hanya diambil kalau lapisan atau bagiannya dibuka.
const ditunda = new Set<Jenis>(["genangan"]);
const BATAS_ANALISIS_MS = 30 * 60 * MENIT;

// Umur dihitung ulang di sini karena jawaban bisa datang dari simpanan saat luring.
export function statusData(jenis: Jenis, kini = Date.now()): StatusData {
  const hasil = keadaanKini[jenis];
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
  const data = gabungGempa(terbaru, uraiGempa(JSON.parse(await mintaBmkg(ALAMAT.dirasakan))), keadaanKini.gempa?.data ?? []);
  return langsung(data, data[0]?.waktu ?? null);
}

async function peringatanLangsung(): Promise<Hasil<Peringatan[]>> {
  const lama = keadaanKini.peringatan?.data ?? [];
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
  const lama = keadaanKini[jenis]?.diambilPada;
  if (!hasil.diambilPada || (lama && lama > hasil.diambilPada)) return;
  keadaanKini[jenis] = hasil as Keadaan[J];
  kabari(jenis);
}

async function perbarui(jenis: Jenis): Promise<void> {
  terakhir.set(jenis, Date.now());
  keadaanKini.sedang.add(jenis);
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
  keadaanKini.sedang.delete(jenis);
  if (jenis === "prakiraan" && !keadaanKini.prakiraan) for (const kode of KECAMATAN_UTAMA) void lengkapiPrakiraan(kode);
  kabari(jenis);
}

function perbaruiArsip(): void {
  terakhir.set("arsip", Date.now());
  minta("/api/arsip")
    .then((r) => r.json())
    .then((isi: CatatanArsip) => {
      keadaanKini.arsip = isi;
      kabari("arsip");
    })
    .catch(() => {});
}

export function perbaruiYangPerlu(paksa = false): void {
  if (document.hidden) return;
  const kini = Date.now();
  for (const jenis of Object.keys(ULANG) as Jenis[]) {
    if (!ditunda.has(jenis) && !keadaanKini.sedang.has(jenis) && (paksa || kini - (terakhir.get(jenis) ?? 0) >= ULANG[jenis])) void perbarui(jenis);
  }
  if (paksa || kini - (terakhir.get("arsip") ?? 0) >= 15 * MENIT) perbaruiArsip();
}

export function pakaiJenis(jenis: Jenis): void {
  if (ditunda.delete(jenis)) void perbarui(jenis);
}

export function mulaiData(saatBerubah: (jenis: Jenis | "arsip") => void): void {
  kabari = saatBerubah;
  perbaruiYangPerlu(true);
  setInterval(perbaruiYangPerlu, 30_000);
  document.addEventListener("visibilitychange", () => perbaruiYangPerlu());
  addEventListener("online", () => perbaruiYangPerlu(true));
}

const SLOT_MS = 15 * MENIT;
const SIMPAN_HARI_INI_MS = 5 * MENIT;
const rekaman = new Map<number, { pada: number; janji: Promise<RekamanHari> }>();
export const awalHari = (waktu: Date) => padaMenitWita(waktu, 0).getTime();

export function ambilRekaman(awal: number): Promise<RekamanHari> {
  const ada = rekaman.get(awal);
  // Rekaman yang diambil sebelum harinya selesai belum lengkap, jadi umurnya dibatasi.
  if (ada && (ada.pada > awal + 24 * 60 * MENIT || Date.now() - ada.pada < SIMPAN_HARI_INI_MS)) return ada.janji;
  const janji = minta(`/api/hari/${tanggalIsoWita(new Date(awal))}`).then((r) => r.json() as Promise<RekamanHari>);
  rekaman.set(awal, { pada: Date.now(), janji });
  janji.catch(() => rekaman.delete(awal));
  if (rekaman.size > 4) rekaman.delete(rekaman.keys().next().value!);
  return janji;
}

export interface HariArsip {
  awal: number;
  status: "memuat" | "siap" | "gagal";
  slot: number[];
}
// Kosong berarti yang tampil hari ini atau hari yang akan datang, dari data langsung.
export let hariArsip: HariArsip | null = null;
let dilihat = new Date();

function keadaanDari(r: RekamanHari): Keadaan {
  const slot = r.slot.at(-1);
  const diambilPada = slot === undefined ? null : new Date(slot).toISOString();
  const bungkus = <T>(ada: boolean, data: T): Hasil<T> | null => (ada ? { sumber: "arsip Garis Rinjani", status: "terbaru", diambilPada, berlakuPada: null, atribusi: "", data } : null);
  const isi = <T extends object>(data: T) => bungkus(Object.keys(data).length > 0, data);
  // Daftar kosong hanya berarti "tidak ada kejadian" kalau pencatatannya berjalan hari itu.
  const daftar = <T>(data: T[]) => bungkus(data.length > 0 || slot !== undefined, data);
  return {
    ...tanpaIsi(),
    gempa: daftar(r.gempa), peringatan: daftar(r.peringatan), panas: daftar(r.panas), berita: daftar(r.berita), penerbangan: daftar(r.penerbangan),
    prakiraan: isi(r.prakiraan), laut: isi(r.laut), udara: isi(r.udara), genangan: bungkus(Object.keys(r.genangan.hujan).length > 0, r.genangan),
  };
}

async function bukaArsip(awal: number): Promise<void> {
  hariArsip = { awal, status: "memuat", slot: [] };
  keadaan = tanpaIsi();
  const hasil = await ambilRekaman(awal).catch(() => null);
  if (hariArsip?.awal !== awal) return;
  hariArsip = { awal, status: hasil ? "siap" : "gagal", slot: hasil?.slot ?? [] };
  if (hasil) keadaan = keadaanDari(hasil);
  kabari("arsip");
}

// Dipanggil tiap jam peta berubah. Hari yang sudah lewat dibaca dari arsip, selebihnya dari data langsung.
export function lihatWaktu(waktu: Date): void {
  dilihat = waktu;
  const awal = awalHari(waktu);
  if (awal >= awalHari(new Date())) {
    if (!hariArsip) return;
    hariArsip = null;
    keadaan = keadaanKini;
  } else if (hariArsip?.awal !== awal) void bukaArsip(awal);
}
export const ulangiArsip = () => void (hariArsip?.status === "gagal" && bukaArsip(hariArsip.awal));

export const slotDilihat = (): number[] | null => (hariArsip ? hariArsip.slot : (keadaanKini.arsip?.slotHariIni ?? null));
// Potongan terbaru baru tercatat setelah server selesai berjalan, jadi setengah jam terakhir dianggap terekam.
export function terekam(): boolean {
  const slot = slotDilihat();
  return !slot || dilihat.getTime() > Date.now() - 2 * SLOT_MS || slot.includes(Math.floor(dilihat.getTime() / SLOT_MS) * SLOT_MS);
}

const dicoba = new Set<string>();
// Dipakai kalau salinan server belum memuat kecamatan yang dibuka.
export async function lengkapiPrakiraan(kode: string): Promise<void> {
  const k = KECAMATAN.find((d) => d.kode === kode);
  if (hariArsip || !k?.wakil || keadaanKini.prakiraan?.data[kode] || keadaanKini.sedang.has("prakiraan") || dicoba.has(kode)) return;
  dicoba.add(kode);
  try {
    const { analisis, langkah } = uraiPrakiraan(JSON.parse(await mintaBmkg(ALAMAT.cuaca(k.wakil.desa))));
    const diambilPada = new Date().toISOString();
    const data = { ...keadaanKini.prakiraan?.data, [kode]: { analisis, diambilPada, langkah } };
    keadaanKini.prakiraan = { ...(keadaanKini.prakiraan ?? langsung({}, analisis)), data };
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

export const peringatanPada = (waktu: Date, dari = keadaan): Peringatan[] =>
  (dari.peringatan?.data ?? []).filter((p) => p.kecamatan.length > 0 && Date.parse(p.berlaku) <= waktu.getTime() && waktu.getTime() < Date.parse(p.habis));

export const gempaDekat = (dari = keadaan): Gempa[] => (dari.gempa?.data ?? []).filter((g) => g.jarakKm <= JARAK_DEKAT_KM);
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
