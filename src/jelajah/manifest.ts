export interface Dataset {
  id: string;
  versi: string;
  periodeData: string;
  diolahPada: string;
  bounds: [number, number, number, number];
  berkas: string;
  ukuranByte: number;
  sha256: string;
  lisensi: string;
  atribusi: string;
  keterbatasan: string;
  zoom?: [number, number];
  petak?: string[];
}
export interface WilayahCitra {
  id: string;
  nama: string;
  kotak: [number, number, number, number];
  tanggal: { tanggal: string; awan: number }[];
}
export interface Manifest {
  dataset: {
    gempa?: Dataset;
    hutan?: Dataset & { hektare: number[]; hektareKabupaten: Record<string, number[]>; tutupan2000: number };
    longsor?: Dataset & { jumlah: number[]; hektare: number };
    bangunan?: Dataset & { jumlah: number; berukur: number };
    penduduk?: Dataset & { rataRata: Record<string, number> };
    citra?: Dataset & { wilayah: WilayahCitra[] };
    karang?: Dataset & { hektare: Record<string, number> };
  };
}
export type NamaDataset = keyof Manifest["dataset"];

// Bisa diarahkan ke penyimpanan lain kalau berkasnya kelak terlalu besar untuk ikut di situs.
const DASAR = (import.meta.env.VITE_ASAL_JELAJAH as string | undefined) ?? "/jelajah";
export const alamatBerkas = (d: Dataset, nama: string) => `${DASAR}/${d.berkas}${nama}`;

export function periksaManifest(isi: unknown): Manifest {
  const dataset = (isi as Manifest | null)?.dataset;
  if (!dataset || typeof dataset !== "object") throw new Error("manifest Jelajah tidak terbaca");
  for (const [id, d] of Object.entries(dataset)) {
    if (!d?.versi || !d.berkas?.includes(d.versi) || !d.periodeData || !d.atribusi || !d.lisensi || !d.keterbatasan || d.bounds?.length !== 4) throw new Error(`manifest ${id} tidak lengkap`);
  }
  return isi as Manifest;
}

let tersimpan: Promise<Manifest> | null = null;
const ambilManifest = () =>
  (tersimpan ??= fetch(`${DASAR}/manifest.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(periksaManifest)
    .catch((galat) => {
      tersimpan = null;
      throw galat;
    }));

export async function ambilDataset<K extends NamaDataset>(id: K, signal: AbortSignal): Promise<NonNullable<Manifest["dataset"][K]>> {
  const d = (await ambilManifest()).dataset[id];
  signal.throwIfAborted();
  if (!d) throw new Error(`Data ${id} tidak ada di manifest`);
  return d;
}
export const adaDataset = async (id: NamaDataset) => Boolean((await ambilManifest()).dataset[id]);

export async function ambilJson<T>(d: Dataset, nama: string, signal: AbortSignal): Promise<T> {
  const respons = await fetch(alamatBerkas(d, nama), { signal });
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  return (await respons.json()) as T;
}
