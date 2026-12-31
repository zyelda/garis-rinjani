const HARI_MS = 86_400_000;
const DASAR = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const SATUAN: Record<string, number> = { M: 60_000, H: 3_600_000, D: HARI_MS };

export type Rentang = [mulai: number, akhir: number, langkah: number];
export type Kotak = [barat: number, selatan: number, timur: number, utara: number];

export const alamatDomain = (lapisan: string, tingkat: number, dari: Date, sampai: Date) => {
  const tanggal = (d: Date) => d.toISOString().slice(0, 10);
  return `${DASAR}/1.0.0/${lapisan}/default/GoogleMapsCompatible_Level${tingkat}/all/${tanggal(dari)}--${tanggal(sampai)}T23:59:59Z.xml`;
};
export const alamatUbin = (lapisan: string, tingkat: number, tanggal: string, z: number, x: number, y: number) =>
  `${DASAR}/${lapisan}/default/${tanggal}/GoogleMapsCompatible_Level${tingkat}/${z}/${y}/${x}.png`;

// Contoh isi: 2026-12-25/2026-12-25T02:30:00Z/PT10M,2026-12-25T02:50:00Z/2026-12-25T14:30:00Z/PT10M
export function uraiDomain(xml: string): Rentang[] {
  const isi = xml.match(/<Domain>([^<]*)<\/Domain>/)?.[1];
  if (isi === undefined) throw new Error("bentuk daftar waktu GIBS berubah");
  return isi
    .split(",")
    .filter(Boolean)
    .map((bagian): Rentang => {
      const [mulai, akhir, jeda] = bagian.split("/");
      const [, jumlah, satuan] = jeda?.match(/^PT?(\d+)([MHD])$/) ?? [];
      return [Date.parse(mulai!), Date.parse(akhir ?? mulai!), jumlah ? Number(jumlah) * SATUAN[satuan!]! : HARI_MS];
    });
}

export function citraSebelum(daftar: Rentang[], waktu: number): number | null {
  let hasil: number | null = null;
  for (const [mulai, akhir, langkah] of daftar) {
    if (mulai > waktu) continue;
    const t = mulai + Math.floor((Math.min(waktu, akhir) - mulai) / langkah) * langkah;
    if (hasil === null || t > hasil) hasil = t;
  }
  return hasil;
}

const LINGKAR_M = 20_037_508.342789;
export const meterMercator = (lon: number, lat: number): [number, number] => [(lon / 180) * LINGKAR_M, (Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * LINGKAR_M];

export const alamatPotongan = (lapisan: string, waktu: number, [barat, selatan, timur, utara]: Kotak, lebar: number, tinggi: number) => {
  const kotak = [...meterMercator(barat, selatan), ...meterMercator(timur, utara)].map(Math.round);
  const jam = new Date(waktu).toISOString().replace(".000", "");
  return `https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${lapisan}&STYLES=&CRS=EPSG:3857&BBOX=${kotak}&WIDTH=${lebar}&HEIGHT=${tinggi}&FORMAT=image/png&TRANSPARENT=true&TIME=${jam}`;
};

export const sudutKotak = ([barat, selatan, timur, utara]: Kotak): [[number, number], [number, number], [number, number], [number, number]] => [
  [barat, utara],
  [timur, utara],
  [timur, selatan],
  [barat, selatan],
];

const halus = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Himawari Band 13: abu 100 sampai 137 adalah laut, darat, dan puncak Rinjani saat cerah, dan abu berhenti di 197.
// Yang lebih dingin diberi warna berurutan: sian, biru, hijau, kuning, merah, hitam. Di sini semuanya dijadikan satu skala.
export function kecerahanAwan(r: number, g: number, b: number): number {
  if (Math.max(r, g, b) - Math.min(r, g, b) < 8) return r >= 90 ? r : 255;
  if (b >= 114) return 198 + 15 * (1 - g / 255);
  if (r === 0) return 213 + 15 * (g / 255);
  if (g >= 250) return 228 + 9 * (r / 255);
  if (r >= 250) return 237 + 9 * (1 - g / 255);
  return 246 + 9 * (1 - r / 255);
}
export const alphaAwan = (kecerahan: number) => halus(138, 236, kecerahan);

// Di bawah ketinggian ini citra cahaya tampak terlalu gelap dan berbintik, jadi yang dipakai inframerah.
export const MATAHARI_AWAN_SIANG = 20;
// Himawari Band 3 meredup mengikuti ketinggian matahari. Diukur 30 Desember 2026: awan paling putih 117 pada pukul 08.00, 233 pada 12.00, dan 141 pada 16.00 WITA.
// Setelah dibagi sinus ketinggiannya, laut dan darat cerah berada di bawah 45.
export const alphaAwanSiang = (abu: number, ketinggianMatahari: number) => halus(42, 185, abu / Math.sin((ketinggianMatahari * Math.PI) / 180));

// Lampu tampak penuh setelah senja sipil dan hilang saat matahari terbit.
export const nyalaLampu = (ketinggianMatahari: number) => 1 - halus(-8, 0, ketinggianMatahari);
export { halus };
