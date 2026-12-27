import type { Angka, DeretLaut, DeretUdara, TitikPanas } from "./tipe";

export interface TitikPantau {
  id: string;
  nama: string;
  lon: number;
  lat: number;
}

// Letaknya sudah dicek jatuh di kotak laut pada model ombak, bukan di darat.
export const TITIK_LAUT: TitikPantau[] = [
  { id: "gili", nama: "Perairan tiga Gili", lon: 115.96, lat: -8.375 },
  { id: "mataram", nama: "Selat Lombok, dekat Mataram", lon: 115.96, lat: -8.625 },
  { id: "sekotong", nama: "Selat Lombok, dekat Sekotong", lon: 115.79, lat: -8.71 },
  { id: "selong-belanak", nama: "Laut selatan, dekat Selong Belanak", lon: 116.04, lat: -8.96 },
  { id: "kuta", nama: "Laut selatan, dekat Kuta", lon: 116.29, lat: -8.96 },
  { id: "tanjung-ringgit", nama: "Laut selatan, dekat Tanjung Ringgit", lon: 116.54, lat: -8.96 },
  { id: "selat-alas", nama: "Selat Alas", lon: 116.76, lat: -8.54 },
  { id: "utara", nama: "Laut utara, dekat Bayan", lon: 116.46, lat: -8.125 },
];

// Model CAMS hanya punya satu angka per kotak 0,4 derajat. Batas kotaknya sudah dicek dengan memanggil 70 titik di Lombok.
export const TITIK_UDARA: TitikPantau[] = [
  { id: "barat-laut", nama: "Barat laut: Ampenan, Senggigi, Tanjung", lon: 116.13, lat: -8.5 },
  { id: "barat-daya", nama: "Barat daya: Mataram, Gerung, Sekotong", lon: 116.1, lat: -8.73 },
  { id: "utara", nama: "Utara: Narmada, Bayan, Sembalun", lon: 116.36, lat: -8.32 },
  { id: "selatan", nama: "Tengah dan selatan: Praya, Selong, Kuta", lon: 116.38, lat: -8.74 },
  { id: "timur-laut", nama: "Timur laut: Pringgabaya, Sambelia", lon: 116.64, lat: -8.46 },
];
export function kotakUdara(lon: number, lat: number): string {
  if (lon >= 116.6) return "timur-laut";
  if (lon >= 116.2) return lat > -8.6 ? "utara" : "selatan";
  return lat > -8.6 ? "barat-laut" : "barat-daya";
}

export const ATRIBUSI_LAUT = "Open-Meteo.com, model ombak dan angin";
export const ATRIBUSI_UDARA = "Open-Meteo.com, model CAMS dari Copernicus";
export const ATRIBUSI_PANAS = "NASA FIRMS";

const letak = (titik: TitikPantau[]) => `latitude=${titik.map((t) => t.lat)}&longitude=${titik.map((t) => t.lon)}&timeformat=unixtime&forecast_days=3`;
export const ALAMAT_LINGKUNGAN = {
  ombak: `https://marine-api.open-meteo.com/v1/marine?${letak(TITIK_LAUT)}&past_days=1&hourly=wave_height,wave_direction,wave_period`,
  angin: `https://api.open-meteo.com/v1/forecast?${letak(TITIK_LAUT)}&past_days=1&cell_selection=sea&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m`,
  // Dua hari ke belakang, karena kategorinya memakai rata-rata 24 jam.
  udara: `https://air-quality-api.open-meteo.com/v1/air-quality?${letak(TITIK_UDARA)}&past_days=2&hourly=pm2_5`,
};

const JAM_MS = 3_600_000;
type Jam = Record<string, Angka[]> & { time: number[] };

function perTitik(isi: unknown, titik: TitikPantau[], kolom: string[]): Jam[] {
  const daftar = isi as { hourly?: Jam }[];
  if (!Array.isArray(daftar) || daftar.length !== titik.length) throw new Error("bentuk data Open-Meteo berubah");
  return daftar.map(({ hourly }) => {
    if (!hourly?.time?.length || kolom.some((k) => hourly[k]?.length !== hourly.time.length)) throw new Error("kolom data Open-Meteo berubah");
    return hourly;
  });
}

