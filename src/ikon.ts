// Satu gaya garis 1,75 pada bidang 24. Lingkaran hanya untuk matahari dan bulan.
const AWAN = "M7 18.5h9.8a3.7 3.7 0 0 0 .5-7.4 5.4 5.4 0 0 0-10.3-1A4.3 4.3 0 0 0 7 18.5Z";
const AWAN_ATAS = "M7 14.5h9.8a3.7 3.7 0 0 0 .5-7.4 5.4 5.4 0 0 0-10.3-1A4.3 4.3 0 0 0 7 14.5Z";
const MATAHARI = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4";
const BULAN = "M19.5 14.2A8 8 0 1 1 9.8 4.5a6.3 6.3 0 0 0 9.7 9.7Z";
const MATAHARI_KECIL = "M4.6 9.4a3.4 3.4 0 0 1 5-4.2M7.4 1.5v1.3M2 4l1 .8M1 8.6h1.3M12.4 3.4l-.9.9";
const BULAN_KECIL = "M4 9.6A4.2 4.2 0 0 1 8.4 2.4a3.6 3.6 0 0 0 1.4 3";

export const IKON = {
  cerah: MATAHARI,
  "cerah-malam": BULAN,
  "cerah-berawan": `${AWAN} ${MATAHARI_KECIL}`,
  "cerah-berawan-malam": `${AWAN} ${BULAN_KECIL}`,
  berawan: AWAN,
  kabut: "M4 8h13M7 12h13M4 16h11M18 16h2M20 8h.5",
  "hujan-ringan": `${AWAN_ATAS} M9 17.5l-1 3M15 17.5l-1 3`,
  hujan: `${AWAN_ATAS} M8 17.5l-1.2 3.5M12.4 17.5l-1.2 3.5M16.8 17.5l-1.2 3.5`,
  petir: `${AWAN_ATAS} M12.8 14.5l-2.6 3.8h3.4L11 22.5`,
  peringatan: "M12 3.5 21.5 20h-19ZM12 10v4.5M12 17.2v.3",
  gempa: "M2 12h4l2-6 4 13 3-10 2 3h5",
  panah: "M12 21V4M6.5 9.5 12 4l5.5 5.5",
  panas: "M12 2.5 20 12l-8 9.5L4 12Z",
  rinjani: "M2 19.5 9 6.5l3 2.5 3-2.5 7 13Z",
  ombak: "M2 9.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 16c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2",
  terbaru: "M5 12.5l4.5 4.5L19 7.5",
  terlambat: "M6 4h12M6 20h12M7.5 4c0 5 9 6 9 16M16.5 4c0 5-9 6-9 16",
  gagal: "M6 6l12 12M18 6 6 18",
  naik: "M5 15l7-7 7 7",
} as const;
export type NamaIkon = keyof typeof IKON;

export function ikon(nama: NamaIkon, kelas = "ikon"): SVGSVGElement {
  const ruang = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ruang, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", kelas);
  svg.setAttribute("aria-hidden", "true");
  const garis = document.createElementNS(ruang, "path");
  garis.setAttribute("d", IKON[nama]);
  svg.append(garis);
  return svg;
}

// Kode cuaca BMKG.
export function ikonCuaca(kode: number | null, malam: boolean): NamaIkon {
  if (kode === null) return "berawan";
  if (kode === 0) return malam ? "cerah-malam" : "cerah";
  if (kode <= 2) return malam ? "cerah-berawan-malam" : "cerah-berawan";
  if (kode <= 4) return "berawan";
  if (kode <= 45) return "kabut";
  if (kode <= 61 || kode === 80) return "hujan-ringan";
  if (kode < 95) return "hujan";
  return "petir";
}

export const kodeHujan = (kode: number | null) => kode !== null && kode >= 60;
