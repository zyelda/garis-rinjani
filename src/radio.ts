import { catatan } from "./bagian";
import { h } from "./dom";

// Alamat siaran milik stasiunnya sendiri. Yang berputar selalu disebut namanya.
export const STASIUN = [
  { id: "insania", nama: "Insania FM", kota: "Mataram", alamat: "https://stream-sg1.galuhmedia.co.id/listen/insaniamataram/876mataram" },
  { id: "mandalika", nama: "Mandalika Radio", kota: "Lombok", alamat: "https://stream.mandalikafmlombok.com/" },
  { id: "matara", nama: "Mataram Radio City", kota: "Mataram", alamat: "https://a12.siar.us/listen/mataramraydionet/stream" },
] as const;
type Stasiun = (typeof STASIUN)[number];

let suara: HTMLAudioElement | null = null;
let dipilih: Stasiun | null = null;
let langkah: "diam" | "menyambung" | "berputar" | "gagal" = "diam";
let kabari = () => {};

export function mulaiRadio(saatBerubah: () => void): void {
  kabari = saatBerubah;
}

function pindah(baru: typeof langkah): void {
  if (langkah === baru) return;
  langkah = baru;
  kabari();
}

function henti(): void {
  // Melepas alamatnya benar-benar memutus sambungan. Jeda saja membuat siarannya terus diunduh.
  suara?.pause();
  suara?.removeAttribute("src");
  suara?.load();
}

function putar(stasiun: Stasiun): void {
  if (dipilih === stasiun && langkah !== "gagal" && langkah !== "diam") {
    dipilih = null;
    henti();
    return pindah("diam");
  }
  if (!suara) {
    suara = new Audio();
    suara.preload = "none";
    suara.addEventListener("playing", () => pindah("berputar"));
    suara.addEventListener("waiting", () => dipilih && pindah("menyambung"));
    suara.addEventListener("error", () => dipilih && pindah("gagal"));
  }
  dipilih = stasiun;
  langkah = "menyambung";
  suara.src = stasiun.alamat;
  suara.play().catch((galat: Error) => galat.name !== "AbortError" && dipilih === stasiun && pindah("gagal"));
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: stasiun.nama, artist: `Siaran langsung, ${stasiun.kota}` });
  kabari();
}

const kalimat = (): string => {
  if (!dipilih) return "Radio tidak berputar.";
  if (langkah === "gagal") return `${dipilih.nama} sedang tidak bisa diputar. Stasiunnya mungkin tidak siaran, coba lagi nanti.`;
  return langkah === "berputar" ? `Memutar ${dipilih.nama}. Siarannya tetap berputar saat Menu ditutup.` : `Menyambung ke ${dipilih.nama}`;
};

export const tandaRadio = () => `${dipilih?.id ?? ""}${langkah}`;

export const isiRadio = (): Node[] => [
  h("div", {}, ...STASIUN.map((s) => {
    const aktif = dipilih === s && langkah !== "gagal";
    return h("button", { type: "button", class: "tombol-baris", "data-kunci": `radio-${s.id}`, "aria-pressed": String(aktif), click: () => putar(s) }, h("span", {}, s.nama, h("span", { class: "meta" }, s.kota)), h("strong", {}, aktif ? "Hentikan" : "Putar"));
  })),
  h("p", { class: "meta catatan", role: "status" }, kalimat()),
  catatan("Siaran langsung dari server stasiunnya, sekitar 1 MB per menit. Garis Rinjani tidak merekam atau mengubahnya."),
];
