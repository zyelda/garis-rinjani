import { describe, expect, it } from "vitest";
import { ZOOM_CITRA, ubinLombok } from "../bersama/lalin";
import { SATELIT, uraiOrbit, type Orbit } from "../bersama/orbit";
import { uraiSuhuLaut } from "../bersama/suhu-laut";
import CCTV from "../src/data/cctv.json";
import WARNA from "../src/data/warna-hujan.json";
import { alphaAwanSiang } from "../src/gibs";
import { KELAS_HUJAN, bacaKisi, mmDariWarna, pikselUbin } from "../src/hujan-satelit";
import { catatanTampilan, keadaanDekat } from "../src/keadaan-tampilan";
import { uraiLaporan } from "../src/laporan";
import { posisiMatahari } from "../src/matahari";
import { cariLintasan } from "../src/orbit";
import * as pustaka from "../src/satelit-js";
import contoh from "./orbit-contoh.json";

const orbit = contoh as unknown as Orbit[];

describe("satelit melintas", () => {
  const [iss] = orbit as [Orbit];
  const teks = `ISS (ZARYA)\r\n${iss.baris.join("\r\n")}\r\n`;
  it("membaca unsur orbit dan menolak yang rusak di jalan", () => {
    expect(uraiOrbit(teks, 25544)).toEqual(iss);
    expect(() => uraiOrbit(teks, 48274)).toThrow();
    expect(() => uraiOrbit(teks.replace(/\d(?=\r\n$)/, (n) => String((Number(n) + 1) % 10)), 25544)).toThrow(/rusak/);
    expect(() => uraiOrbit("No GP data found", 25544)).toThrow(/tidak terbaca/);
  });
  it("hanya menampilkan lintasan saat langit Lombok gelap dan satelitnya cukup tinggi", () => {
    const mulai = Date.parse(iss.epok);
    const semua = orbit.flatMap((o) => cariLintasan(pustaka, o, mulai, mulai + 5 * 86_400_000));
    expect(semua.length).toBeGreaterThan(2);
    for (const l of semua) {
      expect(l.puncak.tinggi).toBeGreaterThanOrEqual(20);
      expect(l.puncak.tinggi).toBeLessThanOrEqual(90);
      expect(l.titik.at(-1)!.waktu - l.titik[0]!.waktu).toBeLessThan(12 * 60_000);
      for (const t of l.titik) {
        expect(t.tinggi).toBeGreaterThanOrEqual(10);
        expect(posisiMatahari(new Date(t.waktu)).ketinggian).toBeLessThan(-6);
      }
    }
    expect(new Set(semua.map((l) => l.kunci)).size).toBe(semua.length);
    expect(orbit.map((o) => o.id).every((id) => SATELIT.some((s) => s.id === id))).toBe(true);
  });
});

describe("suhu laut", () => {
  const kolom = ["time", "latitude", "longitude", "CRW_SST", "CRW_SSTANOMALY", "CRW_DHW", "CRW_BAA_7D_MAX"];
  const tabel = (rows: unknown[][], columnNames = kolom) => ({ table: { columnNames, rows } });
  it("membuang kotak daratan dan menjaga yang nilainya kosong sebagian", () => {
    expect(uraiSuhuLaut(tabel([["2026-12-29T12:00:00Z", -8.325, 116.025, 30.284, 1.61, 9.6, 4], ["2026-12-29T12:00:00Z", -8.6, 116.3, null, null, null, null], ["2026-12-29T12:00:00Z", -8.9, 115.9, 29.9, null, null, null]]))).toEqual({
      hari: "2026-12-29",
      kotak: [[116.025, -8.325, 30.28, 1.61, 9.6, 4], [115.9, -8.9, 29.9, null, null, null]],
    });
  });
  it("menolak data kosong dan kolom yang berubah", () => {
    expect(() => uraiSuhuLaut(tabel([["2026-12-29", -8.6, 116.3, null, null, null, null]]))).toThrow(/kosong/);
    expect(() => uraiSuhuLaut(tabel([[1]], ["time"]))).toThrow(/berubah/);
    expect(() => uraiSuhuLaut({})).toThrow(/berubah/);
  });
});

