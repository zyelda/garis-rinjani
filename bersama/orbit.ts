// Data orbit dari CelesTrak. Lintasannya dihitung di browser, jadi yang diambil hanya beberapa baris angka.
export const SATELIT = [
  { id: 25544, nama: "Stasiun Luar Angkasa Internasional", singkat: "ISS" },
  { id: 48274, nama: "Stasiun luar angkasa Tiangong", singkat: "Tiangong" },
  { id: 20580, nama: "Teleskop Hubble", singkat: "Hubble" },
] as const;
export const ATRIBUSI_ORBIT = "CelesTrak";
export const alamatOrbit = (id: number) => `https://celestrak.org/NORAD/elements/gp.php?CATNR=${id}&FORMAT=TLE`;

export interface Orbit {
  id: number;
  baris: [string, string];
  // Saat unsur orbitnya dihitung. Makin tua, makin meleset jam lintasannya.
  epok: string;
}

function jumlahCek(baris: string): number {
  let jumlah = 0;
  for (const huruf of baris.slice(0, 68)) jumlah += huruf === "-" ? 1 : Number(huruf) || 0;
  return jumlah % 10;
}

export function uraiOrbit(teks: string, id: number): Orbit {
  const baris = teks.split(/\r?\n/).map((b) => b.trimEnd());
  const satu = baris.find((b) => b.startsWith("1 "));
  const dua = baris.find((b) => b.startsWith("2 "));
  if (!satu || !dua || satu.length !== 69 || dua.length !== 69) throw new Error(`orbit ${id} tidak terbaca`);
  if ([satu, dua].some((b) => jumlahCek(b) !== Number(b[68]) || Number(b.slice(2, 7)) !== id)) throw new Error(`orbit ${id} rusak di jalan`);
  const tahun = Number(satu.slice(18, 20));
  const epok = Date.UTC(tahun < 57 ? 2000 + tahun : 1900 + tahun, 0, 1) + (Number(satu.slice(20, 32)) - 1) * 86_400_000;
  return { id, baris: [satu, dua], epok: new Date(epok).toISOString() };
}
