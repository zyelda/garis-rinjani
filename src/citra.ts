import type { Map as PetaMapLibre } from "maplibre-gl";
import { ambilEl } from "./dom";
import { keadaanAwan, keadaanCahaya } from "./keadaan-citra";
import { tanggalIsi } from "./rinjani";
import { setelan } from "./setelan";
import { jamWita, sehariWita, tanggalWita } from "./waktu";

let awan: typeof import("./awan") | null = null;
let cahaya: typeof import("./cahaya-malam") | null = null;

// Pengolah gambarnya baru dimuat saat lapisannya dinyalakan pertama kali.
export async function aturCitra(peta: PetaMapLibre, waktu: () => Date, saatBerubah: (hanyaPutaran: boolean) => void): Promise<void> {
  const tugas: Promise<unknown>[] = [];
  if (setelan.lapisan.awan && !awan) tugas.push(import("./awan").then((m) => (awan = m)));
  if (setelan.lapisan.cahaya && !cahaya) tugas.push(import("./cahaya-malam").then((m) => (cahaya = m)));
  for (const hasil of await Promise.allSettled(tugas)) if (hasil.status === "rejected") console.warn("Pengolah citra gagal dimuat", hasil.reason);
  awan?.nyalakanAwan(peta, setelan.lapisan.awan, waktu(), saatBerubah);
  cahaya?.nyalakanCahaya(peta, setelan.lapisan.cahaya, () => saatBerubah(false));
}

export const putarAwan = () => void awan?.putarAwan();

export function perbaruiCitra(waktu: Date, ketinggianMatahari: number, terang: number): void {
  awan?.perbaruiAwan(waktu);
  // Malam hari awannya diredupkan lebih jauh daripada citra, supaya tidak mengalahkan cahaya kota.
  awan?.terangAwan(1 - (1 - terang) * 1.6);
  cahaya?.pilihMalam(waktu);
  cahaya?.kuatkanCahaya(ketinggianMatahari);
  tulisCatatan();
}

// Jam citra selalu tampak di peta, karena awannya bisa berumur setengah jam lebih.
export function tulisCatatan(): void {
  const { tampil } = keadaanAwan;
  const isi: string[] = [];
  if (setelan.lapisan.awan && tampil !== null) isi.push(`Awan ${sehariWita(new Date(tampil), new Date()) ? "" : `${tanggalWita(new Date(tampil))} `}${jamWita(new Date(tampil))}, NASA`);
  if (keadaanCahaya.terlihat && keadaanCahaya.tanggal) isi.push(`Cahaya malam ${tanggalWita(tanggalIsi(keadaanCahaya.tanggal)).split(", ")[1]}, ilustrasi satelit sekitar 500 m`);
  const el = ambilEl("catatan-citra");
  const teks = isi.join(". ");
  if (el.textContent !== teks) el.textContent = teks;
  el.hidden = !teks;
}
