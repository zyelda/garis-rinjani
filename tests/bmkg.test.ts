import { describe, expect, it } from "vitest";
import { KECAMATAN, gabungGempa, tautanPeringatanNtb, uraiGempa, uraiPeringatan, uraiPrakiraan } from "../bersama/bmkg";
import { diDalam, jarakKm } from "../bersama/geo";

// Potongan respons asli BMKG tanggal 27 Desember 2026, dipendekkan.
const GEMPA = {
  Infogempa: {
    gempa: {
      Tanggal: "26 Des 2026", Jam: "04:52:21 WIB", DateTime: "2026-12-25T21:52:21+00:00", Coordinates: "0.97,119.82",
      Magnitude: "5.9", Kedalaman: "10 km", Wilayah: "Pusat gempa berada di laut 104 km Barat Laut Toli-Toli",
      Potensi: "Gempa ini dirasakan untuk diteruskan pada masyarakat", Dirasakan: "IV Toli-Toli, IV Dampelas",
    },
  },
};
const CAP = `<?xml version="1.0" ?><alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
  <identifier>2.49.0.1.360.0.2026.12.26.20.52.012</identifier><sent>2026-12-27T02:19:00+08:00</sent><status>Actual</status><msgType>Alert</msgType>
  <info><event>Hujan Lebat dan Petir</event><severity>Moderate</severity><effective>2026-12-27T02:20:00+08:00</effective><expires>2026-12-27T05:00:00+08:00</expires>
  <headline>Hujan Lebat disertai Petir di Nusa Tenggara Barat</headline>
  <description>Hujan lebat disertai petir akan terjadi pada 27 December 2026, 02:20 WITA di sebagian wilayah Nusa Tenggara Barat, khususnya di AMPENAN, BATU LAYAR, LABUAPI, LABUHAN BADAS, MATARAM, SANDUBAYA, SEKARBELA, SEKOTONG, SELAPARANG.
 Kondisi ini berpotensi menimbulkan dampak berupa jarak pandang berkurang, angin kencang, dan banjir lokal.</description>
  <area><areaDesc>Nusa Tenggara Barat</areaDesc><polygon>-8.720,115.918 -8.721,115.915 -8.714,115.914 -8.720,115.918</polygon></area></info></alert>`;

const nama = (kode: string[]) => kode.map((k) => KECAMATAN.find((d) => d.kode === k)!.nama).sort();

describe("gempa BMKG", () => {
  it("memakai DateTime UTC, bukan jam WIB, dan membaca lintang lebih dulu", () => {
    const [g] = uraiGempa(GEMPA);
    expect(g).toMatchObject({ waktu: "2026-12-25T21:52:21.000Z", lintang: 0.97, bujur: 119.82, magnitudo: 5.9, kedalamanKm: 10 });
    expect(g!.jarakKm).toBeGreaterThan(1080);
    expect(g!.jarakKm).toBeLessThan(1160);
  });

  it("menggabungkan gempa yang sama dari dua daftar", () => {
    const terbaru = uraiGempa(GEMPA);
    const { Potensi: _, ...tanpaPotensi } = GEMPA.Infogempa.gempa;
    const gabungan = gabungGempa(uraiGempa({ Infogempa: { gempa: [tanpaPotensi] } }), terbaru);
    expect(gabungan).toHaveLength(1);
    expect(gabungan[0]!.potensi).toMatch(/dirasakan/);
  });

  it("menolak bentuk data yang berubah, bukan mengembalikan daftar kosong", () => {
    expect(() => uraiGempa({ gempa: [] })).toThrow(/berubah/);
  });
});

describe("peringatan dini BMKG", () => {
  it("hanya mengambil tautan Nusa Tenggara Barat", () => {
    const butir = (judul: string, berkas: string) => `<item><title>${judul}</title><link>https://www.bmkg.go.id/alerts/nowcast/id/${berkas}</link></item>`;
    const rss = `<rss><channel>${butir("Hujan Lebat di Banten", "CBT.xml")}${butir("Hujan Lebat di Nusa Tenggara Barat", "CNB.xml")}</channel></rss>`;
    expect(tautanPeringatanNtb(rss)).toEqual(["https://www.bmkg.go.id/alerts/nowcast/id/CNB.xml"]);
    expect(() => tautanPeringatanNtb("<html>galat</html>")).toThrow(/berubah/);
  });

  it("mencocokkan kecamatan Lombok dan mengabaikan kecamatan di Sumbawa", () => {
    const p = uraiPeringatan(CAP, "https://contoh")!;
    expect(nama(p.kecamatan)).toEqual(["Ampenan", "Batu Layar", "Labuapi", "Mataram", "Sandubaya", "Sekarbela", "Sekotong", "Selaparang"]);
    expect(p.berlaku).toBe("2026-12-26T18:20:00.000Z");
    expect(p.habis).toBe("2026-12-26T21:00:00.000Z");
    expect(p.poligon[0]![0]).toEqual([115.918, -8.72]);
  });

  it("tidak menganggap Praya kena saat yang disebut Praya Barat", () => {
    const p = uraiPeringatan(CAP.replace(/khususnya di [^.]+\./, "khususnya di PRAYA BARAT dan KOPANG."), "https://contoh")!;
    expect(nama(p.kecamatan)).toEqual(["Kopang", "Praya Barat"]);
  });

  it("mengabaikan pembatalan dan pesan latihan", () => {
    expect(uraiPeringatan(CAP.replace("<msgType>Alert", "<msgType>Cancel"), "")).toBeNull();
    expect(uraiPeringatan(CAP.replace("<status>Actual", "<status>Exercise"), "")).toBeNull();
  });
});

describe("prakiraan BMKG", () => {
  const isi = {
    data: [{ cuaca: [[{ datetime: "2026-12-26T23:00:00Z", t: 25, weather: 3, weather_desc: "Berawan", hu: 97, ws: 9.5, wd: "N", tcc: 98, analysis_date: "2026-12-26T12:00:00" }], [{ datetime: "2026-12-26T20:00:00Z", t: null, weather: 61, weather_desc: "Hujan Ringan" }]] }],
  };

  it("mengurutkan langkah dan membiarkan nilai yang tidak ada tetap kosong", () => {
    const { analisis, langkah } = uraiPrakiraan(isi);
    expect(analisis).toBe("2026-12-26T12:00:00.000Z");
    expect(langkah[0]).toEqual([Date.parse("2026-12-26T20:00:00Z"), null, 61, "Hujan Ringan", null, null, null, null]);
    expect(langkah[1]![1]).toBe(25);
  });
});

describe("wilayah", () => {
  it("memuat 54 kecamatan di lima kabupaten dan kota, semuanya punya desa wakil di kecamatan yang sama", () => {
    expect(KECAMATAN).toHaveLength(54);
    expect(new Set(KECAMATAN.map((k) => k.kabupaten)).size).toBe(5);
    for (const k of KECAMATAN) expect(k.wakil?.desa.startsWith(k.kode)).toBe(true);
  });

  it("menghitung jarak dan titik di dalam poligon", () => {
    expect(jarakKm([116.1, -8.58], [116.46, -8.41])).toBeCloseTo(43.8, 0);
    const kotak: [number, number][] = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];
    expect(diDalam([1, 1], kotak)).toBe(true);
    expect(diDalam([3, 1], kotak)).toBe(false);
  });
});
