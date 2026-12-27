import { describe, expect, it } from "vitest";
import { KECAMATAN } from "../bersama/bmkg";
import { TITIK_LAUT, TITIK_UDARA, kategoriOmbak, kategoriPm25, kotakUdara, rataPm25, uraiLaut, uraiTitikPanas, uraiUdara } from "../bersama/lingkungan";
import pesisir from "../src/data/pesisir.json";
import { LAPISAN_MAKS, LAPISAN_MODE, catatanLapisan, lapisanUntuk } from "../src/mode";
import { RINJANI, lingkaran, pendakianBerlaku, rinjaniBasi, tanggalIsi } from "../src/rinjani";

const JAM = 3600;
const jam = (mulai: number, n: number) => Array.from({ length: n }, (_, i) => mulai + i * JAM);
const awal = Date.parse("2026-12-26T00:00:00Z") / 1000;
const ombak = (n = 4) => TITIK_LAUT.map((_, i) => ({ hourly: { time: jam(awal, n), wave_height: Array(n).fill(i + 0.5), wave_direction: Array(n).fill(200), wave_period: Array(n).fill(9) } }));
const angin = (mulai: number, n = 6) => TITIK_LAUT.map(() => ({ hourly: { time: jam(mulai, n), wind_speed_10m: jam(0, n).map((t) => t / JAM), wind_direction_10m: Array(n).fill(90), wind_gusts_10m: Array(n).fill(20) } }));

describe("ombak dan angin Open-Meteo", () => {
  it("menyejajarkan jam ombak dan angin walau awalnya berbeda", () => {
    const hasil = uraiLaut(ombak(), angin(awal - 2 * JAM));
    expect(hasil.gili).toMatchObject({ mulai: awal * 1000, ombak: [0.5, 0.5, 0.5, 0.5], angin: [2, 3, 4, 5] });
    expect(uraiLaut(ombak(), angin(awal + JAM)).gili!.angin).toEqual([null, 0, 1, 2]);
  });
  it("menolak bentuk data yang berubah", () => {
    expect(() => uraiLaut({ error: true }, angin(awal))).toThrow(/berubah/);
    expect(() => uraiLaut(ombak(), angin(awal).slice(1))).toThrow(/berubah/);
    expect(() => uraiUdara(TITIK_UDARA.map(() => ({ hourly: { time: [awal] } })))).toThrow(/berubah/);
  });
  it("memakai batas gelombang BMKG dan tidak menamai yang di bawah 1,25 m", () => {
    expect([0.4, 1.24, 1.25, 2.5, 4, 6.1].map(kategoriOmbak)).toEqual([null, null, "sedang", "tinggi", "sangat tinggi", "ekstrem"]);
  });
  it("menghubungkan kecamatan pesisir ke titik laut yang ada", () => {
    const id = TITIK_LAUT.map((t) => t.id);
    const kode = KECAMATAN.map((k) => k.kode);
    for (const [k, t] of Object.entries(pesisir)) {
      expect(kode).toContain(k);
      expect(id).toContain(t);
    }
  });
});

describe("kualitas udara", () => {
  const deret = (nilai: (number | null)[]) => ({ mulai: awal * 1000, pm25: nilai });
  const pada = (ke: number) => new Date((awal + ke * JAM) * 1000);
  it("merata-ratakan 24 jam terakhir, bukan nilai sesaat", () => {
    expect(rataPm25(deret([...Array(24).fill(10), ...Array(24).fill(40)]), pada(35))).toBe(25);
  });
  it("menganggap belum ada data kalau jamnya kurang dari 18 atau sudah lewat akhir", () => {
    expect(rataPm25(deret(Array(17).fill(10)), pada(16))).toBeNull();
    expect(rataPm25(deret([...Array(7).fill(null), ...Array(17).fill(10)]), pada(23))).toBeNull();
    expect(rataPm25(deret(Array(24).fill(10)), pada(24))).toBeNull();
  });
  it("memakai batas kategori BMKG", () => {
    expect([15.5, 15.6, 55.5, 150.5, 250.5].map(kategoriPm25)).toEqual(["baik", "sedang", "tidak sehat", "sangat tidak sehat", "berbahaya"]);
  });
  it("menempatkan kecamatan pada kotak model yang benar", () => {
    const kotak = (nama: string) => {
      const k = KECAMATAN.find((d) => d.nama === nama)!;
      return kotakUdara(k.lon, k.lat);
    };
    expect([kotak("Sembalun"), kotak("Praya"), kotak("Sekotong"), kotak("Pemenang")]).toEqual(["utara", "selatan", "barat-daya", "barat-laut"]);
    for (const t of TITIK_UDARA) expect(kotakUdara(t.lon, t.lat)).toBe(t.id);
  });
});

