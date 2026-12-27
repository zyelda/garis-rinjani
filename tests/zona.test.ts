import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import kecamatan from "../bersama/kecamatan.json";
import { diDalam } from "../bersama/geo";
import { cahayaUntuk, warnaLaut } from "../src/matahari";
import { BATAS_ZONA, UBIN_SENDIRI, ZONA, bidangLombok, letakUbin } from "../src/zona";

const ubin = (lon: number, lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return [z, Math.floor(((lon + 180) / 360) * 2 ** z), Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * 2 ** z)] as const;
};

describe("zona Lombok", () => {
  it("memuat semua kecamatan dan gili, tanpa pulau tetangga", () => {
    for (const k of kecamatan) expect(diDalam([k.lon, k.lat], ZONA), k.nama).toBe(true);
    const gili = { trawangan: [116.038, -8.35], gede: [115.93, -8.74], sulat: [116.71, -8.31] };
    for (const [nama, letak] of Object.entries(gili)) expect(diDalam(letak as [number, number], ZONA), nama).toBe(true);
    const tetangga = { "Nusa Penida": [115.54, -8.73], Amed: [115.66, -8.34], "Poto Tano": [116.8, -8.53], Benete: [116.75, -8.9] };
    for (const [nama, letak] of Object.entries(tetangga)) expect(diDalam(letak as [number, number], ZONA), nama).toBe(false);
  });
  it("membuang bidang peringatan di pulau tetangga", () => {
    const kotak = ([x, y]: [number, number]): [number, number][] => [[x, y], [x + 0.02, y], [x + 0.02, y + 0.02], [x, y]];
    const lombok = kecamatan.map((k) => kotak([k.lon, k.lat]));
    const sumbawa = ([[116.8, -8.53], [116.75, -8.92], [117.4, -8.5], [115.54, -8.73]] as [number, number][]).map(kotak);
    expect(bidangLombok([...lombok, ...sumbawa])).toEqual(lombok);
  });
  it("membedakan ubin di dalam, di tepi, dan di luar", () => {
    expect(letakUbin("citra", ...ubin(116.457, -8.411, 12))).toBe("dalam");
    expect(letakUbin("medan", ...ubin(116.457, -8.411, 12))).toBe("dalam");
    expect(letakUbin("citra", ...ubin(116.3, -8.6, 7))).toBe("tepi");
    expect(letakUbin("citra", ...ubin(115.54, -8.73, 12))).toBe("luar");
    expect(letakUbin("medan", ...ubin(116.86, -8.9, 11))).toBe("luar");
  });
  it("punya semua ubin citra simpanan, supaya peta tidak berlubang", () => {
    const [barat, selatan, timur, utara] = BATAS_ZONA;
    const hilang: string[] = [];
    for (let z = UBIN_SENDIRI.min; z <= UBIN_SENDIRI.maks; z++) {
      const [, x0, y0] = ubin(barat, utara, z);
      const [, x1, y1] = ubin(timur, selatan, z);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (letakUbin("citra", z, x, y) !== "luar" && !existsSync(`public/citra/2024/${z}/${x}/${y}.jpg`)) hilang.push(`${z}/${x}/${y}`);
    }
    expect(hilang).toEqual([]);
  });
});

describe("warna laut", () => {
  it("mengikuti terang citra dari siang ke malam", () => {
    const terang = (h: number) => warnaLaut(cahayaUntuk(h)).match(/\d+/g)!.map(Number).reduce((a, b) => a + b);
    expect(terang(60)).toBeGreaterThan(terang(-30));
  });
});
