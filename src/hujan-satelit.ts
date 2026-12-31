import type { Feature } from "geojson";
import type { ExpressionSpecification, GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import { aksi, baris, catatan, tautan } from "./bagian";
import warnaResmi from "./data/warna-hujan.json";
import { h } from "./dom";
import type { KeadaanGerak } from "./gerak";
import { alamatDomain, alamatUbin, citraSebelum, uraiDomain, type Rentang } from "./gibs";
import { keadaanHujan } from "./keadaan-citra";
import { KOSONG } from "./lapisan";
import { setelan } from "./setelan";
import { kapanWita } from "./waktu";

const LAPISAN = "IMERG_Precipitation_Rate_30min";
// Satu ubin zoom 6 ini sudah memuat seluruh Lombok beserta laut di sekitarnya.
const UBIN = { z: 6, x: 52, y: 33 };
const KOTAK = { barat: 115.4, selatan: -9.3, timur: 117.1, utara: -7.9 };
const SISI = 0.1;
const MENIT = 60_000;
const JARAK_MAKS_MS = 45 * MENIT;
const ULANG_DAFTAR_MS = 15 * MENIT;
const SIMPANAN_MAKS = 48;

export type KotakHujan = [barat: number, selatan: number, mmPerJam: number];
// Warna resmi NASA naik teratur: warna ke-i mulai dari 0,1 x 10^(i/40) mm per jam.
const NILAI = new Map((warnaResmi as number[]).map((warna, i) => [warna, 0.1 * 10 ** (i / 40)]));
export const mmDariWarna = (r: number, g: number, b: number): number | null => NILAI.get((r << 16) | (g << 8) | b) ?? null;

// Batas mengikuti kelas hujan per jam BMKG, ditambah satu kelas di bawah 1 mm.
export const KELAS_HUJAN = [
  { mulai: 0.1, warna: "#1b6470", nama: "Kurang dari 1 mm/jam" },
  { mulai: 1, warna: "#2f8793", nama: "1 sampai 5, ringan" },
  { mulai: 5, warna: "#54a9b1", nama: "5 sampai 10, sedang" },
  { mulai: 10, warna: "#8fd0d4", nama: "10 sampai 20, lebat" },
  { mulai: 20, warna: "#dff5f3", nama: "20 ke atas, sangat lebat" },
];

// Letak piksel ubin untuk tengah sebuah kotak kisi.
export function pikselUbin(bujur: number, lintang: number, sisi = 256): [number, number] {
  const n = 2 ** UBIN.z;
  const y = (1 - Math.asinh(Math.tan((lintang * Math.PI) / 180)) / Math.PI) / 2;
  return [Math.floor((((bujur + 180) / 360) * n - UBIN.x) * sisi), Math.floor((y * n - UBIN.y) * sisi)];
}

export function bacaKisi(d: Uint8ClampedArray, sisi: number): KotakHujan[] {
  const hasil: KotakHujan[] = [];
  const kolom = Math.round((KOTAK.timur - KOTAK.barat) / SISI);
  const lajur = Math.round((KOTAK.utara - KOTAK.selatan) / SISI);
  for (let j = 0; j < lajur; j++) {
    for (let i = 0; i < kolom; i++) {
      const [barat, selatan] = [KOTAK.barat + i * SISI, KOTAK.selatan + j * SISI];
      const [x, y] = pikselUbin(barat + SISI / 2, selatan + SISI / 2, sisi);
      const k = (y * sisi + x) * 4;
      if (d[k + 3] !== 255) continue;
      const mm = mmDariWarna(d[k]!, d[k + 1]!, d[k + 2]!);
      if (mm === null) throw new Error("warna hujan NASA tidak dikenal");
      hasil.push([+barat.toFixed(1), +selatan.toFixed(1), mm]);
    }
  }
  return hasil;
}

let peta: PetaMapLibre | null = null;
let kabari = () => {};
let nyala = false;
let tujuan = 0;
let daftar: { hari: number; diambil: number; isi: Rentang[] } | null = null;
const simpanan = new Map<number, KotakHujan[]>();

export function mulaiHujanSatelit(saatBerubah: () => void): void {
  kabari = saatBerubah;
}

const HARI_MS = 24 * 60 * MENIT;
async function ambilDaftar(waktu: number): Promise<Rentang[]> {
  const hari = Math.floor(waktu / HARI_MS);
  if (daftar?.hari === hari && Date.now() - daftar.diambil < ULANG_DAFTAR_MS) return daftar.isi;
  // Data terbaru telat sekitar enam jam, jadi hari sebelumnya ikut ditanyakan.
  const respons = await fetch(alamatDomain(LAPISAN, UBIN.z, new Date(waktu - HARI_MS), new Date(waktu)), { signal: AbortSignal.timeout(15_000) });
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  daftar = { hari, diambil: Date.now(), isi: uraiDomain(await respons.text()) };
  return daftar.isi;
}

async function ambilKisi(jam: number): Promise<KotakHujan[]> {
  const ada = simpanan.get(jam);
  if (ada) return ada;
  // Jam yang tidak ada dijawab 404, jadi ubin kosong selalu berarti tidak ada hujan yang terbaca.
  const respons = await fetch(alamatUbin(LAPISAN, UBIN.z, new Date(jam).toISOString().replace(".000", ""), UBIN.z, UBIN.x, UBIN.y), { signal: AbortSignal.timeout(20_000) });
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  const gambar = await createImageBitmap(await respons.blob(), { colorSpaceConversion: "none" });
  const kanvas = document.createElement("canvas");
  [kanvas.width, kanvas.height] = [gambar.width, gambar.height];
  const c = kanvas.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(gambar, 0, 0);
  gambar.close();
  const kisi = bacaKisi(c.getImageData(0, 0, kanvas.width, kanvas.height).data, kanvas.width);
  simpanan.set(jam, kisi);
  if (simpanan.size > SIMPANAN_MAKS) simpanan.delete(simpanan.keys().next().value!);
  return kisi;
}

const kotak = ([x, y, mm]: KotakHujan): Feature => ({
  type: "Feature",
  properties: { mm },
  geometry: { type: "Polygon", coordinates: [[[x, y], [x + SISI, y], [x + SISI, y + SISI], [x, y + SISI], [x, y]]] },
});

function lukis(jam: number | null, kisi: KotakHujan[] = []): void {
  keadaanHujan.tampil = jam;
  keadaanHujan.kotak = kisi.length;
  keadaanHujan.tertinggi = kisi.reduce((m, k) => Math.max(m, k[2]), 0);
  if (!peta) return;
  if (!peta.getSource("hujan-satelit")) {
    if (jam === null) return;
    peta.addSource("hujan-satelit", { type: "geojson", data: KOSONG, maxzoom: 9 });
    const warna = ["step", ["get", "mm"], KELAS_HUJAN[0]!.warna, ...KELAS_HUJAN.slice(1).flatMap((k) => [k.mulai, k.warna])] as unknown as ExpressionSpecification;
    // Kotaknya dibiarkan bertepi tegas, supaya terlihat bahwa satu angka mewakili sekitar 10 km.
    peta.addLayer({ id: "hujan-satelit", type: "fill", source: "hujan-satelit", paint: { "fill-color": warna, "fill-opacity": 0.5, "fill-outline-color": "#14231f" } }, "kecamatan-isi");
  }
  peta.getSource<GeoJSONSource>("hujan-satelit")!.setData({ type: "FeatureCollection", features: kisi.map(kotak) });
  peta.setLayoutProperty("hujan-satelit", "visibility", jam === null ? "none" : "visible");
}

async function tampilkanUntuk(waktu: number): Promise<void> {
  if (document.hidden) return void (tujuan = 0);
  keadaanHujan.sibuk = true;
  try {
    const isi = await ambilDaftar(waktu);
    keadaanHujan.terbaru = citraSebelum(isi, Date.now()) ?? keadaanHujan.terbaru;
    const jam = citraSebelum(isi, waktu);
    const pas = jam !== null && waktu - jam <= JARAK_MAKS_MS ? jam : null;
    const kisi = pas === null ? [] : await ambilKisi(pas);
    if (!nyala || waktu !== tujuan) return;
    keadaanHujan.gagal = false;
    lukis(pas, kisi);
  } catch {
    if (!nyala || waktu !== tujuan) return;
    keadaanHujan.gagal = true;
    lukis(null);
    setTimeout(() => {
      if (nyala && waktu === tujuan) void tampilkanUntuk(waktu);
    }, MENIT);
  } finally {
    if (waktu === tujuan || !nyala) keadaanHujan.sibuk = false;
    kabari();
  }
}

let tunda = 0;
export function gambarHujanSatelit(aktif: PetaMapLibre, { nyala: menyala, waktu }: KeadaanGerak): void {
  peta = aktif;
  if (!menyala.hujan) {
    if (nyala) lukis(null);
    nyala = false;
    tujuan = 0;
    return;
  }
  const t = Math.floor(waktu.getTime() / (10 * MENIT)) * 10 * MENIT;
  if (nyala && t === tujuan) return;
  nyala = true;
  tujuan = t;
  clearTimeout(tunda);
  tunda = window.setTimeout(() => void tampilkanUntuk(t), 160);
}

function teksHujan(waktu: Date): string {
  const { tampil, terbaru, sibuk, gagal, kotak: jumlah, tertinggi } = keadaanHujan;
  if (tampil !== null) return `${kapanWita(new Date(tampil))}. ${jumlah ? `Terderas sekitar ${tertinggi.toLocaleString("id-ID", { maximumFractionDigits: 1 })} mm/jam di Lombok dan laut sekitarnya` : "Tidak ada hujan yang terbaca satelit"}`;
  if (gagal) return "Gagal diambil dari NASA. Dicoba lagi otomatis";
  if (sibuk || terbaru === null) return "Mengambil data hujan dari NASA";
  return waktu.getTime() > terbaru ? `Belum ada data untuk jam ini. Data terbaru ${kapanWita(new Date(terbaru))}` : "Tidak ada data untuk jam ini";
}

export function isiHujanSatelit(waktu: Date): Node[] {
  const penjelasan = catatan("Perkiraan satelit GPM. Satu kotak mewakili sekitar 10 km, dan datanya telat sekitar enam jam. Bukan peringatan dini.");
  if (!setelan.lapisan.hujan) return [penjelasan, h("button", { type: "button", class: "tombol", "data-kunci": "nyala-hujan", click: () => aksi.nyalakan("hujan") }, "Tampilkan hujan satelit di peta")];
  const { tampil, terbaru } = keadaanHujan;
  const loncat = tampil === null && terbaru !== null && waktu.getTime() > terbaru ? h("button", { type: "button", class: "tombol", "data-kunci": "hujan-terbaru", click: () => aksi.keWaktu(new Date(terbaru)) }, `Pindah ke ${kapanWita(new Date(terbaru))}`) : null;
  return [
    h("dl", {}, baris("Di peta", h("span", { role: "status" }, teksHujan(waktu)))),
    ...(loncat ? [loncat] : []),
    h("ul", { class: "legenda" }, ...KELAS_HUJAN.map((k) => h("li", {}, h("span", { class: "contoh-warna", style: `background:${k.warna}`, "aria-hidden": "true" }), k.nama))),
    penjelasan,
    tautan("https://gpm.nasa.gov/data/imerg", "Tentang data hujan NASA GPM"),
  ];
}
