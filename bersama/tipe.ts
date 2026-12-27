export type StatusData = "terbaru" | "terlambat" | "gagal";

export interface Hasil<T> {
  sumber: string;
  status: StatusData;
  diambilPada: string | null;
  berlakuPada: string | null;
  atribusi: string;
  data: T;
}

export interface Gempa {
  waktu: string;
  bujur: number;
  lintang: number;
  magnitudo: number;
  kedalamanKm: number | null;
  wilayah: string;
  dirasakan: string | null;
  potensi: string | null;
  jarakKm: number;
}

export type Titik = [bujur: number, lintang: number];

export interface Peringatan {
  id: string;
  judul: string;
  kejadian: string;
  keparahan: string;
  berlaku: string;
  habis: string;
  uraian: string;
  tautan: string;
  kecamatan: string[];
  poligon: Titik[][];
}

// Larik, bukan objek, karena 54 kecamatan dikirim sekaligus ke HP.
export type Langkah = [
  waktu: number,
  suhu: number | null,
  kode: number | null,
  cuaca: string,
  kelembapan: number | null,
  anginKmj: number | null,
  arahDari: string | null,
  tutupanAwan: number | null,
];

export interface Prakiraan {
  analisis: string | null;
  diambilPada: string;
  langkah: Langkah[];
}

export interface Kecamatan {
  kode: string;
  nama: string;
  kabupaten: string;
  lon: number;
  lat: number;
  wakil: { desa: string; nama: string } | null;
}

export interface CatatanArsip {
  sejak: string | null;
  gempa: number;
  peringatan: number;
  prakiraan: number;
  // Alasan kegagalan terakhir per jenis data, supaya data yang kurang bisa ditelusuri.
  kendala?: string[];
  slotHariIni: number[];
}

export type Angka = number | null;

// Deret per jam. Indeks 0 adalah jam `mulai` (milidetik UTC).
export interface DeretLaut {
  mulai: number;
  ombak: Angka[];
  arahOmbak: Angka[];
  periode: Angka[];
  angin: Angka[];
  arahAngin: Angka[];
  hembusan: Angka[];
}

export interface DeretUdara {
  mulai: number;
  pm25: Angka[];
}

export interface TitikPanas {
  waktu: string;
  bujur: number;
  lintang: number;
  satelit: string;
  keyakinan: "rendah" | "sedang" | "tinggi";
  dayaMw: Angka;
}
