export type Tingkat = "tinggi" | "sedang" | "ringan";
export type PilihanKualitas = "otomatis" | Tingkat;

export interface AturanKualitas {
  nama: string;
  medan3d: boolean;
  rasioPikselMaks: number;
}

export const ATURAN: Record<Tingkat, AturanKualitas> = {
  tinggi: { nama: "Tinggi", medan3d: true, rasioPikselMaks: 2 },
  sedang: { nama: "Sedang", medan3d: true, rasioPikselMaks: 1.5 },
  ringan: { nama: "Ringan", medan3d: false, rasioPikselMaks: 1 },
};

export interface Perangkat {
  hematData: boolean;
  memoriGb: number | undefined;
  layarSentuh: boolean;
}

export function tingkatAwal(perangkat: Perangkat): Tingkat {
  if (perangkat.hematData) return "ringan";
  if (perangkat.memoriGb !== undefined && perangkat.memoriGb <= 2) return "ringan";
  if (perangkat.layarSentuh) return "sedang";
  return "tinggi";
}

export function setingkatDiBawah(tingkat: Tingkat): Tingkat {
  return tingkat === "tinggi" ? "sedang" : "ringan";
}

export function bacaPerangkat(): Perangkat {
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return {
    hematData: nav.connection?.saveData === true,
    memoriGb: nav.deviceMemory,
    layarSentuh: matchMedia("(pointer: coarse)").matches,
  };
}