export function uraiLaut(ombak: unknown, angin: unknown): Record<string, DeretLaut> {
  const o = perTitik(ombak, TITIK_LAUT, ["wave_height", "wave_direction", "wave_period"]);
  const a = perTitik(angin, TITIK_LAUT, ["wind_speed_10m", "wind_direction_10m", "wind_gusts_10m"]);
  return Object.fromEntries(
    TITIK_LAUT.map((t, i) => {
      const [laut, udara] = [o[i]!, a[i]!];
      const geser = (laut.time[0]! - udara.time[0]!) / 3600;
      const sejajar = (kolom: string) => laut.time.map((_, j) => udara[kolom]![j + geser] ?? null);
      return [
        t.id,
        {
          mulai: laut.time[0]! * 1000,
          ombak: laut.wave_height!,
          arahOmbak: laut.wave_direction!,
          periode: laut.wave_period!,
          angin: sejajar("wind_speed_10m"),
          arahAngin: sejajar("wind_direction_10m"),
          hembusan: sejajar("wind_gusts_10m"),
        },
      ];
    }),
  );
}

export function uraiUdara(isi: unknown): Record<string, DeretUdara> {
  const u = perTitik(isi, TITIK_UDARA, ["pm2_5"]);
  return Object.fromEntries(TITIK_UDARA.map((t, i) => [t.id, { mulai: u[i]!.time[0]! * 1000, pm25: u[i]!.pm2_5! }]));
}

export const jamKe = (deret: { mulai: number }, waktu: Date) => Math.round((waktu.getTime() - deret.mulai) / JAM_MS);
export const waktuJamKe = (deret: { mulai: number }, ke: number) => new Date(deret.mulai + ke * JAM_MS);

const JAM_CUKUP = 18;
// Batas kategori BMKG berlaku untuk rata-rata 24 jam. Kurang dari 18 jam dianggap belum ada data.
export function rataPm25(deret: DeretUdara, waktu: Date): number | null {
  const akhir = jamKe(deret, waktu);
  if (akhir >= deret.pm25.length) return null;
  const nilai = deret.pm25.slice(Math.max(0, akhir - 23), akhir + 1).filter((n) => n !== null);
  return nilai.length < JAM_CUKUP ? null : nilai.reduce((a, b) => a + b, 0) / nilai.length;
}

// Batas dari bmkg.go.id/kualitas-udara/pm25.
export function kategoriPm25(nilai: number): string {
  if (nilai <= 15.5) return "baik";
  if (nilai <= 55.4) return "sedang";
  if (nilai <= 150.4) return "tidak sehat";
  if (nilai <= 250.4) return "sangat tidak sehat";
  return "berbahaya";
}

// Batas dari bmkg.go.id/peringatan-dini/gelombang-tinggi. Di bawah 1,25 m halaman itu tidak memberi nama.
export function kategoriOmbak(meter: number): string | null {
  if (meter > 6) return "ekstrem";
  if (meter >= 4) return "sangat tinggi";
  if (meter >= 2.5) return "tinggi";
  if (meter >= 1.25) return "sedang";
  return null;
}

export const SATELIT_PANAS = { VIIRS_NOAA20_NRT: "NOAA-20", VIIRS_NOAA21_NRT: "NOAA-21", VIIRS_SNPP_NRT: "Suomi NPP", MODIS_NRT: "Terra dan Aqua" } as const;
export type SumberPanas = keyof typeof SATELIT_PANAS;
export const alamatPanas = (kunci: string, sumber: SumberPanas) => `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${kunci}/${sumber}/115.80,-8.97,116.75,-8.20/3`;

// VIIRS memakai huruf l, n, h. MODIS memakai angka 0 sampai 100.
function keyakinan(isi: string): TitikPanas["keyakinan"] {
  const n = Number(isi);
  if (isi === "h" || n >= 80) return "tinggi";
  return isi === "l" || n < 30 ? "rendah" : "sedang";
}

export function uraiTitikPanas(csv: string, sumber: SumberPanas): TitikPanas[] {
  const [kepala, ...baris] = csv.trim().split(/\r?\n/);
  const kolom = kepala!.split(",");
  const ke = Object.fromEntries(["latitude", "longitude", "acq_date", "acq_time", "confidence", "frp"].map((nama) => [nama, kolom.indexOf(nama)]));
  if (Object.values(ke).includes(-1)) throw new Error("bentuk data FIRMS berubah");
  return baris.filter(Boolean).map((b) => {
    const sel = b.split(",");
    const jam = sel[ke.acq_time!]!.padStart(4, "0");
    const daya = Number(sel[ke.frp!]);
    return {
      waktu: new Date(`${sel[ke.acq_date!]}T${jam.slice(0, 2)}:${jam.slice(2)}:00Z`).toISOString(),
      bujur: Number(sel[ke.longitude!]),
      lintang: Number(sel[ke.latitude!]),
      satelit: SATELIT_PANAS[sumber],
      keyakinan: keyakinan(sel[ke.confidence!]!),
      dayaMw: Number.isFinite(daya) ? daya : null,
    };
  });
}
