import { describe, expect, it } from "vitest";
import { alamatPotongan, alphaAwan, citraSebelum, kecerahanAwan, nyalaLampu, uraiDomain } from "../src/gibs";

const domain = "<x><Domain>2026-12-26/2026-12-26T02:30:00Z/PT10M,2026-12-26T02:50:00Z/2026-12-26T14:30:00Z/PT10M</Domain></x>";
const t = (jam: string) => Date.parse(`2026-12-26T${jam}:00Z`);

describe("daftar waktu NASA GIBS", () => {
  const daftar = uraiDomain(domain);
  it("memilih citra terakhir sebelum jam yang diminta", () => {
    expect(citraSebelum(daftar, t("01:27"))).toBe(t("01:20"));
    expect(citraSebelum(daftar, t("23:00"))).toBe(t("14:30"));
  });
  it("melewati jam 02.40 yang memang tidak difoto", () => {
    expect(citraSebelum(daftar, t("02:45"))).toBe(t("02:30"));
    expect(citraSebelum(daftar, t("02:50"))).toBe(t("02:50"));
  });
  it("tidak mengarang citra sebelum daftar dimulai", () => {
    expect(citraSebelum(daftar, t("00:00") - 1)).toBeNull();
    expect(citraSebelum(uraiDomain("<Domain></Domain>"), t("01:00"))).toBeNull();
    expect(() => uraiDomain("<html>")).toThrow(/berubah/);
  });
  it("membaca daftar harian untuk cahaya malam", () => {
    const harian = uraiDomain("<Domain>2026-12-20/2026-12-25/P1D</Domain>");
    expect(new Date(citraSebelum(harian, t("09:00"))!).toISOString()).toBe("2026-12-25T00:00:00.000Z");
  });
  it("meminta potongan persis di jam citranya", () => {
    const alamat = alamatPotongan("Lapisan", t("02:30"), [113.9, -10.6, 118.7, -6.6], 218, 184);
    expect(alamat).toContain("TIME=2026-12-26T02:30:00Z");
    expect(alamat).toContain("WIDTH=218&HEIGHT=184");
  });
});

describe("kecerahan awan", () => {
  it("naik terus dari hangat ke dingin mengikuti urutan warna aslinya", () => {
    const urutan: [number, number, number][] = [[110, 110, 110], [150, 150, 150], [197, 197, 197], [0, 255, 255], [0, 128, 185], [0, 0, 115], [0, 85, 77], [0, 255, 0], [128, 255, 0], [255, 255, 0], [255, 102, 0], [255, 0, 0], [128, 0, 0], [26, 0, 0], [20, 20, 20]];
    const nilai = urutan.map((w) => kecerahanAwan(...w));
    for (let i = 1; i < nilai.length; i++) expect(nilai[i], String(urutan[i])).toBeGreaterThan(nilai[i - 1]!);
  });
  it("tidak menggambar laut, darat, dan puncak Rinjani sebagai awan", () => {
    for (const abu of [100, 119, 137]) expect(alphaAwan(abu)).toBe(0);
    expect(alphaAwan(255)).toBe(1);
  });
});

it("lampu kota padam saat matahari di atas ufuk dan penuh setelah senja", () => {
  expect([10, 0, -8, -20].map(nyalaLampu)).toEqual([0, 0, 1, 1]);
  expect(nyalaLampu(-4)).toBeCloseTo(0.5);
});
