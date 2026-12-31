import type { Map as PetaMapLibre } from "maplibre-gl";
import { h } from "./dom";

type Modul = typeof import("./pergerakan");
export const LAPISAN_GERAK = ["berita", "lalin", "pesawat", "genangan", "laporan", "cctv", "hujan"] as const;
export type LapisanGerak = (typeof LAPISAN_GERAK)[number];
export interface KeadaanGerak {
  waktu: Date;
  // Lalu lintas dan laporan warga hanya ada untuk saat ini. Posisi pesawat jam lain diambil dari arsip.
  sekarang: boolean;
  bergerak: boolean;
  nyala: Record<LapisanGerak, boolean>;
}

const JEDA_ULANG_MS = 30_000;
let modul: Modul | null = null;
let memuat = false;
let gagalPada = 0;
let kabari: () => void = () => {};

export const saatGerakBerubah = (kerja: () => void) => void (kabari = kerja);
export const modulGerak = () => modul;

// Berita, pesawat, dan lalu lintas dimuat setelah petanya siap, supaya pembukaan pertama tetap ringan.
export function muatGerak(paksa = false): void {
  if (modul || memuat || (!paksa && Date.now() - gagalPada < JEDA_ULANG_MS)) return;
  memuat = true;
  import("./pergerakan")
    .then((m) => {
      modul = m;
      m.mulaiPergerakan(() => kabari());
    })
    .catch(() => (gagalPada = Date.now()))
    .finally(() => {
      memuat = false;
      kabari();
    });
}

export function gambarGerak(peta: PetaMapLibre, keadaan: KeadaanGerak): void {
  if (modul) modul.gambarPergerakan(peta, keadaan);
  else if (Object.values(keadaan.nyala).some(Boolean)) muatGerak();
}

export function isiGerak(nama: string, isi: (m: Modul) => Node[]): Node[] {
  if (modul) return isi(modul);
  muatGerak();
  if (memuat) return [h("p", { class: "kosong" }, `Memuat ${nama}`)];
  return [h("p", { class: "kosong" }, `Bagian ${nama} gagal dimuat. Periksa koneksi, lalu coba lagi.`), h("button", { type: "button", class: "tombol", "data-kunci": `muat-${nama}`, click: () => muatGerak(true) }, `Muat ${nama}`)];
}
