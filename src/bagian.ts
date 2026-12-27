import type { StatusData } from "../bersama/tipe";
import { keadaan, statusData, type Jenis } from "./data";
import { h } from "./dom";
import { ikon } from "./ikon";
import type { NamaLapisan } from "./lapisan";
import { kapanWita } from "./waktu";

export type Pilihan =
  | { jenis: "ringkasan" | "cari" | "atur" | "rinjani" | "bandara" | "video" }
  | { jenis: "kecamatan"; kode: string }
  | { jenis: "gempa" | "panas"; kunci: string }
  | { jenis: "peringatan" | "laut" | "udara" | "berita"; id: string }
  | { jenis: "pesawat"; hex: string };

export const NAMA_JENIS: Record<Jenis, string> = {
  prakiraan: "Prakiraan cuaca",
  peringatan: "Peringatan dini",
  gempa: "Gempa",
  laut: "Ombak dan angin",
  udara: "Kualitas udara",
  panas: "Titik panas",
  berita: "Berita",
  penerbangan: "Papan bandara",
};
const PENYEDIA: Record<Jenis, string> = { prakiraan: "BMKG", peringatan: "BMKG", gempa: "BMKG", laut: "Open-Meteo", udara: "Open-Meteo", panas: "NASA FIRMS", berita: "media di NTB", penerbangan: "Bandara Lombok" };

export interface AksiLembar {
  pilih: (p: Pilihan) => void;
  nyalakan: (nama: NamaLapisan) => void;
  putarAwan: () => void;
}
export const aksi: AksiLembar = { pilih: () => {}, nyalakan: () => {}, putarAwan: () => {} };

export const koma = (n: number, desimal = 1) => n.toLocaleString("id-ID", { maximumFractionDigits: desimal });
export const bagian = (judul: string, ...isi: (Node | string | null | false)[]) => h("section", { class: "bagian" }, h("h3", {}, judul), ...isi);
export const baris = (nama: string, nilai: Node | string) => h("div", { class: "baris" }, h("dt", {}, nama), h("dd", {}, nilai));
export const catatan = (...isi: (Node | string)[]) => h("p", { class: "meta catatan" }, ...isi);
export const tautan = (alamat: string, teks: string) => h("a", { href: alamat, target: "_blank", rel: "noopener", class: "tautan" }, teks);

export function tombolBaris(kunci: string, pilihan: Pilihan, ...isi: (Node | string)[]): HTMLButtonElement {
  return h("button", { type: "button", class: "tombol-baris", "data-kunci": kunci, click: () => aksi.pilih(pilihan) }, ...isi);
}
export const duaBaris = (nama: string, meta: string) => h("span", {}, nama, h("span", { class: "meta" }, meta));

export const lencana = (status: StatusData, sedang = false) =>
  sedang ? h("span", { class: "status" }, "sedang diambil") : h("span", { class: "status", "data-status": status }, ikon(status, "ikon kecil"), status);

export function barisStatus(jenis: Jenis): HTMLElement {
  const hasil = keadaan[jenis];
  const kapan = hasil?.diambilPada ? `, diambil ${kapanWita(new Date(hasil.diambilPada))}` : "";
  return baris(NAMA_JENIS[jenis], h("span", {}, lencana(statusData(jenis), keadaan.sedang.has(jenis) && !hasil), kapan));
}

export function belumAda(jenis: Jenis, teksKosong: string): HTMLElement {
  const nama = NAMA_JENIS[jenis].toLowerCase();
  if (keadaan.sedang.has(jenis) && !keadaan[jenis]) return h("p", { class: "kosong" }, `Mengambil data ${nama} dari ${PENYEDIA[jenis]}`);
  if (!keadaan[jenis]) return h("p", { class: "kosong" }, `Data ${nama} gagal diambil. Dicoba lagi otomatis, atau buka situs ${PENYEDIA[jenis]} lewat tautan di bawah.`);
  return h("p", { class: "kosong" }, teksKosong);
}

export const dicek = (jenis: Jenis) => (keadaan[jenis]?.diambilPada ? ` Dicek ${kapanWita(new Date(keadaan[jenis]!.diambilPada!))}.` : "");

export const penafian = () =>
  h("p", { class: "meta penafian" }, "Garis Rinjani bukan layanan peringatan resmi. Untuk keputusan keselamatan, ikuti BMKG dan BPBD setempat. ", h("a", { href: "/sumber" }, "Sumber data dan lisensi"));
