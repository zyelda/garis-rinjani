import type { ImageSource, Map as PetaMapLibre } from "maplibre-gl";
import { alamatDomain, alamatUbin, citraSebelum, halus, nyalaLampu, sudutKotak, uraiDomain } from "./gibs";
import { keadaanCahaya } from "./keadaan-citra";
import { BATAS_ZONA, TEPI } from "./zona";

// Produk VIIRS yang awan dan sinar bulannya sudah dibersihkan NASA. NOAA-20 dipakai kalau NOAA-21 tidak menjawab.
const LAPISAN = ["VIIRS_NOAA21_GapFilled_BRDF_Corrected_DayNightBand_Radiance", "VIIRS_NOAA20_GapFilled_BRDF_Corrected_DayNightBand_Radiance"];
const Z = 8;
const SISI = 256;
const HARI_MS = 86_400_000;
const HARI_DICOBA = 6;
// Pada malam yang utuh, jalan utama yang gelap di bawah 3%. Pada malam yang datanya bolong, di atas 8%.
const GELAP = 20;
const GELAP_MAKS = 0.05;
const LEBAR = 1280;
const TINGKAT = 10;

type Jalan = number[][][];
type Titik = [number, number];
const mercator = (lon: number, lat: number): Titik => [(lon + 180) / 360, (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2];
const [KIRI, ATAS] = mercator(BATAS_ZONA[0], BATAS_ZONA[3]);
const [KANAN, BAWAH] = mercator(BATAS_ZONA[2], BATAS_ZONA[1]);
const kolom = [KIRI, KANAN].map((n) => Math.floor(n * 2 ** Z)) as Titik;
const lajur = [ATAS, BAWAH].map((n) => Math.floor(n * 2 ** Z)) as Titik;

interface Mosaik {
  data: Uint8ClampedArray;
  lebar: number;
  kanvas: HTMLCanvasElement;
}
const baca = (m: Mosaik, x: number, y: number) => m.data[(Math.floor((y * 2 ** Z - lajur[0]) * SISI) * m.lebar + Math.floor((x * 2 ** Z - kolom[0]) * SISI)) * 4] ?? 0;

async function ambilMosaik(lapisan: string, tanggal: string): Promise<Mosaik> {
  const kanvas = document.createElement("canvas");
  kanvas.width = (kolom[1] - kolom[0] + 1) * SISI;
  kanvas.height = (lajur[1] - lajur[0] + 1) * SISI;
  const c = kanvas.getContext("2d", { willReadFrequently: true })!;
  const ubin: Titik[] = [];
  for (let x = kolom[0]; x <= kolom[1]; x++) for (let y = lajur[0]; y <= lajur[1]; y++) ubin.push([x, y]);
  await Promise.all(
    ubin.map(async ([x, y]) => {
      const respons = await fetch(alamatUbin(lapisan, 8, tanggal, Z, x, y), { signal: AbortSignal.timeout(20_000) });
      if (!respons.ok) throw new Error(`Cahaya malam menjawab HTTP ${respons.status}`);
      const gambar = await createImageBitmap(await respons.blob());
      c.drawImage(gambar, (x - kolom[0]) * SISI, (y - lajur[0]) * SISI);
      gambar.close();
    }),
  );
  return { data: c.getImageData(0, 0, kanvas.width, kanvas.height).data, lebar: kanvas.width, kanvas };
}

const garisMercator = (angka: number[]): Titik[] => {
  let [x, y] = [0, 0];
  const titik: Titik[] = [];
  for (let i = 0; i < angka.length; i += 2) {
    x += angka[i]!;
    y += angka[i + 1]!;
    titik.push(mercator(115 + x / 1e4, -10 + y / 1e4));
  }
  return titik;
};

function utuh(m: Mosaik, utama: Titik[][]): boolean {
  let [gelap, jumlah] = [0, 0];
  for (const garis of utama) for (const [x, y] of garis) (jumlah++, baca(m, x, y) <= GELAP && gelap++);
  return gelap / jumlah <= GELAP_MAKS;
}

async function malamUtuh(utama: Titik[][], sampai: number): Promise<{ mosaik: Mosaik; tanggal: string }> {
  let galat: unknown = new Error("Tidak ada malam yang utuh");
  let cadangan: { mosaik: Mosaik; tanggal: string } | null = null;
  for (const lapisan of LAPISAN) {
    try {
      const respons = await fetch(alamatDomain(lapisan, 8, new Date(sampai - 20 * HARI_MS), new Date(sampai)), { signal: AbortSignal.timeout(15_000) });
      const daftar = uraiDomain(await respons.text());
      let batas = sampai;
      for (let i = 0; i < HARI_DICOBA; i++) {
        const t = citraSebelum(daftar, batas);
        if (t === null) break;
        const tanggal = new Date(t).toISOString().slice(0, 10);
        const mosaik = await ambilMosaik(lapisan, tanggal);
        if (utuh(mosaik, utama)) return { mosaik, tanggal };
        cadangan ??= { mosaik, tanggal };
        batas = t - 1;
      }
    } catch (g) {
      galat = g;
    }
  }
  if (cadangan) return cadangan;
  throw galat;
}

// Cahaya aslinya berupa kotak 500 meter. Di sini kotaknya dilembutkan, lalu jalan di dalamnya diterangi sesuai nilainya.
function lukis(m: Mosaik, jalan: Titik[][][]): HTMLCanvasElement {
  const kanvas = document.createElement("canvas");
  kanvas.width = LEBAR;
  kanvas.height = Math.round((LEBAR * (BAWAH - ATAS)) / (KANAN - KIRI));
  const c = kanvas.getContext("2d")!;
  const skala = LEBAR / (KANAN - KIRI);
  const px = ([x, y]: Titik): Titik => [(x - KIRI) * skala, (y - ATAS) * skala];

  const zona = new Path2D();
  for (const t of TEPI) zona.lineTo(...px(t));
  zona.closePath();
  c.clip(zona);

  const halo = m.kanvas.getContext("2d")!;
  const isi = halo.getImageData(0, 0, m.kanvas.width, m.kanvas.height);
  for (let i = 0; i < isi.data.length; i += 4) isi.data.set([255, 178, 92, halus(14, 255, isi.data[i]!) * 190], i);
  halo.putImageData(isi, 0, 0);
  c.imageSmoothingQuality = "high";
  const sisi = (skala / 2 ** Z) * 1;
  c.drawImage(m.kanvas, (kolom[0] / 2 ** Z - KIRI) * skala, (lajur[0] / 2 ** Z - ATAS) * skala, (kolom[1] - kolom[0] + 1) * sisi, (lajur[1] - lajur[0] + 1) * sisi);

  c.globalCompositeOperation = "lighter";
  c.lineCap = c.lineJoin = "round";
  jalan.forEach((garis, kelas) => {
    const jalur = Array.from({ length: TINGKAT }, () => new Path2D());
    for (const titik of garis) {
      for (let i = 1; i < titik.length; i++) {
        const [a, b] = [titik[i - 1]!, titik[i]!];
        const n = Math.floor((baca(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) / 256) * TINGKAT);
        if (n < 1) continue;
        jalur[n]!.moveTo(...px(a));
        jalur[n]!.lineTo(...px(b));
      }
    }
    jalur.forEach((j, n) => {
      const kuat = (n + 1) / TINGKAT;
      c.strokeStyle = `rgb(255 190 110 / ${0.16 * kuat})`;
      c.lineWidth = 7 - kelas * 1.5;
      c.stroke(j);
      c.strokeStyle = `rgb(255 226 176 / ${0.25 + 0.65 * kuat})`;
      c.lineWidth = 1.9 - kelas * 0.45;
      c.stroke(j);
    });
  });
  return kanvas;
}

let peta: PetaMapLibre;
let gambar: Promise<void> | null = null;
// Tanggal malam yang dicari untuk hari dari arsip. Kosong berarti malam terbaru.
let malam = "";
let kekuatan = 0;
let nyala = false;
let kabari: () => void = () => {};

function terapkan(): void {
  if (!peta?.getLayer("cahaya-malam")) return;
  keadaanCahaya.terlihat = nyala && kekuatan > 0.01;
  peta.setLayoutProperty("cahaya-malam", "visibility", keadaanCahaya.terlihat ? "visible" : "none");
  peta.setPaintProperty("cahaya-malam", "raster-opacity", kekuatan);
}

const JEDA_ULANG_MS = 60_000;
function cobaLagi(): void {
  if (document.hidden) return void document.addEventListener("visibilitychange", cobaLagi, { once: true });
  gambar = nyala ? siapkan() : null;
}

async function siapkan(): Promise<void> {
  const dicari = malam;
  keadaanCahaya.sibuk = true;
  keadaanCahaya.gagal = false;
  kabari();
  try {
    const mentah = (await fetch("/data/jalan.json").then((r) => r.json())) as Jalan;
    const jalan = mentah.map((kelas) => kelas.map(garisMercator));
    const { mosaik, tanggal } = await malamUtuh(jalan[0]!, dicari ? Date.parse(dicari) : Date.now());
    if (dicari !== malam) return;
    const kanvas = lukis(mosaik, jalan);
    if (!peta.getSource("cahaya-malam")) {
      peta.addSource("cahaya-malam", { type: "image", coordinates: sudutKotak(BATAS_ZONA) });
      peta.addLayer({ id: "cahaya-malam", type: "raster", source: "cahaya-malam", paint: { "raster-fade-duration": 0, "raster-opacity": 0 } }, peta.getLayer("awan") ? "awan" : "kecamatan-isi");
    }
    peta.getSource<ImageSource>("cahaya-malam")!.updateImage({ image: kanvas });
    keadaanCahaya.tanggal = tanggal;
  } catch {
    if (dicari !== malam) return;
    keadaanCahaya.gagal = true;
    setTimeout(cobaLagi, JEDA_ULANG_MS);
  } finally {
    if (dicari === malam) keadaanCahaya.sibuk = false;
    terapkan();
    kabari();
  }
}

export function nyalakanCahaya(di: PetaMapLibre, menyala: boolean, saatBerubah: () => void): void {
  peta = di;
  kabari = saatBerubah;
  nyala = menyala;
  if (nyala) gambar ??= siapkan();
  terapkan();
}

// Satelitnya lewat sekitar pukul 01.30 WITA, jadi malam itu tercatat dengan tanggal UTC yang sama.
export function pilihMalam(waktu: Date): void {
  const baru = Date.now() - waktu.getTime() > HARI_MS ? waktu.toISOString().slice(0, 10) : "";
  if (baru === malam) return;
  malam = baru;
  gambar = nyala ? siapkan() : null;
}

export function kuatkanCahaya(ketinggianMatahari: number): void {
  const nilai = nyalaLampu(ketinggianMatahari);
  if (nilai === kekuatan) return;
  kekuatan = nilai;
  terapkan();
}
