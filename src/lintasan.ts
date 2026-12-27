import type { Pesawat } from "../bersama/tipe";

// Setelah semenit tanpa kabar, posisinya ditulis sebagai posisi terakhir dan tidak digerakkan lagi.
export const BATAS_GERAK_MS = 60_000;

type Letak = [number, number];
export interface Lintasan {
  dari: Letak;
  mulai: number;
  lama: number;
}

// Pesawat meluncur dari titik lama ke titik baru, jadi yang digambar selalu di antara dua posisi yang tercatat.
export function lintasanBaru(dari: Letak, sebelum: Pesawat, sesudah: Pesawat, kini: number): Lintasan | null {
  const jarak = Date.parse(sesudah.posisiPada) - Date.parse(sebelum.posisiPada);
  return jarak > 0 ? { dari, mulai: kini, lama: Math.min(jarak, BATAS_GERAK_MS) } : null;
}

export function letakPada(p: Pesawat, lintasan: Lintasan | undefined, kini: number): Letak {
  if (!lintasan) return [p.bujur, p.lintang];
  const t = Math.min(1, Math.max(0, (kini - lintasan.mulai) / lintasan.lama));
  const [x, y] = lintasan.dari;
  return [x + (p.bujur - x) * t, y + (p.lintang - y) * t];
}

export const posisiBasi = (p: Pesawat, kini: number) => kini - Date.parse(p.posisiPada) > BATAS_GERAK_MS;
