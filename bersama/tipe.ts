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
  // Jumlah potongan 15 menit yang terekam per hari. Kuncinya tanggal WITA, contohnya "2026-12-27".
  terekam?: Record<string, number>;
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

// Hujan per jam untuk satu kecamatan, dimulai dari jam `mulai`.
export interface DeretHujan {
  mulai: number;
  mm: Angka[];
}

// Debit sungai rata-rata harian. Kuncinya tanggal.
export type DeretDebit = Record<string, Angka>;

export interface BahanGenangan {
  hujan: Record<string, DeretHujan>;
  debit: Record<string, DeretDebit>;
}

export interface TitikPanas {
  waktu: string;
  bujur: number;
  lintang: number;
  satelit: string;
  keyakinan: "rendah" | "sedang" | "tinggi";
  dayaMw: Angka;
}

export type TingkatLokasi = "desa" | "kecamatan" | "kabupaten";

export interface LokasiBerita {
  id: string;
  nama: string;
  tingkat: TingkatLokasi;
  // Kode kecamatan, kosong untuk tempat yang lebih luas dari satu kecamatan.
  kode: string | null;
  lon: number;
  lat: number;
}

export interface Berita {
  judul: string;
  media: string;
  waktu: string;
  tautan: string;
  lokasi: LokasiBerita | null;
  // Lokasi sengaja tidak ditulis, misalnya karena korbannya anak.
  dilindungi: boolean;
  lain: { media: string; tautan: string }[];
}

export interface Penerbangan {
  arah: "datang" | "berangkat";
  nomor: string;
  maskapai: string | null;
  kota: string;
  jadwal: string;
  perkiraan: string | null;
  nyata: string | null;
  status: string;
}

export interface Pesawat {
  hex: string;
  panggilan: string | null;
  tipe: string | null;
  bujur: number;
  lintang: number;
  ketinggianKaki: Angka;
  arah: Angka;
  kecepatanKnot: Angka;
  posisiPada: string;
}

// Isi arsip untuk satu hari WITA. Yang tidak pernah terekam dikirim sebagai daftar kosong.
export interface RekamanHari {
  hari: string;
  slot: number[];
  gempa: Gempa[];
  peringatan: Peringatan[];
  prakiraan: Record<string, Prakiraan>;
  laut: Record<string, DeretLaut>;
  udara: Record<string, DeretUdara>;
  genangan: BahanGenangan;
  panas: TitikPanas[];
  berita: Berita[];
  penerbangan: Penerbangan[];
  jejak: Pesawat[];
}

export interface RingkasLalin {
  id: string;
  kota: string;
  ruas: number;
  ramai: number;
  padat: number;
  macet: number;
  tutup: number;
}
