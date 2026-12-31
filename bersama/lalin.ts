import type { RingkasLalin } from "./tipe";

export const ATRIBUSI_LALIN = "TomTom Traffic";
export const LAPISAN_UBIN = "Traffic flow";
export const ZOOM_LALIN = { min: 7, maks: 12 };
// Kecepatan sekarang dibanding kecepatan saat jalan lengang. Nama tingkatnya dibuat Garis Rinjani.
export const BATAS_LALIN = { macet: 0.35, padat: 0.55, ramai: 0.8 };
const KOTAK = { barat: 115.8, timur: 116.8, utara: -8.1, selatan: -9.05 };

type LetakUbin = [z: number, x: number, y: number];

export function ubinDi(lon: number, lat: number, z: number): LetakUbin {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [z, Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)];
}

// Citra satelit TomTom, dipakai hanya saat peta didekatkan. Dari jauh citra EOX sudah cukup.
export const ZOOM_CITRA = { min: 14, maks: 18 };

// Jatah TomTom dipakai bersama semua pengunjung, jadi ubin di luar Lombok ditolak.
export function ubinLombok([z, x, y]: LetakUbin, rentang = ZOOM_LALIN): boolean {
  if (z < rentang.min || z > rentang.maks) return false;
  const [, x0, y0] = ubinDi(KOTAK.barat, KOTAK.utara, z);
  const [, x1, y1] = ubinDi(KOTAK.timur, KOTAK.selatan, z);
  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

export const KOTA_LALIN = [
  { id: "mataram", kota: "Mataram", lon: 116.1165, lat: -8.5833 },
  { id: "praya", kota: "Praya", lon: 116.27, lat: -8.705 },
  { id: "selong", kota: "Selong", lon: 116.53, lat: -8.65 },
];

type Nilai = number | Uint8Array;

function* kolom(b: Uint8Array): Generator<[nomor: number, nilai: Nilai]> {
  let i = 0;
  const varint = () => {
    let hasil = 0;
    let kali = 1;
    for (;;) {
      const byte = b[i++];
      if (byte === undefined) throw new Error("ubin lalu lintas terpotong");
      hasil += (byte & 127) * kali;
      if (byte < 128) return hasil;
      kali *= 128;
    }
  };
  const potong = (panjang: number) => b.subarray(i, (i += panjang));
  while (i < b.length) {
    const kepala = varint();
    const jenis = kepala % 8;
    if (jenis === 0) yield [kepala >> 3, varint()];
    else if (jenis === 1) yield [kepala >> 3, potong(8)];
    else if (jenis === 2) yield [kepala >> 3, potong(varint())];
    else if (jenis === 5) yield [kepala >> 3, potong(4)];
    else throw new Error("isi ubin lalu lintas tidak dikenal");
  }
}

const huruf = new TextDecoder();

function nilaiSifat(b: Uint8Array): string | number | boolean {
  const lihat = (isi: Uint8Array) => new DataView(isi.buffer, isi.byteOffset, isi.byteLength);
  for (const [nomor, isi] of kolom(b)) {
    if (nomor === 1) return huruf.decode(isi as Uint8Array);
    if (nomor === 2) return lihat(isi as Uint8Array).getFloat32(0, true);
    if (nomor === 3) return lihat(isi as Uint8Array).getFloat64(0, true);
    if (nomor === 7) return isi === 1;
    return isi as number;
  }
  return "";
}

// Hanya sifat tiap ruas yang dibaca. Bentuk jalannya digambar MapLibre di browser.
export function sifatRuas(ubin: Uint8Array): Record<string, string | number | boolean>[] {
  const hasil: Record<string, string | number | boolean>[] = [];
  for (const [nomor, lapisan] of kolom(ubin)) {
    if (nomor !== 3) continue;
    const isi = [...kolom(lapisan as Uint8Array)];
    const ambil = (n: number) => isi.filter(([k]) => k === n).map(([, v]) => v as Uint8Array);
    if (huruf.decode(ambil(1)[0]) !== LAPISAN_UBIN) continue;
    const kunci = ambil(3).map((k) => huruf.decode(k));
    const nilai = ambil(4).map(nilaiSifat);
    for (const ruas of ambil(2)) {
      const tanda = [...kolom(ruas)].find(([k]) => k === 2)?.[1];
      const urutan = tanda instanceof Uint8Array ? bacaDeret(tanda) : [];
      hasil.push(Object.fromEntries(Array.from({ length: urutan.length / 2 }, (_, i) => [kunci[urutan[i * 2]!]!, nilai[urutan[i * 2 + 1]!]!])));
    }
  }
  return hasil;
}

function bacaDeret(b: Uint8Array): number[] {
  const deret: number[] = [];
  let hasil = 0;
  let kali = 1;
  for (const byte of b) {
    hasil += (byte & 127) * kali;
    kali *= 128;
    if (byte < 128) {
      deret.push(hasil);
      hasil = 0;
      kali = 1;
    }
  }
  return deret;
}

export function ringkasUbin(id: string, kota: string, ubin: Uint8Array): RingkasLalin {
  const semua = sifatRuas(ubin);
  const buka = semua.filter((r) => r.road_closure !== true && typeof r.traffic_level === "number").map((r) => r.traffic_level as number);
  const antara = (dari: number, sampai: number) => buka.filter((n) => n >= dari && n < sampai).length;
  const { macet, padat, ramai } = BATAS_LALIN;
  return { id, kota, ruas: buka.length, macet: antara(-1, macet), padat: antara(macet, padat), ramai: antara(padat, ramai), tutup: semua.length - buka.length };
}
