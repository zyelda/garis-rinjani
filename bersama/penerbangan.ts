import type { Penerbangan } from "./tipe";

const DASAR = "https://lombok-airport.co.id/data-airline";
export const ALAMAT_BANDARA = [`${DASAR}/arr/domestic`, `${DASAR}/arr/international`, `${DASAR}/dep/domestic`, `${DASAR}/dep/international`];
export const HALAMAN_BANDARA = "https://lombok-airport.co.id/id/terminal-kedatangan/index";
export const ATRIBUSI_BANDARA = "Bandara Internasional Lombok, lombok-airport.co.id";

const MASKAPAI: Record<string, string> = {
  "8B": "TransNusa", AK: "AirAsia", GA: "Garuda Indonesia", ID: "Batik Air", IN: "Nam Air", IP: "Pelita Air", IU: "Super Air Jet", IW: "Wings Air",
  JT: "Lion Air", OD: "Batik Air Malaysia", QG: "Citilink", QZ: "Indonesia AirAsia", SJ: "Sriwijaya Air", TR: "Scoot",
};
// Papan bandara masih memakai nama kota lama untuk Makassar.
const KOTA: Record<string, string> = { UPG: "Makassar" };
const STATUS: Record<string, string> = {
  landed: "sudah mendarat",
  arrived: "sudah tiba",
  departed: "sudah berangkat",
  "on scheduled": "sesuai jadwal",
  "check in open": "check-in dibuka",
  "check in close": "check-in ditutup",
  boarding: "naik pesawat",
  "last call": "panggilan terakhir",
  "gate close": "pintu ditutup",
  "no operate": "tidak beroperasi",
  cancelled: "dibatalkan",
  canceled: "dibatalkan",
};

const teks = (nilai: unknown) => (typeof nilai === "string" ? nilai.trim() : "");
// Jam di papan bandara memakai WITA tanpa keterangan zona.
function waktu(nilai: unknown): string | null {
  const isi = teks(nilai);
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(isi)) return null;
  const t = Date.parse(`${isi.replace(" ", "T")}+08:00`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export function uraiPenerbangan(isi: unknown): Penerbangan[] {
  const daftar = (isi as { data?: unknown })?.data;
  if (!Array.isArray(daftar)) throw new Error("bentuk data papan bandara berubah");
  return daftar.flatMap((p: Record<string, unknown>): Penerbangan | Penerbangan[] => {
    const nomor = teks(p.flightno);
    const jadwal = waktu(p.schedule);
    if (!nomor || !jadwal || (p.arrdep !== "A" && p.arrdep !== "D")) return [];
    const status = teks(p.flightstat);
    return {
      arah: p.arrdep === "A" ? "datang" : "berangkat",
      nomor,
      maskapai: MASKAPAI[nomor.split("-")[0]!] ?? null,
      kota: KOTA[teks(p.fromto)] ?? (teks(p.fromtolocation) || teks(p.fromto)),
      jadwal,
      perkiraan: waktu(p.estimate),
      nyata: waktu(p.actual),
      status: STATUS[status.toLowerCase()] ?? (/^delay/i.test(status) ? "terlambat" : status || "belum ada keterangan"),
    };
  });
}

export const waktuTerbang = (p: Penerbangan) => p.nyata ?? p.perkiraan ?? p.jadwal;
export const kunciTerbang = (p: Penerbangan) => `${p.arah} ${p.nomor} ${p.jadwal}`;
