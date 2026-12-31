import { ambilEl } from "./dom";

export type Posisi = "tutup" | "setengah" | "penuh";
// Cerita Jelajah berdiri di tepi, karena isinya ada di peta. Yang lain di tengah, di atas peta yang diburamkan.
export type Letak = "tengah" | "tepi";

const lembar = ambilEl("lembar");
const wadah = ambilEl("ruang-lembar");
const tirai = ambilEl("tirai");
const LAMA_INTIP_MS = 1500;
const gerakDikurangi = matchMedia("(prefers-reduced-motion: reduce)");

let posisi: Posisi = "tutup";
let jamIntip = 0;
let asal = { x: innerWidth, y: 0 };

// detail 0 berarti tombol ditekan lewat keyboard, jadi tidak ada letak penunjuknya.
addEventListener(
  "click",
  (e) => {
    const kotak = e.detail === 0 && e.target instanceof Element ? e.target.getBoundingClientRect() : null;
    asal = kotak ? { x: kotak.x + kotak.width / 2, y: kotak.y + kotak.height / 2 } : { x: e.clientX, y: e.clientY };
  },
  true,
);

const letakLembar = () => {
  const tepi = wadah.getBoundingClientRect();
  return { kiri: tepi.left + lembar.offsetLeft, atas: tepi.top + lembar.offsetTop };
};

export function aturPosisi(baru: Posisi, letak: Letak = "tengah"): void {
  // Letaknya dibiarkan saat menutup, supaya pop up tidak melompat sebelum hilang.
  if (baru !== "tutup") lembar.dataset.letak = letak;
  if (baru === "tutup" || letak === "tepi") tirai.dataset.keadaan = "tutup";
  else if (tirai.dataset.keadaan === "tutup") tirai.dataset.keadaan = "buram";
  const baruDibuka = posisi === "tutup" && baru !== "tutup";
  posisi = baru;
  lembar.dataset.posisi = baru;
  if (baruDibuka) {
    // Tumbuh dari tombol atau titik peta yang baru disentuh, supaya terlihat dari mana asalnya.
    // Diukur setelah posisinya berganti, karena tinggi pop up menentukan letaknya di tengah.
    const { kiri, atas } = letakLembar();
    lembar.style.transformOrigin = `${Math.round(asal.x - kiri)}px ${Math.round(asal.y - atas)}px`;
  }
  lembar.inert = baru === "tutup";
}

export const petaBuram = () => tirai.dataset.keadaan === "buram";

// Buramnya diangkat sebentar saat kontrol di pop up mengubah peta, supaya hasilnya terlihat.
export function intip(): void {
  if (tirai.dataset.keadaan === "tutup") return;
  tirai.dataset.keadaan = "intip";
  clearTimeout(jamIntip);
  jamIntip = window.setTimeout(() => {
    if (tirai.dataset.keadaan === "intip") tirai.dataset.keadaan = "buram";
  }, LAMA_INTIP_MS);
}

// Isi yang lebih dalam masuk dari kanan dan yang lebih luar dari kiri, searah tombol Kembali.
export function geserIsi(arah: 1 | -1): void {
  if (gerakDikurangi.matches) return;
  for (const id of ["kepala-lembar", "gulung-lembar"]) ambilEl(id).animate([{ opacity: 0, transform: `translateX(${arah * 16}px)` }, {}], { duration: 200, easing: "cubic-bezier(0.2, 0, 0, 1)" });
}

// Pop up di tengah menutup peta, jadi kamera memakai seluruh layar. Untuk pop up di tepi, tujuannya jatuh di
// tengah bagian peta yang terbuka: di kiri pop up atau di bawahnya, mana yang lebih luas.
export function ruangTertutup(): { top: number; right: number; bottom: number; left: number } {
  const ruang = { top: 0, right: 0, bottom: 0, left: 0 };
  if (posisi === "tutup" || lembar.dataset.letak === "tengah") return ruang;
  const { kiri, atas } = letakLembar();
  const bawah = atas + lembar.offsetHeight;
  if (kiri * innerHeight > innerWidth * (innerHeight - bawah)) ruang.right = innerWidth - kiri;
  else ruang.top = bawah;
  return ruang;
}
