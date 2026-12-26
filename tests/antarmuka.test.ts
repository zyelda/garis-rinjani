import { beforeEach, describe, expect, it } from "vitest";
import { cocok } from "../src/cari";
import { gempaDekat, keadaan, langkahPada, peringatanPada, statusData } from "../src/data";
import { cahayaUntuk, posisiBulan } from "../src/matahari";

const MENIT = 60_000;
const kini = Date.parse("2026-12-27T04:30:00Z");
const hasil = <T>(data: T, umurMenit: number) => ({ sumber: "tes", status: "terbaru" as const, diambilPada: new Date(kini - umurMenit * MENIT).toISOString(), berlakuPada: null, atribusi: "tes", data });

beforeEach(() => Object.assign(keadaan, { gempa: null, peringatan: null, prakiraan: null }));

describe("cari tempat", () => {
  const desa: Parameters<typeof cocok>[1] = [
    ["Batulayar", "52.01.14", 116.07, -8.4],
    ["Gili Indah", "52.08.05", 116.05, -8.35],
  ];
  it("menyamakan ejaan gabung dan pisah, dengan nama persis di urutan pertama", () => {
    for (const kata of ["batulayar", "Batu Layar", "BATU-LAYAR"]) expect(cocok(kata, desa).map((t) => t.nama)).toEqual(["Batu Layar", "Batulayar"]);
  });
  it("menunggu dua huruf dan jujur kalau tidak ada", () => {
    expect(cocok("b", desa)).toEqual([]);
    expect(cocok("Jakarta", desa)).toEqual([]);
  });
});

describe("data pada waktu terpilih", () => {
  it("memakai langkah prakiraan terdekat, paling jauh 90 menit", () => {
    const t = (jam: number) => kini + jam * 60 * MENIT;
    const langkah = [0, 3].map((jam) => [t(jam), 25 + jam, 3, "Berawan", 80, 10, "W", 90] as const);
    keadaan.prakiraan = hasil({ "52.71.02": { analisis: null, diambilPada: "", langkah: langkah.map((l) => [...l]) } }, 1) as never;
    expect(langkahPada("52.71.02", new Date(t(1)))?.[1]).toBe(25);
    expect(langkahPada("52.71.02", new Date(t(2)))?.[1]).toBe(28);
    expect(langkahPada("52.71.02", new Date(t(5)))).toBeNull();
    expect(langkahPada("52.01.01", new Date(t(0)))).toBeNull();
  });
  it("menyembunyikan peringatan di luar masa berlaku atau di luar Lombok", () => {
    const p = { id: "a", kecamatan: ["52.71.02"], berlaku: "2026-12-27T03:00:00Z", habis: "2026-12-27T07:00:00Z" };
    keadaan.peringatan = hasil([p, { ...p, id: "b", kecamatan: [] }], 1) as never;
    expect(peringatanPada(new Date(kini)).map((d) => d.id)).toEqual(["a"]);
    expect(peringatanPada(new Date("2026-12-27T07:00:00Z"))).toEqual([]);
  });
  it("hanya memuat gempa dalam 500 km", () => {
    keadaan.gempa = hasil([{ jarakKm: 500 }, { jarakKm: 501 }], 1) as never;
    expect(gempaDekat()).toHaveLength(1);
  });
  it("menilai status dari umur data", () => {
    expect(statusData("gempa", kini)).toBe("gagal");
    keadaan.gempa = hasil([], 9);
    expect(statusData("gempa", kini)).toBe("terbaru");
    keadaan.gempa = hasil([], 11);
    expect(statusData("gempa", kini)).toBe("terlambat");
  });
});

describe("cahaya bulan", () => {
  const purnama = { ketinggian: 60, terang: 1, fase: 0.5 };
  it("mengenali purnama 24 Desember 2026", () => {
    expect(posisiBulan(new Date("2026-12-24T01:30:00Z")).terang).toBeGreaterThan(0.99);
  });
  it("sedikit menerangi malam dan tidak mengubah siang", () => {
    const [gelap, terang] = [cahayaUntuk(-40), cahayaUntuk(-40, purnama)];
    expect(terang.terangCitra).toBeGreaterThan(gelap.terangCitra);
    expect(terang.terangCitra - gelap.terangCitra).toBeLessThanOrEqual(0.1);
    expect(cahayaUntuk(40, purnama)).toEqual(cahayaUntuk(40));
    expect(cahayaUntuk(-40, { ...purnama, ketinggian: -5 })).toEqual(gelap);
  });
});
