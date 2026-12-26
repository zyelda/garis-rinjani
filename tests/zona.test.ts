import { describe, expect, it } from "vitest";
import kecamatan from "../bersama/kecamatan.json";
import { diDalam } from "../bersama/geo";
import { cahayaUntuk, warnaLaut } from "../src/matahari";
import { ZONA, letakUbin } from "../src/zona";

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
  it("membedakan ubin di dalam, di tepi, dan di luar", () => {
    expect(letakUbin("citra", ...ubin(116.457, -8.411, 12))).toBe("dalam");
    expect(letakUbin("medan", ...ubin(116.457, -8.411, 12))).toBe("dalam");
    expect(letakUbin("citra", ...ubin(116.3, -8.6, 7))).toBe("tepi");
    expect(letakUbin("citra", ...ubin(115.54, -8.73, 12))).toBe("luar");
    expect(letakUbin("medan", ...ubin(116.86, -8.9, 11))).toBe("luar");
  });
});

describe("warna laut", () => {
  it("mengikuti terang citra dari siang ke malam", () => {
    const terang = (h: number) => warnaLaut(cahayaUntuk(h)).match(/\d+/g)!.map(Number).reduce((a, b) => a + b);
    expect(terang(60)).toBeGreaterThan(terang(-30));
  });
});
