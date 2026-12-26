// WITA tidak mengenal waktu musim panas, jadi selisihnya selalu UTC+8.
const SELISIH_WITA_MS = 8 * 60 * 60 * 1000;
const MENIT_MS = 60 * 1000;

export const MENIT_SEHARI = 24 * 60;

export function menitWita(waktu: Date): number {
  const lokal = new Date(waktu.getTime() + SELISIH_WITA_MS);
  return lokal.getUTCHours() * 60 + lokal.getUTCMinutes();
}

export function padaMenitWita(tanggalAcuan: Date, menit: number): Date {
  const lokal = new Date(tanggalAcuan.getTime() + SELISIH_WITA_MS);
  const tengahMalam = Date.UTC(lokal.getUTCFullYear(), lokal.getUTCMonth(), lokal.getUTCDate());
  return new Date(tengahMalam + menit * MENIT_MS - SELISIH_WITA_MS);
}

export function jamWita(waktu: Date): string {
  const menit = menitWita(waktu);
  const jam = String(Math.floor(menit / 60)).padStart(2, "0");
  return `${jam}.${String(menit % 60).padStart(2, "0")} WITA`;
}
