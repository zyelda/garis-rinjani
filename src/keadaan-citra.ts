import type { StatusData } from "../bersama/tipe";

// Dipisah dari awan.ts dan cahaya-malam.ts supaya lembar bisa membacanya tanpa ikut memuat pengolah gambarnya.
export const keadaanAwan: { tampil: number | null; terbaru: number | null; dicek: number | null; sibuk: boolean; gagal: boolean; putar: string | null; siang: boolean } = {
  tampil: null,
  terbaru: null,
  dicek: null,
  sibuk: false,
  gagal: false,
  putar: null,
  // Citra yang sedang tampil berasal dari cahaya tampak 1 km, bukan inframerah.
  siang: false,
};
export const keadaanCahaya: { tanggal: string | null; sibuk: boolean; gagal: boolean; terlihat: boolean } = { tanggal: null, sibuk: false, gagal: false, terlihat: false };
export const keadaanHujan: { tampil: number | null; terbaru: number | null; kotak: number; tertinggi: number; sibuk: boolean; gagal: boolean } = { tampil: null, terbaru: null, kotak: 0, tertinggi: 0, sibuk: false, gagal: false };

const MENIT = 60_000;
// Citra terbaru biasanya berumur 26 sampai 43 menit saat tersedia.
const BATAS_SEGAR_MS = 75 * MENIT;
export const JARAK_CITRA_MAKS_MS = 90 * MENIT;
// Daftar waktu utama dari NASA hanya memuat 24 jam terakhir. Sebelum itu daftarnya diambil per hari.
export const citraLama = (waktu: number) => Date.now() - waktu > 23 * 60 * MENIT;

export function statusAwan(kini = Date.now()): StatusData {
  if (keadaanAwan.terbaru === null || (keadaanAwan.gagal && keadaanAwan.tampil === null)) return "gagal";
  return kini - keadaanAwan.terbaru > BATAS_SEGAR_MS ? "terlambat" : "terbaru";
}
