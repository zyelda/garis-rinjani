import { ambilEl } from "./dom";

export type Posisi = "tutup" | "setengah" | "penuh";
const URUTAN: Posisi[] = ["tutup", "setengah", "penuh"];

const lembar = ambilEl("lembar");
const wadah = ambilEl("ruang-lembar");
const kepala = ambilEl("kepala-lembar");
const pegangan = ambilEl<HTMLButtonElement>("pegangan");
// Harus sama dengan batas lembar samping di gaya.css.
const layarLebar = matchMedia("(min-width: 960px), (min-width: 640px) and (max-height: 480px)");

let posisi: Posisi = "tutup";

const tinggiPosisi = (p: Posisi) => {
  const penuh = wadah.clientHeight;
  if (p === "tutup") return 0;
  return p === "penuh" ? penuh : Math.min(penuh, Math.max(kepala.offsetHeight + 160, Math.round(innerHeight * 0.52)));
};

export function aturPosisi(baru: Posisi): void {
  posisi = baru;
  lembar.dataset.posisi = baru;
  lembar.inert = baru === "tutup";
  pegangan.setAttribute("aria-label", baru === "penuh" ? "Kecilkan lembar" : "Buka lembar penuh");
  pegangan.setAttribute("aria-expanded", String(baru === "penuh"));
  if (layarLebar.matches) lembar.style.height = "";
  else if (baru !== "tutup") lembar.style.height = `${tinggiPosisi(baru)}px`;
}

const gantiUkuran = () => aturPosisi(posisi === "penuh" ? "setengah" : "penuh");

// Bagian peta yang tertutup kontrol atau lembar, supaya tujuan kamera jatuh di tengah bagian yang terlihat.
export function ruangTertutup(): { top: number; right: number; bottom: number; left: number } {
  if (posisi === "tutup") return { top: 0, right: 0, bottom: 0, left: 0 };
  if (layarLebar.matches) return { top: 0, right: 0, bottom: 0, left: lembar.offsetWidth };
  return { top: ambilEl("atas").getBoundingClientRect().bottom, right: 0, bottom: tinggiPosisi(posisi), left: 0 };
}

export function siapkanLembar(saatDitutup: () => void): void {
  let awalY = 0;
  let awalTinggi = 0;
  let digeser = false;

  kepala.addEventListener("pointerdown", (e) => {
    if (layarLebar.matches || (e.target as HTMLElement).closest("button:not(#pegangan)")) return;
    awalY = e.clientY;
    awalTinggi = lembar.offsetHeight;
    digeser = false;
    kepala.setPointerCapture(e.pointerId);
  });
  kepala.addEventListener("pointermove", (e) => {
    if (!kepala.hasPointerCapture(e.pointerId)) return;
    const geser = awalY - e.clientY;
    if (!digeser && Math.abs(geser) < 6) return;
    digeser = true;
    lembar.dataset.digeser = "";
    lembar.style.height = `${Math.min(tinggiPosisi("penuh"), Math.max(0, awalTinggi + geser))}px`;
  });
  const lepas = (e: PointerEvent) => {
    if (!kepala.hasPointerCapture(e.pointerId)) return;
    kepala.releasePointerCapture(e.pointerId);
    delete lembar.dataset.digeser;
    if (!digeser) {
      if (e.type === "pointerup") gantiUkuran();
      return;
    }
    const kini = lembar.offsetHeight;
    const tujuan = URUTAN.reduce((a, b) => (Math.abs(tinggiPosisi(b) - kini) < Math.abs(tinggiPosisi(a) - kini) ? b : a));
    if (tujuan === "tutup") saatDitutup();
    else aturPosisi(tujuan);
  };
  kepala.addEventListener("pointerup", lepas);
  kepala.addEventListener("pointercancel", lepas);
  // Ketukan sudah ditangani pointerup. detail 0 berarti tombol ditekan lewat keyboard atau pembaca layar.
  pegangan.addEventListener("click", (e) => {
    if (e.detail === 0) gantiUkuran();
  });
  const ukurUlang = () => aturPosisi(posisi);
  layarLebar.addEventListener("change", ukurUlang);
  const pengamat = new ResizeObserver(ukurUlang);
  pengamat.observe(wadah);
  pengamat.observe(kepala);
}