describe("titik panas FIRMS", () => {
  const viirs = "latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight\n-8.31804,116.19099,334.96,0.4,0.6,2026-12-25,609,N21,VIIRS,n,2.0NRT,295.4,5.38,D";
  const modis = "latitude,longitude,brightness,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_t31,frp,daynight\n-8.5,116.3,320,1,1,2026-12-25,1430,Aqua,MODIS,85,6.1NRT,295,,N";
  it("membaca jam UTC tanpa nol di depan, untuk VIIRS dan MODIS", () => {
    expect(uraiTitikPanas(viirs, "VIIRS_NOAA21_NRT")).toEqual([{ waktu: "2026-12-25T06:09:00.000Z", bujur: 116.19099, lintang: -8.31804, satelit: "NOAA-21", keyakinan: "sedang", dayaMw: 5.38 }]);
    expect(uraiTitikPanas(modis, "MODIS_NRT")[0]).toMatchObject({ waktu: "2026-12-25T14:30:00.000Z", keyakinan: "tinggi" });
  });
  it("menerima daftar kosong, tetapi menolak pesan galat", () => {
    expect(uraiTitikPanas(viirs.split("\n")[0]!, "VIIRS_NOAA21_NRT")).toEqual([]);
    expect(() => uraiTitikPanas("Invalid MAP_KEY.", "VIIRS_NOAA21_NRT")).toThrow(/berubah/);
  });
});

describe("status Rinjani", () => {
  const HARI = 86_400_000;
  const dicek = tanggalIsi(RINJANI.dicek).getTime();
  it("dianggap basi setelah lebih dari tujuh hari", () => {
    expect(rinjaniBasi(dicek + 7 * HARI)).toBe(false);
    expect(rinjaniBasi(dicek + 8 * HARI + 1)).toBe(true);
  });
  it("menyembunyikan penutupan jalur yang sudah lewat", () => {
    const sampai = tanggalIsi(RINJANI.pendakian.sampai).getTime();
    expect(pendakianBerlaku(sampai + HARI - 1)).toBe(true);
    expect(pendakianBerlaku(sampai + HARI)).toBe(false);
  });
  it("menggambar radius dengan jarak yang benar", () => {
    const [x, y] = lingkaran([116.4, -8.4], 1.5)[12]!;
    expect(x).toBeCloseTo(116.4, 5);
    expect((y + 8.4) * 111.2).toBeCloseTo(1.5, 5);
  });
  it("berisi level yang ada dan tautan resmi", () => {
    expect([1, 2, 3, 4]).toContain(RINJANI.level);
    expect(RINJANI.sumber).toMatch(/^https:\/\/magma\.esdm\.go\.id\//);
  });
});

describe("mode", () => {
  it("tidak pernah menyalakan lebih dari empat lapisan", () => {
    for (const daftar of Object.values(LAPISAN_MODE)) expect(daftar.length).toBeLessThanOrEqual(LAPISAN_MAKS);
  });
  it("memberi tahu begitu lapisan kelima menyala", () => {
    const lapisan = lapisanUntuk("bencana");
    expect(catatanLapisan(lapisan)).toBe("");
    expect(catatanLapisan({ ...lapisan, cuaca: true })).toMatch(/^5 lapisan menyala/);
  });
});
