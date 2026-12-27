import type { ImageSource, Map as PetaMapLibre } from "maplibre-gl";
import { alamatDomain, alamatPotongan, alphaAwan, citraSebelum, kecerahanAwan, meterMercator, sudutKotak, uraiDomain, type Kotak, type Rentang } from "./gibs";
import { JARAK_CITRA_MAKS_MS, citraLama, keadaanAwan } from "./keadaan-citra";

const LAPISAN = "Himawari_AHI_Band13_Clean_Infrared";
// Lebih luas dari pulau, supaya awan yang datang terlihat dan tepinya memudar jauh dari pantai.
const KOTAK: Kotak = [113.9, -10.6, 118.7, -6.6];
// Setara ukuran piksel aslinya, 2,4 km.
const LEBAR = 218;
const TINGGI = Math.round((LEBAR * (meterMercator(0, KOTAK[3])[1] - meterMercator(0, KOTAK[1])[1])) / (meterMercator(KOTAK[2], 0)[0] - meterMercator(KOTAK[0], 0)[0]));
const PERBESAR = 3;
const TEPI = 0.16;
const MENIT = 60_000;
const ULANG_DAFTAR_MS = 5 * MENIT;
const SIMPANAN_MAKS = 24;
const LAMA_PUTAR_MS = 3 * 60 * MENIT;

let daftar: Rentang[] = [];
let diminta = 0;
let kabari: (hanyaPutaran: boolean) => void = () => {};
let peta: PetaMapLibre;
let tujuan = Date.now();
const simpanan = new Map<number, Promise<HTMLCanvasElement | null>>();
// Daftar waktu NASA kadang memuat jam yang gambarnya belum terisi. Isinya: jam citra, dan kapan ditemukan kosong.
const kosong = new Map<number, number>();
const KOSONG_MAKS = 0.02;

function olah(gambar: ImageBitmap): HTMLCanvasElement | null {
  const kecil = document.createElement("canvas");
  [kecil.width, kecil.height] = [LEBAR, TINGGI];
  const k = kecil.getContext("2d", { willReadFrequently: true })!;
  k.drawImage(gambar, 0, 0);
  gambar.close();
  const mentah = k.getImageData(0, 0, LEBAR, TINGGI);
  const d = mentah.data;
  const nilai = new Float32Array(LEBAR * TINGGI);
  let bolong = 0;
  for (let i = 0; i < nilai.length; i++) {
    if (d[i * 4 + 3] === 0) bolong++;
    else nilai[i] = kecerahanAwan(d[i * 4]!, d[i * 4 + 1]!, d[i * 4 + 2]!);
  }
  if (bolong > nilai.length * KOSONG_MAKS) return null;
  lembutkan(nilai, 1, LEBAR);
  lembutkan(nilai, LEBAR, TINGGI);
  for (let i = 0; i < nilai.length; i++) {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = nilai[i]!;
    d[i * 4 + 3] = 255;
  }
  k.putImageData(mentah, 0, 0);

  // Dibesarkan dulu, baru diubah menjadi transparan, supaya tepi awannya tidak berkotak-kotak.
  const besar = document.createElement("canvas");
  [besar.width, besar.height] = [LEBAR * PERBESAR, TINGGI * PERBESAR];
  const b = besar.getContext("2d", { willReadFrequently: true })!;
  b.imageSmoothingQuality = "high";
  b.drawImage(kecil, 0, 0, besar.width, besar.height);
  const isi = b.getImageData(0, 0, besar.width, besar.height);
  const pudar = (n: number, panjang: number) => Math.min(1, Math.min(n, panjang - n) / (panjang * TEPI));
  for (let y = 0; y < besar.height; y++) {
    for (let x = 0; x < besar.width; x++) {
      const i = (y * besar.width + x) * 4;
      const tebal = alphaAwan(isi.data[i]!);
      isi.data[i] = isi.data[i + 1] = isi.data[i + 2] = 205 + 50 * tebal;
      isi.data[i + 3] = tebal * pudar(x, besar.width) * pudar(y, besar.height) * 255;
    }
  }
  b.putImageData(isi, 0, 0);
  return besar;
}

