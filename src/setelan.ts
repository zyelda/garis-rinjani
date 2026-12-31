import type { NamaLapisan } from "./lapisan";
import type { PilihanKualitas } from "./kualitas";
import { lapisanUntuk, type NamaMode } from "./mode";

export type Tema = "otomatis" | "terang" | "gelap";
export type NamaTampilan = "satelit" | "klasik" | "lalin";
export interface Setelan {
  tema: Tema;
  kualitas: PilihanKualitas;
  // Gerak yang berlangsung lama: tetes hujan dan pesawat yang meluncur.
  gerak: boolean;
  mode: NamaMode;
  tampilan: NamaTampilan;
  bangunan: boolean;
  lapisan: Record<NamaLapisan, boolean>;
}

const KUNCI = "garis-rinjani";
const AWAL: Setelan = { tema: "otomatis", kualitas: "otomatis", gerak: true, mode: "harian", tampilan: "satelit", bangunan: true, lapisan: lapisanUntuk("harian") };

function baca(): Setelan {
  try {
    const isi = JSON.parse(localStorage.getItem(KUNCI) ?? "{}") as Partial<Setelan>;
    const mode = isi.mode ?? AWAL.mode;
    // Setelan dari sebelum ada mode menyalakan semua lapisan, jadi yang dipakai pilihan bawaan modenya.
    return { ...AWAL, ...isi, mode, lapisan: { ...lapisanUntuk(mode), ...(isi.mode && isi.lapisan) } };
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
