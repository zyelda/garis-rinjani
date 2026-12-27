// WITA tidak mengenal waktu musim panas, jadi selisihnya selalu UTC+8.
const SELISIH_WITA_MS = 8 * 60 * 60 * 1000;
const MENIT_MS = 60 * 1000;
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const SEKARANG_MS = 15 * 60_000;
// Jam peta yang selisihnya sedikit masih memakai data langsung, bukan arsip.
export const masihSekarang = (waktu: Date) => Math.abs(waktu.getTime() - Date.now()) < SEKARANG_MS;

export const MENIT_SEHARI = 24 * 60;

const keLokal = (waktu: Date) => new Date(waktu.getTime() + SELISIH_WITA_MS);

export function menitWita(waktu: Date): number {
  const lokal = keLokal(waktu);
  return lokal.getUTCHours() * 60 + lokal.getUTCMinutes();
}

export function padaMenitWita(tanggalAcuan: Date, menit: number): Date {
  const lokal = keLokal(tanggalAcuan);
  const tengahMalam = Date.UTC(lokal.getUTCFullYear(), lokal.getUTCMonth(), lokal.getUTCDate());
  return new Date(tengahMalam + menit * MENIT_MS - SELISIH_WITA_MS);
}

export function jamWita(waktu: Date): string {
  const menit = menitWita(waktu);
  const jam = String(Math.floor(menit / 60)).padStart(2, "0");
  return `${jam}.${String(menit % 60).padStart(2, "0")} WITA`;
}

export function tanggalWita(waktu: Date): string {
  const lokal = keLokal(waktu);
  return `${HARI[lokal.getUTCDay()]}, ${lokal.getUTCDate()} ${BULAN[lokal.getUTCMonth()]}`;
}

export const tanggalIsoWita = (waktu: Date) => keLokal(waktu).toISOString().slice(0, 10);

export function sehariWita(a: Date, b: Date): boolean {
  return padaMenitWita(a, 0).getTime() === padaMenitWita(b, 0).getTime();
}

// Tanggal hanya ditulis kalau berbeda dari hari acuan.
export function kapanWita(waktu: Date, acuan = new Date()): string {
  return sehariWita(waktu, acuan) ? jamWita(waktu) : `${tanggalWita(waktu)}, ${jamWita(waktu)}`;
}
