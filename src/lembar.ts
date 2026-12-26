import { ambilEl } from "./dom";

export type Posisi = "intip" | "setengah" | "penuh";
const URUTAN: Posisi[] = ["intip", "setengah", "penuh"];
const KE_BERIKUT: Record<Posisi, string> = { intip: "Buka lembar setengah layar", setengah: "Buka lembar penuh", penuh: "Kecilkan lembar" };

const lembar = ambilEl("lembar");
const wadah = lembar.parentElement!;
const kepala = ambilEl("kepala-lembar");
const pegangan = ambilEl<HTMLButtonElement>("pegangan");
const layarLebar = matchMedia("(min-width: 960px), (min-width: 640px) and (max-height: 480px)");

let posisi: Posisi = "intip";

const tinggiPosisi = (p: Posisi) => {
  const penuh = wadah.clientHeight;
  if (p === "penuh") return penuh;
  const intip = Math.min(penuh, kepala.offsetHeight);
  return p === "intip" ? intip : Math.max(intip, Math.round(penuh * 0.56));
};

export function aturPosisi(baru: Posisi): void {
  posisi = baru;
  lembar.dataset.posisi = baru;
  pegangan.setAttribute("aria-label", KE_BERIKUT[baru]);
  pegangan.setAttribute("aria-expanded", String(baru !== "intip"));
  ambilEl("isi-lembar").inert = baru === "intip" && !layarLebar.matches;
  lembar.style.height = layarLebar.matches ? "" : `${tinggiPosisi(baru)}px`;
}

export const posisiLembar = () => posisi;
export const tinggiLembar = () => (layarLebar.matches ? 0 : tinggiPosisi(posisi));

export function siapkanLembar(): void {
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
    lembar.style.height = `${Math.min(tinggiPosisi("penuh"), Math.max(tinggiPosisi("intip"), awalTinggi + geser))}px`;
  });
  const lepas = (e: PointerEvent) => {
    if (!kepala.hasPointerCapture(e.pointerId)) return;
    kepala.releasePointerCapture(e.pointerId);
    delete lembar.dataset.digeser;
    if (!digeser) {
      if (e.type === "pointerup") aturPosisi(URUTAN[(URUTAN.indexOf(posisi) + 1) % 3]!);
      return;
    }
    const kini = lembar.offsetHeight;
    aturPosisi(URUTAN.reduce((a, b) => (Math.abs(tinggiPosisi(b) - kini) < Math.abs(tinggiPosisi(a) - kini) ? b : a)));
  };
  kepala.addEventListener("pointerup", lepas);
  kepala.addEventListener("pointercancel", lepas);
  // Ketukan sudah ditangani pointerup. detail 0 berarti tombol ditekan lewat keyboard atau pembaca layar.
  pegangan.addEventListener("click", (e) => {
    if (e.detail === 0) aturPosisi(URUTAN[(URUTAN.indexOf(posisi) + 1) % 3]!);
  });
  const ukurUlang = () => aturPosisi(posisi);
  layarLebar.addEventListener("change", ukurUlang);
  const pengamat = new ResizeObserver(ukurUlang);
  pengamat.observe(wadah);
  pengamat.observe(kepala);
}
