import type { NamaTampilan } from "./setelan";

// Dipisah dari tampilan.ts supaya Menu bisa membacanya tanpa ikut memuat pengatur petanya.
export const keadaanDekat: { alasan: "jatah" | "gagal" | null; muatGagal: boolean } = { alasan: null, muatGagal: false };

export const NAMA_TAMPILAN: Record<NamaTampilan, string> = { satelit: "Satelit", klasik: "Klasik", lalin: "Lalu lintas" };

const TENTANG: Record<NamaTampilan, string> = {
  satelit: "Dekatkan peta untuk citra yang lebih tajam. Tanggal pemotretannya tidak disebut penyedianya.",
  klasik: "Peta jalan dari OpenStreetMap, sampai gang dan nama desa.",
  lalin: "Kepadatan jalan dari TomTom, dan letak kamera lalu lintas Kota Mataram.",
};

export function catatanTampilan(tampilan: NamaTampilan): string {
  if (keadaanDekat.muatGagal) return "Pilihan tampilan gagal dimuat. Periksa koneksi, lalu pilih lagi.";
  if (tampilan === "satelit" && keadaanDekat.alasan === "jatah") return "Jatah gratis citra dekat sedang habis, jadi yang tampil citra 10 meter.";
  if (tampilan === "satelit" && keadaanDekat.alasan === "gagal") return "Citra dekat gagal diambil dan dicoba lagi otomatis. Sementara ini yang tampil citra 10 meter.";
  return TENTANG[tampilan];
}
