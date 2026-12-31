import type { Map as PetaMapLibre } from "maplibre-gl";
import { ambilEl } from "./dom";
import { keadaanAwan, keadaanCahaya, keadaanHujan } from "./keadaan-citra";
import { tanggalIsi } from "./rinjani";
import { jamWita, sehariWita, tanggalWita } from "./waktu";

let awan: typeof import("./awan") | null = null;
let cahaya: typeof import("./cahaya-malam") | null = null;
export interface NyalaCitra {
  awan: boolean;
  cahaya: boolean;
}
let nyala: NyalaCitra = { awan: false, cahaya: false };

// Pengolah gambarnya baru dimuat saat lapisannya dinyalakan pertama kali.
export async function aturCitra(peta: PetaMapLibre, waktu: () => Date, baru: NyalaCitra, saatBerubah: (hanyaPutaran: boolean) => void): Promise<void> {
  nyala = baru;
  const tugas: Promise<unknown>[] = [];
  if (nyala.awan && !awan) tugas.push(import("./awan").then((m) => (awan = m)));
  if (nyala.cahaya && !cahaya) tugas.push(import("./cahaya-malam").then((m) => (cahaya = m)));
  for (const hasil of await Promise.allSettled(tugas)) if (hasil.status === "rejected") console.warn("Pengolah citra gagal dimuat", hasil.reason);
  awan?.nyalakanAwan(peta, nyala.awan, waktu(), saatBerubah);
  cahaya?.nyalakanCahaya(peta, nyala.cahaya, () => saatBerubah(false));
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

const jamCitra = (ms: number) => `${sehariWita(new Date(ms), new Date()) ? "" : `${tanggalWita(new Date(ms))} `}${jamWita(new Date(ms))}`;

// Jam citra selalu tampak di peta, karena awannya bisa berumur setengah jam lebih.
export function tulisCatatan(): void {
  const isi: string[] = [];
  if (nyala.awan && keadaanAwan.tampil !== null) isi.push(`Awan ${jamCitra(keadaanAwan.tampil)}, NASA`);
  if (keadaanHujan.tampil !== null) isi.push(`Hujan perkiraan satelit, sekitar 10 km, pukul ${jamCitra(keadaanHujan.tampil)}`);
  if (keadaanCahaya.terlihat && keadaanCahaya.tanggal) isi.push(`Cahaya malam ${tanggalWita(tanggalIsi(keadaanCahaya.tanggal)).split(", ")[1]}, ilustrasi satelit sekitar 500 m`);
  const el = ambilEl("catatan-citra");
  const teks = isi.join(". ");
  if (el.textContent !== teks) el.textContent = teks;
  el.hidden = !teks;
}