// Rata-rata 1-2-1 ke satu arah. Filter blur milik canvas tidak ada di Safari.
function lembutkan(nilai: Float32Array, langkah: number, panjang: number): void {
  const asli = nilai.slice();
  for (let i = 0; i < nilai.length; i++) {
    const ke = Math.floor(i / langkah) % panjang;
    if (ke > 0 && ke < panjang - 1) nilai[i] = (asli[i - langkah]! + 2 * asli[i]! + asli[i + langkah]!) / 4;
  }
}

function ambilCitra(waktu: number): Promise<HTMLCanvasElement | null> {
  const ada = simpanan.get(waktu);
  if (ada) return ada;
  const baru = fetch(alamatPotongan(LAPISAN, waktu, KOTAK, LEBAR, TINGGI), { signal: AbortSignal.timeout(20_000) })
    .then((r) => {
      if (!r.ok || !r.headers.get("content-type")?.startsWith("image/")) throw new Error(`Citra awan menjawab HTTP ${r.status}`);
      return r.blob();
    })
    .then((isi) => createImageBitmap(isi))
    .then(olah);
  simpanan.set(waktu, baru);
  baru.then((kanvas) => kanvas ?? simpanan.delete(waktu), () => simpanan.delete(waktu));
  if (simpanan.size > SIMPANAN_MAKS) simpanan.delete(simpanan.keys().next().value!);
  return baru;
}

function gambar(waktu: number | null, kanvas?: HTMLCanvasElement): void {
  keadaanAwan.tampil = waktu;
  if (kanvas) {
    if (!peta.getSource("awan")) {
      peta.addSource("awan", { type: "image", coordinates: sudutKotak(KOTAK) });
      peta.addLayer({ id: "awan", type: "raster", source: "awan", paint: { "raster-fade-duration": 0, "raster-opacity": 0.82 } }, "kecamatan-isi");
      redupkan();
    }
    peta.getSource<ImageSource>("awan")!.updateImage({ image: kanvas });
  }
  if (peta.getLayer("awan")) peta.setLayoutProperty("awan", "visibility", waktu === null ? "none" : "visible");
  kabari(keadaanAwan.putar !== null);
}

let terang = 1;
export function terangAwan(nilai: number): void {
  if (nilai === terang) return;
  terang = nilai;
  redupkan();
}
const redupkan = () => peta?.getLayer("awan") && peta.setPaintProperty("awan", "raster-brightness-max", terang);

async function ambilDaftar(dari: number, sampai: number): Promise<Rentang[]> {
  const respons = await fetch(alamatDomain(LAPISAN, 6, new Date(dari), new Date(sampai)), { signal: AbortSignal.timeout(15_000) });
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  const isi = uraiDomain(await respons.text());
  keadaanAwan.dicek = Date.now();
  return isi;
}

const HARI_MS = 24 * 60 * MENIT;
let daftarLama: { hari: number; isi: Rentang[] } | null = null;
async function daftarUntuk(waktu: number): Promise<Rentang[]> {
  if (!citraLama(waktu)) {
    await segarkanDaftar();
    return daftar;
  }
  const hari = Math.floor(waktu / HARI_MS) * HARI_MS;
  // Dimulai lebih awal dari harinya, supaya putaran 3 jam tetap lengkap di dekat pergantian hari.
  if (daftarLama?.hari !== hari) daftarLama = { hari, isi: await ambilDaftar(hari - LAMA_PUTAR_MS - JARAK_CITRA_MAKS_MS, hari + HARI_MS) };
  return daftarLama.isi;
}

async function segarkanDaftar(): Promise<void> {
  if (Date.now() - diminta < ULANG_DAFTAR_MS) return;
  diminta = Date.now();
  try {
    daftar = await ambilDaftar(Date.now() - HARI_MS, Date.now());
    keadaanAwan.gagal = false;
  } catch {
    keadaanAwan.gagal = true;
    diminta = Date.now() - ULANG_DAFTAR_MS + MENIT;
  }
}

let nyala = false;
// Naik tiap putaran baru atau lapisan dimatikan, supaya putaran lama yang masih mengunduh tidak menulis status lagi.
let putaran = 0;
let tunda = 0;
let ulang = 0;

const cobaLagi = () => {
  clearTimeout(ulang);
  ulang = window.setTimeout(() => void tampilkanUntuk(tujuan), MENIT);
};