describe("hujan satelit", () => {
  it("mengubah warna resmi menjadi mm per jam yang selalu naik", () => {
    const mm = (WARNA as number[]).map((w) => mmDariWarna(w >> 16, (w >> 8) & 255, w & 255)!);
    expect(mm[0]).toBeCloseTo(0.1);
    expect(mm.every((n, i) => i === 0 || n > mm[i - 1]!)).toBe(true);
    expect(mmDariWarna(1, 2, 3)).toBeNull();
    expect(KELAS_HUJAN.every((k, i) => i === 0 || k.mulai > KELAS_HUJAN[i - 1]!.mulai)).toBe(true);
  });
  it("membaca satu kotak basah tanpa menggeser letaknya, dan membedakan tidak hujan", () => {
    const d = new Uint8ClampedArray(256 * 256 * 4);
    expect(bacaKisi(d, 256)).toEqual([]);
    const [x, y] = pikselUbin(116.45, -8.45);
    const w = (WARNA as number[])[40]!;
    d.set([w >> 16, (w >> 8) & 255, w & 255, 255], (y * 256 + x) * 4);
    expect(bacaKisi(d, 256)).toEqual([[116.4, -8.5, expect.closeTo(1)]]);
    d.set([1, 2, 3, 255], (y * 256 + x) * 4);
    expect(() => bacaKisi(d, 256)).toThrow(/tidak dikenal/);
  });
});

describe("laporan warga", () => {
  const satu = (isi: object, letak = [116.3, -8.6]) => ({ geometry: { coordinates: letak }, properties: { pkey: 1, created_at: "2026-12-27T02:00:00Z", disaster_type: "flood", text: " Contoh ", ...isi } });
  const urai = (...features: unknown[]) => uraiLaporan({ result: { features } });
  it("hanya mengambil Lombok, terbaru di atas, dan jenis asing tetap terbaca", () => {
    const hasil = urai(satu({}), satu({ pkey: 2 }, [118.7, -8.5]), satu({ pkey: 3, created_at: "2026-12-27T03:00:00Z", disaster_type: "baru", text: "" }), { properties: {} });
    expect(hasil.map((l) => [l.id, l.jenis, l.teks])).toEqual([["3", "Bencana lain", null], ["1", "Banjir", "Contoh"]]);
  });
  it("membedakan kosong dari bentuk yang berubah", () => {
    expect(urai()).toEqual([]);
    expect(() => uraiLaporan({ statusCode: 500 })).toThrow(/berubah/);
  });
});

describe("tampilan peta", () => {
  it("citra dekat hanya untuk Lombok, dari zoom 14 sampai 18", () => {
    expect(ubinLombok([16, 53906, 34344], ZOOM_CITRA)).toBe(true);
    expect(ubinLombok([13, 6738, 4293], ZOOM_CITRA)).toBe(false);
    expect(ubinLombok([19, 431248, 274752], ZOOM_CITRA)).toBe(false);
    expect(ubinLombok([16, 1, 1], ZOOM_CITRA)).toBe(false);
  });
  it("menyebut sebabnya saat citra dekat tidak ada", () => {
    keadaanDekat.alasan = "jatah";
    expect(catatanTampilan("satelit")).toMatch(/Jatah/);
    expect(catatanTampilan("klasik")).not.toMatch(/Jatah/);
    keadaanDekat.alasan = null;
    expect(catatanTampilan("satelit")).not.toMatch(/Jatah|gagal/);
  });
  it("awan siang tidak menganggap laut cerah sebagai awan pada jam berapa pun", () => {
    for (const tinggi of [20, 45, 80]) {
      const sinar = Math.sin((tinggi * Math.PI) / 180);
      expect(alphaAwanSiang(40 * sinar, tinggi)).toBe(0);
      expect(alphaAwanSiang(230 * sinar, tinggi)).toBe(1);
    }
  });
});

it("kamera lalu lintas semuanya di Kota Mataram dan namanya tidak kembar", () => {
  expect(new Set(CCTV.map((k) => k.id)).size).toBe(CCTV.length);
  for (const k of CCTV) {
    expect(k.bujur).toBeGreaterThan(116.05);
    expect(k.bujur).toBeLessThan(116.17);
    expect(k.lintang).toBeGreaterThan(-8.64);
    expect(k.lintang).toBeLessThan(-8.53);
  }
});
