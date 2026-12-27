import { expect, it } from "vitest";
import { KECAMATAN } from "../bersama/bmkg";
import { LAHAN, alamatGenangan, hitungGenangan, hujanSehari, potongGenangan, uraiGenangan } from "../bersama/genangan";
import type { BahanGenangan } from "../bersama/tipe";

const JAM = 3_600_000;
const MULAI = Date.parse("2026-12-26T00:00:00+08:00");
const SIANG = new Date("2026-12-27T12:20:00+08:00");
const PRAYA_TIMUR = KECAMATAN.find((k) => k.nama === "Praya Timur")!.kode;
const CURAM = Object.keys(LAHAN).find((k) => LAHAN[k]!.landai < 5)!;

const bahan = (kode: string, mmPerJam: number, debit: number | null): BahanGenangan => ({
  hujan: { [kode]: { mulai: MULAI, mm: Array.from({ length: 49 }, () => mmPerJam) } },
  debit: { [kode]: { "2026-12-27": debit } },
});

it("menjumlah tepat 24 jam sampai jam yang dipilih", () => {
  const mm = Array.from({ length: 49 }, (_, i) => (i === 12 ? 1000 : i === 13 || i === 36 ? 5 : i === 37 ? 1000 : 0));
  expect(hujanSehari({ mulai: MULAI, mm }, SIANG.getTime())).toBe(10);
});

it("tidak menebak hujan kalau 24 jamnya tidak lengkap", () => {
  const deret = { mulai: MULAI, mm: Array.from({ length: 49 }, (_, i) => (i === 30 ? null : 1)) };
  expect(hujanSehari(deret, SIANG.getTime())).toBeNull();
  expect(hujanSehari(deret, MULAI + 5 * JAM)).toBeNull();
  expect(hujanSehari(deret, MULAI + 80 * JAM)).toBeNull();
  expect(hujanSehari(undefined, SIANG.getTime())).toBeNull();
});

it("menggabungkan hujan dan debit, dan lahan curam tidak pernah ditandai", () => {
  const [biasa, tinggi] = [LAHAN[PRAYA_TIMUR]!.tinggi[0] - 0.1, LAHAN[PRAYA_TIMUR]!.tinggi[1]];
  const nilai = (kode: string, mm: number, debit: number | null) => hitungGenangan(kode, bahan(kode, mm / 24, debit), SIANG)?.indikasi;
  expect(nilai(PRAYA_TIMUR, 12, biasa)).toBe(0);
  expect(nilai(PRAYA_TIMUR, 24, biasa)).toBe(1);
  expect(nilai(PRAYA_TIMUR, 24, null)).toBe(1);
  expect(nilai(PRAYA_TIMUR, 60, biasa)).toBe(2);
  expect(nilai(PRAYA_TIMUR, 60, tinggi)).toBe(3);
  expect(nilai(CURAM, 240, 1e6)).toBe(0);
  // Debit saja tanpa hujan setempat: di atas biasanya belum ditandai, jauh di atas biasanya ditandai kecil.
  expect(nilai(PRAYA_TIMUR, 2, LAHAN[PRAYA_TIMUR]!.tinggi[0])).toBe(0);
  expect(nilai(PRAYA_TIMUR, 2, tinggi)).toBe(1);
  expect(hitungGenangan(PRAYA_TIMUR, { hujan: {}, debit: {} }, SIANG)).toBeNull();
});

it("punya bahan untuk semua kecamatan, dan menolak jawaban yang bentuknya berubah", () => {
  expect(KECAMATAN.filter((k) => !LAHAN[k.kode]?.sungai || !(LAHAN[k.kode]!.tinggi[1] > LAHAN[k.kode]!.tinggi[0])).map((k) => k.nama)).toEqual([]);
  expect(alamatGenangan(KECAMATAN).hujan.split("latitude=")[1]!.split("&")[0]!.split(",")).toHaveLength(KECAMATAN.length);
  expect(() => uraiGenangan(KECAMATAN, { error: true }, [])).toThrow("hujan");
});

it("potongan arsip hanya memuat debit hari itu", () => {
  const isi = bahan(PRAYA_TIMUR, 1, 7);
  isi.debit[PRAYA_TIMUR]!["2026-12-28"] = 9;
  expect(potongGenangan(isi, Date.parse("2026-12-27T00:00:00+08:00")).debit[PRAYA_TIMUR]).toEqual({ "2026-12-27": 7 });
});
