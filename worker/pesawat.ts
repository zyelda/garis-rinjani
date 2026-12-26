export interface Pesawat {
  hex: string;
  panggilan: string | null;
  tipe: string | null;
  bujur: number;
  lintang: number;
  ketinggianKaki: number | null;
  arah: number | null;
  kecepatanKnot: number | null;
  posisiPada: string;
}

const angka = (nilai: unknown): number | null => (typeof nilai === "number" && Number.isFinite(nilai) ? nilai : null);
const teks = (nilai: unknown): string | null => (typeof nilai === "string" && nilai.trim() ? nilai.trim() : null);

// adsb.fi dan adsb.lol sama-sama memakai bentuk readsb. seen_pos adalah umur posisi dalam detik.
export function dariReadsb(isi: unknown): Pesawat[] {
  const badan = isi as { ac?: Record<string, unknown>[]; now?: number };
  if (!Array.isArray(badan?.ac)) throw new Error("bentuk data berubah: tidak ada daftar ac");
  const kini = angka(badan.now) ?? Date.now();
  return badan.ac.flatMap((ac) => {
    const bujur = angka(ac.lon);
    const lintang = angka(ac.lat);
    const hex = teks(ac.hex);
    if (bujur === null || lintang === null || hex === null) return [];
    return {
      hex,
      panggilan: teks(ac.flight),
      tipe: teks(ac.t),
      bujur,
      lintang,
      ketinggianKaki: ac.alt_baro === "ground" ? 0 : angka(ac.alt_baro),
      arah: angka(ac.track),
      kecepatanKnot: angka(ac.gs),
      posisiPada: new Date(kini - (angka(ac.seen_pos) ?? 0) * 1000).toISOString(),
    };
  });
}

// OpenSky mengirim larik berurutan, dengan ketinggian dalam meter dan kecepatan dalam m/s.
export function dariOpenSky(isi: unknown): Pesawat[] {
  const badan = isi as { time?: number; states?: unknown[][] | null };
  if (typeof badan?.time !== "number") throw new Error("bentuk data berubah: tidak ada time");
  return (badan.states ?? []).flatMap((s) => {
    const bujur = angka(s[5]);
    const lintang = angka(s[6]);
    const hex = teks(s[0]);
    if (bujur === null || lintang === null || hex === null) return [];
    const meter = angka(s[7]);
    const kecepatan = angka(s[9]);
    return {
      hex,
      panggilan: teks(s[1]),
      tipe: null,
      bujur,
      lintang,
      ketinggianKaki: s[8] === true ? 0 : meter === null ? null : Math.round(meter * 3.28084),
      arah: angka(s[10]),
      kecepatanKnot: kecepatan === null ? null : Math.round(kecepatan * 1.94384),
      posisiPada: new Date((angka(s[3]) ?? badan.time!) * 1000).toISOString(),
    };
  });
}

export interface SumberPesawat {
  nama: string;
  url: string;
  atribusi: string;
  urai: (isi: unknown) => Pesawat[];
  kunci?: { rahasia: "ADSBLOL_KEY"; header: string };
}

export const SUMBER_PESAWAT: SumberPesawat[] = [
  {
    nama: "adsb.fi",
    url: "https://opendata.adsb.fi/api/v3/lat/-8.65/lon/116.32/dist/60",
    atribusi: "Data pesawat: adsb.fi, https://adsb.fi",
    urai: dariReadsb,
  },
  {
    nama: "adsb.lol",
    url: "https://api.adsb.lol/v2/point/-8.65/116.32/60",
    atribusi: "Data pesawat: adsb.lol, https://adsb.lol",
    urai: dariReadsb,
    // Tanpa key, kuota dihitung per IP, dan IP Worker dipakai bersama pengguna Cloudflare lain.
    kunci: { rahasia: "ADSBLOL_KEY", header: "x-api-key" },
  },
  {
    nama: "OpenSky",
    url: "https://opensky-network.org/api/states/all?lamin=-9.65&lomin=115.31&lamax=-7.65&lomax=117.33",
    atribusi: "Data pesawat: The OpenSky Network, https://opensky-network.org",
    urai: dariOpenSky,
  },
];
