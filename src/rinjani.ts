import isi from "../data/rinjani.json";
import type { Titik } from "../bersama/tipe";

// Diisi manual dari MAGMA Indonesia. Cara memperbaruinya ada di docs/SUMBER-DATA.md.
export const RINJANI = isi;
export const KAWAH_BARUJARI: Titik = [116.4225, -8.4114];
const NAMA_LEVEL: Record<number, string> = { 1: "Normal", 2: "Waspada", 3: "Siaga", 4: "Awas" };
const ANGKA_ROMAWI = ["", "I", "II", "III", "IV"];
const HARI_MS = 86_400_000;
const BATAS_UMUR_HARI = 7;

export const levelRinjani = `Level ${ANGKA_ROMAWI[isi.level]}, ${NAMA_LEVEL[isi.level]}`;
export const tanggalIsi = (tanggal: string) => new Date(`${tanggal}T00:00:00+08:00`);
export const rinjaniBasi = (kini = Date.now()) => kini - tanggalIsi(isi.dicek).getTime() > (BATAS_UMUR_HARI + 1) * HARI_MS;
export const pendakianBerlaku = (kini = Date.now()) => kini < tanggalIsi(isi.pendakian.sampai).getTime() + HARI_MS;

export function lingkaran([lon, lat]: Titik, radiusKm: number, sisi = 48): Titik[] {
  const perDerajat = 111.2;
  return Array.from({ length: sisi + 1 }, (_, i): Titik => {
    const sudut = (i / sisi) * 2 * Math.PI;
    return [lon + (radiusKm * Math.cos(sudut)) / (perDerajat * Math.cos((lat * Math.PI) / 180)), lat + (radiusKm * Math.sin(sudut)) / perDerajat];
  });
}
