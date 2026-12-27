import { ambilEl } from "./dom";

export type Posisi = "tutup" | "setengah" | "penuh";

const lembar = ambilEl("lembar");
const wadah = ambilEl("ruang-lembar");
const gerakDikurangi = matchMedia("(prefers-reduced-motion: reduce)");

let posisi: Posisi = "tutup";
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

export function aturPosisi(baru: Posisi): void {
  if (posisi === "tutup" && baru !== "tutup") {
    // Tumbuh dari tombol atau titik peta yang baru disentuh, supaya terlihat dari mana asalnya.
    const { kiri, atas } = letakLembar();
    lembar.style.transformOrigin = `${Math.round(asal.x - kiri)}px ${Math.round(asal.y - atas)}px`;
  }
  posisi = baru;
  lembar.dataset.posisi = baru;
  lembar.inert = baru === "tutup";
}

// Isi yang lebih dalam masuk dari kanan dan yang lebih luar dari kiri, searah tombol Kembali.
export function geserIsi(arah: 1 | -1): void {
  if (gerakDikurangi.matches) return;
  for (const id of ["kepala-lembar", "gulung-lembar"]) ambilEl(id).animate([{ opacity: 0, transform: `translateX(${arah * 16}px)` }, {}], { duration: 200, easing: "cubic-bezier(0.2, 0, 0, 1)" });
}

// Tujuan kamera jatuh di tengah bagian peta yang terbuka: di kiri pop up atau di bawahnya, mana yang lebih luas.
export function ruangTertutup(): { top: number; right: number; bottom: number; left: number } {
  const ruang = { top: 0, right: 0, bottom: 0, left: 0 };
  if (posisi === "tutup") return ruang;
  const { kiri, atas } = letakLembar();
  const bawah = atas + lembar.offsetHeight;
  if (kiri * innerHeight > innerWidth * (innerHeight - bawah)) ruang.right = innerWidth - kiri;
  else ruang.top = bawah;
  return ruang;
}
