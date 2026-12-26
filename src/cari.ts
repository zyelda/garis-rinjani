import { KECAMATAN } from "../bersama/bmkg";
import { ambilEl, h } from "./dom";
import type { Pilihan } from "./panel";

type Desa = [nama: string, kode: string, bujur: number, lintang: number];
interface Tempat {
  nama: string;
  rincian: string;
  kode: string;
  letak?: [number, number];
}

// Membuang spasi dan tanda baca membuat "Batulayar" dan "Batu Layar" dianggap sama.
const rapat = (teks: string) => teks.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

let desa: Promise<Desa[]> | null = null;
const ambilDesa = () =>
  (desa ??= fetch("/data/desa.json")
    .then((r) => (r.ok ? (r.json() as Promise<Desa[]>) : Promise.reject(new Error(`HTTP ${r.status}`))))
    .catch((galat) => {
      desa = null;
      throw galat;
    }));

export function cocok(kata: string, daftarDesa: Desa[]): Tempat[] {
  const cari = rapat(kata);
  if (cari.length < 2) return [];
  const semua: Tempat[] = [
    ...KECAMATAN.map((k) => ({ nama: k.nama, rincian: `Kecamatan, ${k.kabupaten}`, kode: k.kode })),
    ...daftarDesa.map(([nama, kode, lon, lat]) => ({ nama, rincian: `Desa atau kelurahan, Kecamatan ${KECAMATAN.find((k) => k.kode === kode)?.nama}`, kode, letak: [lon, lat] as [number, number] })),
  ];
  const nilai = (t: Tempat) => (rapat(t.nama) === cari ? 0 : rapat(t.nama).startsWith(cari) ? 1 : 2);
  return semua.filter((t) => rapat(t.nama).includes(cari)).sort((a, b) => nilai(a) - nilai(b)).slice(0, 12);
}

export function bukaCari(pilih: (p: Pilihan, letak?: [number, number]) => void): void {
  const kabar = h("p", { class: "meta", role: "status" }, "Ketik minimal dua huruf. Ejaan gabung atau pisah sama saja.");
  const daftar = h("div", {});
  const kolom = h("input", { id: "kata-cari", type: "search", autocomplete: "off", enterkeyhint: "search", spellcheck: "false" });
  const perbarui = async () => {
    const kata = kolom.value;
    const isi = await ambilDesa().catch(() => null);
    if (kata !== kolom.value) return;
    const hasil = cocok(kata, isi ?? []);
    daftar.replaceChildren(
      ...hasil.map((t) => h("button", { type: "button", class: "tombol-baris", click: () => pilih({ jenis: "kecamatan", kode: t.kode }, t.letak) }, h("span", {}, t.nama, h("span", { class: "meta" }, t.rincian)))),
    );
    if (rapat(kata).length < 2) kabar.textContent = "Ketik minimal dua huruf. Ejaan gabung atau pisah sama saja.";
    else if (!hasil.length) kabar.textContent = `Tidak ada tempat di Lombok yang cocok dengan "${kata.trim()}".`;
    else kabar.textContent = isi ? `${hasil.length} tempat ditemukan` : "Daftar desa gagal diambil, hanya kecamatan yang dicari.";
  };
  kolom.addEventListener("input", () => void perbarui());
  kolom.addEventListener("keydown", (e) => {
    if (e.key === "Enter") void perbarui().then(() => daftar.querySelector("button")?.click());
  });
  ambilEl("isi-lembar").replaceChildren(h("div", { class: "bagian" }, h("label", { for: "kata-cari" }, "Nama desa atau kecamatan"), kolom, kabar, daftar));
  kolom.focus();
}
