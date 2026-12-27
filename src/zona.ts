import { diDalam } from "../bersama/geo";
import type { Titik } from "../bersama/tipe";
import isiZona from "./data/zona.json";

export type JenisUbin = "citra" | "medan";
export const ZONA = isiZona as Titik[];
const [bujur, lintang] = [ZONA.map((t) => t[0]), ZONA.map((t) => t[1])];
export const BATAS_ZONA: [number, number, number, number] = [Math.min(...bujur), Math.min(...lintang), Math.max(...bujur), Math.max(...lintang)];

// Peringatan BMKG mencakup seluruh NTB, sedangkan yang digambar hanya bidang di Lombok.
export const bidangLombok = (bidang: Titik[][]) => bidang.filter((b) => b.some((t) => t[0] >= BATAS_ZONA[0] && t[0] <= BATAS_ZONA[2] && diDalam(t, ZONA)));

// Zoom citra yang disimpan di situs sendiri oleh scripts/siapkan-citra.mjs. Di luar rentang ini ubinnya dari EOX.
export const UBIN_SENDIRI = { min: 7, maks: 12 };

// Lebar peralihan dari citra ke warna laut polos, dalam satuan Mercator (dunia = 1). Setara 2,2 km di Lombok.
export const PERALIHAN: Record<JenisUbin, number> = { citra: 5.5e-5, medan: 0 };

const mercator = ([lon, lat]: Titik): Titik => {
  const r = (lat * Math.PI) / 180;
  return [(lon + 180) / 360, (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2];
};
export const TEPI = ZONA.map(mercator);

function menyentuh([ax, ay]: Titik, [bx, by]: Titik, kiri: number, atas: number, kanan: number, bawah: number): boolean {
  let [mulai, akhir] = [0, 1];
  for (const [arah, jarak] of [
    [ax - bx, ax - kiri],
    [bx - ax, kanan - ax],
    [ay - by, ay - atas],
    [by - ay, bawah - ay],
  ] as const) {
    if (arah === 0) {
      if (jarak < 0) return false;
      continue;
    }
    const t = jarak / arah;
    if (arah < 0) mulai = Math.max(mulai, t);
    else akhir = Math.min(akhir, t);
    if (mulai > akhir) return false;
  }
  return true;
}

// Kolom dan baris ubin yang menutupi sebuah kotak, urutannya kiri, atas, kanan, bawah.
export function kolomUbin([barat, selatan, timur, utara]: [number, number, number, number], z: number): [number, number, number, number] {
  const [kiri, atas] = mercator([barat, utara]);
  const [kanan, bawah] = mercator([timur, selatan]);
  return [kiri, atas, kanan, bawah].map((n) => Math.floor(n * 2 ** z)) as [number, number, number, number];
}

export function letakUbin(jenis: JenisUbin, z: number, x: number, y: number): "dalam" | "tepi" | "luar" {
  const n = 2 ** z;
  const kena = (longgar: number) => TEPI.some((a, i) => menyentuh(a, TEPI[(i + 1) % TEPI.length]!, x / n - longgar, y / n - longgar, (x + 1) / n + longgar, (y + 1) / n + longgar));
  const tengahDiDalam = diDalam([(x + 0.5) / n, (y + 0.5) / n], TEPI);
  if (tengahDiDalam) return kena(PERALIHAN[jenis]) ? "tepi" : "dalam";
  return kena(0) ? "tepi" : "luar";
}