async function citraTerisi(waktu: number): Promise<{ jam: number; kanvas: HTMLCanvasElement } | null> {
  const isi = await daftarUntuk(waktu);
  for (let jam = citraSebelum(isi, waktu); jam !== null && waktu - jam <= JARAK_CITRA_MAKS_MS; jam = citraSebelum(isi, jam - 1)) {
    if (Date.now() - (kosong.get(jam) ?? 0) < ULANG_DAFTAR_MS) continue;
    const kanvas = await ambilCitra(jam);
    if (kanvas) return { jam, kanvas };
    kosong.set(jam, Date.now());
  }
  return null;
}

async function tampilkanUntuk(waktu: number): Promise<void> {
  // Tab yang tersembunyi tidak mengambil apa pun. Jamnya dilupakan supaya diminta lagi saat tab dibuka.
  if (document.hidden) {
    tujuan = 0;
    return;
  }
  keadaanAwan.sibuk = true;
  try {
    if (citraLama(waktu)) keadaanAwan.gagal = false;
    else {
      const terbaru = await citraTerisi(Date.now());
      keadaanAwan.gagal = terbaru === null;
      if (terbaru) keadaanAwan.terbaru = terbaru.jam;
    }
    const citra = await citraTerisi(waktu);
    if (!nyala || waktu !== tujuan || keadaanAwan.putar) return;
    if (citra?.jam !== keadaanAwan.tampil) gambar(citra?.jam ?? null, citra?.kanvas);
  } catch {
    keadaanAwan.gagal = true;
  } finally {
    keadaanAwan.sibuk = false;
    if (nyala && keadaanAwan.gagal) cobaLagi();
    kabari(false);
  }
}

// Dipanggil tiap jam peta berubah. Geseran cepat hanya mengambil citra untuk jam terakhirnya.
export function perbaruiAwan(waktu: Date): void {
  const t = Math.floor(waktu.getTime() / MENIT) * MENIT;
  if (!nyala || t === tujuan) return;
  tujuan = t;
  clearTimeout(tunda);
  tunda = window.setTimeout(() => void tampilkanUntuk(t), 160);
}

export function nyalakanAwan(di: PetaMapLibre, menyala: boolean, waktu: Date, saatBerubah: (hanyaPutaran: boolean) => void): void {
  peta = di;
  kabari = saatBerubah;
  if (nyala === menyala) return;
  nyala = menyala;
  if (!nyala) {
    putaran++;
    keadaanAwan.putar = null;
    clearTimeout(ulang);
    return gambar(null);
  }
  tujuan = 0;
  perbaruiAwan(waktu);
}

const JEDA_CITRA_MS = 20 * MENIT;
const LAMA_BINGKAI_MS = 380;

export async function putarAwan(): Promise<void> {
  const akhir = keadaanAwan.tampil ?? keadaanAwan.terbaru;
  if (keadaanAwan.putar || akhir === null) return;
  const ini = ++putaran;
  const isi = await daftarUntuk(akhir).catch(() => []);
  const waktu = [...new Set(Array.from({ length: LAMA_PUTAR_MS / JEDA_CITRA_MS + 1 }, (_, i) => citraSebelum(isi, akhir - LAMA_PUTAR_MS + i * JEDA_CITRA_MS)))].filter((t) => t !== null);
  let siap = 0;
  const lapor = (teks: string) => {
    if (ini !== putaran) return;
    keadaanAwan.putar = teks;
    kabari(true);
  };
  lapor(`Menyiapkan ${waktu.length} citra`);
  const antre = [...waktu];
  const pekerja = async () => {
    for (let t = antre.shift(); t !== undefined && ini === putaran; t = antre.shift()) {
      await ambilCitra(t).catch(() => {});
      lapor(`Menyiapkan citra, ${++siap} dari ${waktu.length}`);
    }
  };
  await Promise.all([pekerja(), pekerja(), pekerja()]);
  for (const t of waktu) {
    const kanvas = await simpanan.get(t)?.catch(() => undefined);
    if (ini !== putaran) return;
    if (!kanvas) continue;
    keadaanAwan.putar = "Memutar";
    gambar(t, kanvas);
    await new Promise((lanjut) => setTimeout(lanjut, LAMA_BINGKAI_MS));
  }
  if (ini !== putaran) return;
  keadaanAwan.putar = null;
  kabari(false);
  void tampilkanUntuk(tujuan);
}
