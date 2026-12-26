import type { NamaLapisan } from "./lapisan";

export const NAMA_LAPISAN: Record<NamaLapisan, string> = {
  cuaca: "Prakiraan cuaca per kecamatan",
  gempa: "Gempa di sekitar Lombok",
  peringatan: "Wilayah peringatan dini",
};

// Pusat kabupaten dan tujuan ramai. Labelnya didahulukan, dan prakiraannya diambil langsung kalau salinan server tidak ada.
export const KECAMATAN_UTAMA = ["52.71.02", "52.02.01", "52.03.07", "52.08.01", "52.01.01", "52.03.15", "52.02.04", "52.01.07", "52.08.04"];
