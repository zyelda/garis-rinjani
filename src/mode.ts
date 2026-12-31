import type { NamaLapisan } from "./lapisan";

export type NamaMode = "harian" | "bencana" | "wisata" | "malam";
export const LAPISAN_MODE: Record<NamaMode, NamaLapisan[]> = {
  harian: ["cuaca", "awan", "lalin", "berita"],
  bencana: ["gempa", "peringatan", "laporan", "panas", "rinjani"],
  wisata: ["cuaca", "laut", "udara", "pesawat"],
  malam: ["cahaya", "awan", "pesawat"],
};
export const LAPISAN_MAKS = 5;

export function catatanLapisan(lapisan: Record<NamaLapisan, boolean>): string {
  const jumlah = Object.values(lapisan).filter(Boolean).length;
  return jumlah > LAPISAN_MAKS ? `${jumlah} lapisan menyala. Lebih dari ${LAPISAN_MAKS} membuat peta padat dan bisa memperlambat HP.` : "";
}

const SEMUA: NamaLapisan[] = ["cuaca", "awan", "hujan", "laut", "udara", "gempa", "peringatan", "laporan", "panas", "rinjani", "cahaya", "lalin", "cctv", "berita", "pesawat", "genangan"];
export const lapisanUntuk = (mode: NamaMode) => Object.fromEntries(SEMUA.map((nama) => [nama, LAPISAN_MODE[mode].includes(nama)])) as Record<NamaLapisan, boolean>;
