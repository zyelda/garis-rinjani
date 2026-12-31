import { bagian, baris, catatan } from "../bagian";
import { h } from "../dom";
import { ikon } from "../ikon";
import type { Dataset } from "./manifest";
import type { Papan } from "./tipe";

// Satu warna Segara dari gelap ke terang, karena alasnya citra satelit yang gelap.
export const SEGARA = ["#17505a", "#1f7482", "#469fa8", "#8bcdd1", "#dcf4f2"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const tanggalPanjang = (iso: string) => {
  const [tahun, bulan, hari] = iso.split("-").map(Number) as [number, number, number];
  return `${hari} ${BULAN[bulan - 1]} ${tahun}`;
};
export const ribuan = (n: number) => Math.round(n).toLocaleString("id-ID");

export interface Penggeser {
  el: HTMLElement;
  atur: (ke: number) => void;
}
interface IsiPenggeser {
  papan: Papan;
  label: string;
  jumlah: number;
  awal: number;
  teks: (ke: number) => string;
  batang: number[];
  artiBatang: string;
  sumbu: [ke: number, teks: string][];
  tanda?: { ke: number; teks: string };
  langkahMs: number;
  ganti: (ke: number) => void;
}

let urut = 0;
// Garis lurus bertanda, sengaja berbeda dari Garis Rinjani yang khusus untuk 24 jam.
export function penggeserTahun({ papan, label, jumlah, awal, teks, batang, artiBatang, sumbu, tanda, langkahMs, ganti }: IsiPenggeser): Penggeser {
  const id = `tahun-${++urut}`;
  const letak = (ke: number) => `--ke: ${jumlah > 1 ? ke / (jumlah - 1) : 0}`;
  const tertinggi = Math.max(...batang, 1e-9);
  const batas = batang.map((n, ke) => h("span", { class: "batang", style: `${letak(ke)}; --tinggi: ${n / tertinggi}` }));
  const hasil = h("output", { class: "bacaan", for: id });
  const masukan = h("input", { id, type: "range", min: 0, max: jumlah - 1, step: 1 });
  const gambar = h(
    "div",
    { class: "garis-tahun", style: `--jumlah: ${jumlah}` },
    h("div", { class: "isi-tahun", "aria-hidden": "true" }, ...batas, tanda ? h("span", { class: "tanda-tahun", style: letak(tanda.ke) }) : null, h("span", { class: "jarum" }), ...sumbu.map(([ke, isi]) => h("span", { class: "sumbu", style: letak(ke) }, isi))),
    masukan,
  );
  const gambarPutar = h("span", { class: "isi-tombol" });
  const tombol = h("button", { type: "button", class: "tombol", click: () => (jalan ? henti() : putar()) }, gambarPutar);

  let kini = -1;
  let jalan = 0;
  const atur = (ke: number) => {
    const baru = Math.min(jumlah - 1, Math.max(0, Math.round(ke)));
    if (baru === kini) return;
    batas[kini]?.classList.remove("pilih");
    kini = baru;
    batas[kini]?.classList.add("pilih");
    masukan.value = String(kini);
    masukan.setAttribute("aria-valuetext", teks(kini));
    gambar.style.setProperty("--ke", String(jumlah > 1 ? kini / (jumlah - 1) : 0));
    hasil.textContent = teks(kini);
    ganti(kini);
  };
  const tulisTombol = () => gambarPutar.replaceChildren(ikon(jalan ? "jeda" : "putar", "ikon kecil"), jalan ? "Jeda" : "Putar");
  const henti = () => {
    clearInterval(jalan);
    jalan = 0;
    tulisTombol();
  };
  const putar = () => {
    if (kini >= jumlah - 1) atur(0);
    jalan = window.setInterval(() => {
      if (document.hidden) return;
      atur(kini + 1);
      if (kini >= jumlah - 1) henti();
    }, langkahMs);
    tulisTombol();
  };
  masukan.addEventListener("input", () => {
    if (jalan) henti();
    atur(Number(masukan.value));
  });
  papan.saatLepas(henti);
  tulisTombol();
  atur(awal);
  return {
    el: h("section", { class: "bagian" }, h("div", { class: "kepala-tahun" }, h("div", {}, h("label", { for: id, class: "meta" }, label), hasil), tombol), gambar, catatan(artiBatang, tanda ? ` ${tanda.teks}` : "")),
    atur,
  };
}

export const legenda = (judul: string, warna: string[], [kiri, kanan]: [string, string]) =>
  h("div", { class: "legenda-baris" }, h("p", { class: "meta" }, judul), h("div", { class: "jalur-warna" }, h("span", {}, kiri), h("span", { class: "warna", "aria-hidden": "true" }, ...warna.map((w) => h("span", { style: `background:${w}` }))), h("span", {}, kanan)));

export const legendaDaftar = (isi: { warna: string; nama: string; kosong?: boolean }[]) =>
  h("ul", { class: "legenda" }, ...isi.map((b) => h("li", {}, h("span", { class: b.kosong ? "contoh-warna hampa" : "contoh-warna", style: b.kosong ? `border-color:${b.warna}` : `background:${b.warna}`, "aria-hidden": "true" }), b.nama)));

export const asalData = (d: Dataset, ...tambahan: Node[]) =>
  bagian("Asal data", h("dl", {}, baris("Sumber", d.atribusi), baris("Lisensi", d.lisensi), baris("Periode", d.periodeData), baris("Diolah", `${tanggalPanjang(d.diolahPada.slice(0, 10))}, versi ${d.versi}`)), catatan(d.keterbatasan), ...tambahan);

// Muncul hanya kalau ada petak yang gagal, dan hilang lagi setelah dicoba ulang.
export function kabarPetak(ulang: () => void): { el: HTMLElement; gagal: (jumlah: number) => void } {
  const el = h("div", { class: "tumpuk", role: "status" });
  return {
    el,
    gagal: () => {
      if (el.childElementCount) return;
      const coba = h("button", { type: "button", class: "tombol", click: () => {
        el.replaceChildren();
        ulang();
      } }, "Muat ulang bagian yang gagal");
      el.replaceChildren(h("p", {}, "Sebagian data gagal diambil, jadi gambar di peta belum lengkap."), coba);
    },
  };
}

export function pilihDari<T extends string>(nama: string, isi: { id: T; nama: string }[], awal: T, ganti: (id: T) => void): HTMLElement {
  const tombol = isi.map((b) =>
    h("button", { type: "button", "aria-pressed": String(b.id === awal), click: (e) => {
      if ((e.currentTarget as HTMLElement).getAttribute("aria-pressed") === "true") return;
      for (const t of tombol) t.setAttribute("aria-pressed", String(t === e.currentTarget));
      ganti(b.id);
    } }, b.nama),
  );
  return h("div", { class: "pilih-mode panjang", role: "group", "aria-label": nama }, ...tombol);
}
