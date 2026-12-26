import type { NamaLapisan } from "./lapisan";
import type { PilihanKualitas } from "./kualitas";

export type Tema = "otomatis" | "terang" | "gelap";
export interface Setelan {
  tema: Tema;
  kualitas: PilihanKualitas;
  lapisan: Record<NamaLapisan, boolean>;
}

const KUNCI = "garis-rinjani";
const AWAL: Setelan = { tema: "otomatis", kualitas: "otomatis", lapisan: { cuaca: true, gempa: true, peringatan: true } };

function baca(): Setelan {
  try {
    const isi = JSON.parse(localStorage.getItem(KUNCI) ?? "{}") as Partial<Setelan>;
    return { ...AWAL, ...isi, lapisan: { ...AWAL.lapisan, ...isi.lapisan } };
  } catch {
    return structuredClone(AWAL);
  }
}

export const setelan = baca();

export function simpanSetelan(): void {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(setelan));
  } catch {
    // Mode privat bisa menolak penyimpanan. Setelan tetap berlaku sampai halaman ditutup.
  }
}
