import type { AddLayerObject, Map as PetaMapLibre, SourceSpecification } from "maplibre-gl";
import type { IdCerita } from "../cerita";
import type { Tingkat } from "../kualitas";

export type Kotak = [barat: number, selatan: number, timur: number, utara: number];
export type Tujuan = { kotak: Kotak } | { pusat: [number, number]; zoom: number; miring?: number };

export interface Cerita {
  id: IdCerita;
  muat(map: PetaMapLibre, signal: AbortSignal): Promise<void>;
  aturWaktu?(nilai: number): void;
  aturKualitas(tingkat: Tingkat): void;
  ketuk?(titik: { x: number; y: number }): void;
  // Harus aman dipanggil dua kali.
  lepas(map: PetaMapLibre): void;
}

// Yang disediakan main.ts untuk cerita.
export interface Konteks {
  peta: PetaMapLibre;
  wadah: HTMLElement;
  tingkat: Tingkat;
  awal: { bagian?: string; tahun?: number };
  kepala: (bacaan: string, keterangan: string) => void;
  arahkan: (tujuan: Tujuan) => void;
  cahaya: (siang: boolean) => void;
  simpan: (bagian: string, tahun?: number) => void;
}

// Satu bagian cerita, misalnya "Pohon hilang". Hanya satu yang terpasang di peta.
export interface Bagian {
  id: string;
  nama: string;
  // Peta diredupkan di belakang data. Yang gambarnya sendiri perlu terang memakai cahaya siang.
  siang?: boolean;
  pasang: (ruang: Ruang) => Promise<Kait | void>;
}
export interface Kait {
  aturWaktu?: (nilai: number) => void;
  aturKualitas?: (tingkat: Tingkat) => void;
  ketuk?: (titik: { x: number; y: number }) => void;
}
export interface Ruang {
  papan: Papan;
  isi: HTMLElement;
  signal: AbortSignal;
  tingkat: Tingkat;
  tahun: number | undefined;
  konteks: Konteks;
}

// Mencatat semua yang dipasang di peta, supaya tidak ada lapisan yang tertinggal setelah cerita ditutup.
export class Papan {
  private sumber: string[] = [];
  private lapisan: string[] = [];
  private lain: (() => void)[] = [];
  constructor(readonly peta: PetaMapLibre) {}

  tambahSumber(id: string, isi: SourceSpecification): void {
    this.peta.addSource(id, isi);
    this.sumber.push(id);
  }
  tambahLapisan(isi: AddLayerObject, sebelum?: string): void {
    this.peta.addLayer(isi, sebelum);
    this.lapisan.push(isi.id);
  }
  buangLapisan(id: string): void {
    if (this.peta.getLayer(id)) this.peta.removeLayer(id);
    this.lapisan = this.lapisan.filter((l) => l !== id);
  }
  saatLepas(kerja: () => void): void {
    this.lain.push(kerja);
  }
  lepas(): void {
    for (const kerja of this.lain.splice(0)) kerja();
    for (const id of this.lapisan.splice(0).reverse()) if (this.peta.getLayer(id)) this.peta.removeLayer(id);
    for (const id of this.sumber.splice(0)) if (this.peta.getSource(id)) this.peta.removeSource(id);
  }
}
