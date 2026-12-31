import type { NamaLapisan } from "./lapisan";
import type { NamaMode } from "./mode";

export const NAMA_LAPISAN: Record<NamaLapisan, string> = {
  cuaca: "Prakiraan cuaca per kecamatan",
  awan: "Awan dari satelit",
  hujan: "Hujan dari satelit (telat sekitar enam jam)",
  laut: "Ombak dan angin laut",
  udara: "Kualitas udara",
  gempa: "Gempa di sekitar Lombok",
  peringatan: "Wilayah peringatan dini",
  laporan: "Laporan bencana dari warga",
  panas: "Titik panas",
  genangan: "Potensi genangan (indikatif)",
  rinjani: "Status Gunung Rinjani",
  cahaya: "Cahaya malam",
  lalin: "Lalu lintas",
  cctv: "Kamera lalu lintas Mataram",
  berita: "Berita per lokasi",
  pesawat: "Pesawat dan Bandara Lombok",
};

export const NAMA_MODE: Record<NamaMode, string> = { harian: "Harian", bencana: "Bencana", wisata: "Wisata", malam: "Malam" };

// Pusat kabupaten dan tujuan ramai. Labelnya didahulukan, dan prakiraannya diambil langsung kalau salinan server tidak ada.
export const KECAMATAN_UTAMA = ["52.71.02", "52.02.01", "52.03.07", "52.08.01", "52.01.01", "52.03.15", "52.02.04", "52.01.07", "52.08.04"];
