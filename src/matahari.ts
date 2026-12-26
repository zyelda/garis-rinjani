import * as SunCalc from "suncalc";

export const PUSAT_LOMBOK = { bujur: 116.32, lintang: -8.58 };

export interface PosisiMatahari {
  ketinggian: number;
  azimut: number;
}

export interface PosisiBulan {
  ketinggian: number;
  terang: number;
  fase: number;
}

export interface Cahaya {
  terangCitra: number;
  dasarCitra: number;
  saturasiCitra: number;
  kekuatanBayangan: number;
  selubungMalam: number;
  langit: string;
  cakrawala: string;
}

export function posisiMatahari(waktu: Date): PosisiMatahari {
  const { altitude, azimuth } = SunCalc.getPosition(waktu, PUSAT_LOMBOK.lintang, PUSAT_LOMBOK.bujur);
  return { ketinggian: altitude, azimut: (azimuth + 360) % 360 };
}

export function posisiBulan(waktu: Date): PosisiBulan {
  const { altitude } = SunCalc.getMoonPosition(waktu, PUSAT_LOMBOK.lintang, PUSAT_LOMBOK.bujur);
  const { fraction, phase } = SunCalc.getMoonIllumination(waktu);
  return { ketinggian: altitude, terang: fraction, fase: phase };
}

export function namaFase(posisi: PosisiMatahari): string {
  const pagi = posisi.azimut < 180;
  const h = posisi.ketinggian;
  if (h >= 6) return "Siang";
  if (h >= -0.833) return pagi ? "Cahaya emas pagi" : "Cahaya emas sore";
  if (h >= -6) return pagi ? "Fajar sipil" : "Senja sipil";
  if (h >= -12) return pagi ? "Fajar nautika" : "Senja nautika";
  return "Malam";
}

const ARAH = ["utara", "timur laut", "timur", "tenggara", "selatan", "barat daya", "barat", "barat laut"];

export function namaArah(azimut: number): string {
  return ARAH[Math.round((((azimut % 360) + 360) % 360) / 45) % 8]!;
}

type Rgb = [number, number, number];
interface Titik {
  h: number;
  terang: number;
  dasar: number;
  saturasi: number;
  bayangan: number;
  selubung: number;
  langit: Rgb;
  cakrawala: Rgb;
}

const TITIK: Titik[] = [
  { h: -18, terang: 0.62, dasar: 0.05, saturasi: -0.5, bayangan: 0.16, selubung: 0.28, langit: [9, 16, 24], cakrawala: [16, 27, 34] },
  { h: -12, terang: 0.64, dasar: 0.05, saturasi: -0.45, bayangan: 0.17, selubung: 0.26, langit: [13, 24, 36], cakrawala: [30, 44, 56] },
  { h: -6, terang: 0.72, dasar: 0.06, saturasi: -0.33, bayangan: 0.22, selubung: 0.2, langit: [36, 56, 78], cakrawala: [128, 106, 98] },
  { h: -0.8, terang: 0.84, dasar: 0.07, saturasi: -0.12, bayangan: 0.42, selubung: 0.1, langit: [86, 116, 138], cakrawala: [226, 164, 112] },
  { h: 6, terang: 0.98, dasar: 0.07, saturasi: 0.1, bayangan: 0.5, selubung: 0, langit: [116, 154, 176], cakrawala: [236, 208, 168] },
  { h: 25, terang: 1, dasar: 0.07, saturasi: 0.22, bayangan: 0.38, selubung: 0, langit: [108, 158, 188], cakrawala: [206, 220, 220] },
  { h: 90, terang: 1, dasar: 0.07, saturasi: 0.24, bayangan: 0.24, selubung: 0, langit: [96, 152, 190], cakrawala: [204, 220, 224] },
];

const campur = (a: number, b: number, t: number) => a + (b - a) * t;

function campurWarna(a: Rgb, b: Rgb, t: number): string {
  return `rgb(${a.map((nilai, i) => Math.round(campur(nilai, b[i]!, t))).join(",")})`;
}

// Bulan hanya menambah sedikit terang, dan hanya saat matahari sudah jauh di bawah ufuk.
const TAMBAHAN_BULAN = 0.1;

export function cahayaUntuk(ketinggian: number, bulan?: PosisiBulan): Cahaya {
  const h = Math.min(90, Math.max(-18, ketinggian));
  const atas = Math.max(1, TITIK.findIndex((titik) => titik.h >= h));
  const a = TITIK[atas - 1]!;
  const b = TITIK[atas]!;
  const t = (h - a.h) / (b.h - a.h);
  const gelap = Math.min(1, Math.max(0, (-6 - ketinggian) / 6));
  const sinarBulan = bulan && bulan.ketinggian > 0 ? bulan.terang * Math.sin((bulan.ketinggian * Math.PI) / 180) * gelap * TAMBAHAN_BULAN : 0;
  return {
    terangCitra: campur(a.terang, b.terang, t) + sinarBulan,
    dasarCitra: campur(a.dasar, b.dasar, t),
    saturasiCitra: campur(a.saturasi, b.saturasi, t),
    kekuatanBayangan: campur(a.bayangan, b.bayangan, t),
    selubungMalam: campur(a.selubung, b.selubung, t) - sinarBulan,
    langit: campurWarna(a.langit, b.langit, t),
    cakrawala: campurWarna(a.cakrawala, b.cakrawala, t),
  };
}

// Warna tengah laut dalam di utara Lombok pada citra yang sama.
const LAUT_CITRA: Rgb = [15, 28, 47];

// Meniru hitungan warna lapisan citra di MapLibre, supaya laut polos di latar menyatu dengan laut pada citra.
export function warnaLaut({ terangCitra, dasarCitra, saturasiCitra }: Cahaya): string {
  const rata = (LAUT_CITRA[0] + LAUT_CITRA[1] + LAUT_CITRA[2]) / 3;
  const faktor = saturasiCitra > 0 ? 1 - 1 / (1.001 - saturasiCitra) : -saturasiCitra;
  const rgb = LAUT_CITRA.map((nilai) => {
    const jenuh = Math.min(255, Math.max(0, nilai + (rata - nilai) * faktor));
    return Math.round(255 * dasarCitra + jenuh * (terangCitra - dasarCitra));
  });
  return `rgb(${rgb.join(",")})`;
}
