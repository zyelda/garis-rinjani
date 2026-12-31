// NOAA Coral Reef Watch, kotak 5 km, satu angka per hari.
const KISI = "https://upwell.pfeg.noaa.gov/erddap/griddap/dhw_5km.json";
const KOTAK = "%5B(-7.875):(-9.275)%5D%5B(115.375):(117.075)%5D";
const PEUBAH = ["CRW_SST", "CRW_SSTANOMALY", "CRW_DHW", "CRW_BAA_7D_MAX"] as const;
export const ALAMAT_SUHU_LAUT = `${KISI}?${PEUBAH.map((p) => `${p}%5B(last)%5D${KOTAK}`).join(",")}`;
export const ATRIBUSI_SUHU_LAUT = "NOAA Coral Reef Watch";
export const SISI_KOTAK = 0.05;

export type KotakLaut = [bujur: number, lintang: number, suhu: number, selisih: number | null, tekanan: number | null, tingkat: number | null];
export interface SuhuLaut {
  // Hari pengamatannya, bukan hari pengambilannya.
  hari: string;
  kotak: KotakLaut[];
}

// Nama tingkatnya menerjemahkan skala resmi NOAA. Di dataset ini skalanya berhenti di 4.
export const TINGKAT_KARANG = ["Tidak ada tekanan panas", "Perlu diawasi", "Peringatan", "Siaga 1", "Siaga 2"];

const bulat = (n: unknown, desimal: number) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 10 ** desimal) / 10 ** desimal : null);

export function uraiSuhuLaut(isi: unknown): SuhuLaut {
  const tabel = (isi as { table?: { columnNames?: string[]; rows?: unknown[][] } }).table;
  const letak = ["time", "latitude", "longitude", ...PEUBAH].map((nama) => tabel?.columnNames?.indexOf(nama) ?? -1);
  if (!tabel?.rows?.length || letak.includes(-1)) throw new Error("bentuk data suhu laut NOAA berubah");
  const [waktu, lintang, bujur, suhu, selisih, tekanan, tingkat] = letak as [number, number, number, number, number, number, number];
  const kotak = tabel.rows.flatMap((b): KotakLaut[] => {
    const derajat = bulat(b[suhu], 2);
    // Kotak tanpa suhu adalah daratan.
    if (derajat === null || derajat < 10 || derajat > 40) return [];
    return [[bulat(b[bujur], 3)!, bulat(b[lintang], 3)!, derajat, bulat(b[selisih], 2), bulat(b[tekanan], 2), bulat(b[tingkat], 0)]];
  });
  if (!kotak.length) throw new Error("data suhu laut NOAA kosong");
  return { hari: String(tabel.rows[0]![waktu]).slice(0, 10), kotak };
}
