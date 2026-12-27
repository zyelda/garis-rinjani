import { describe, expect, it } from "vitest";
import type { Pesawat } from "../bersama/tipe";
import { letakPada, lintasanBaru, posisiBasi } from "../src/lintasan";

const T = Date.parse("2026-12-27T04:30:00Z");
const pesawat = (detik: number, bujur: number, lintang = -8.6): Pesawat => ({ hex: "8a0001", panggilan: "TES1", tipe: null, bujur, lintang, ketinggianKaki: 3000, arah: 90, kecepatanKnot: 200, posisiPada: new Date(T + detik * 1000).toISOString() });

describe("gerak pesawat di antara dua posisi", () => {
  it("berjalan lurus dari posisi lama ke posisi baru, tidak pernah melewatinya", () => {
    const [a, b] = [pesawat(0, 116), pesawat(30, 116.2, -8.4)];
    const l = lintasanBaru([a.bujur, a.lintang], a, b, T)!;
    expect(l.lama).toBe(30_000);
    expect(letakPada(b, l, T)).toEqual([116, -8.6]);
    expect(letakPada(b, l, T + 15_000)[0]).toBeCloseTo(116.1);
    expect(letakPada(b, l, T + 15_000)[1]).toBeCloseTo(-8.5);
    for (const detik of [30, 45, 600]) {
      const [x, y] = letakPada(b, l, T + detik * 1000);
      expect(x).toBeCloseTo(116.2);
      expect(y).toBeCloseTo(-8.4);
    }
  });

  it("paling lama 60 detik walau jarak kedua datanya lebih jauh", () => {
    expect(lintasanBaru([116, -8.6], pesawat(0, 116), pesawat(300, 116.5), T)!.lama).toBe(60_000);
  });

  it("tidak bergerak kalau posisinya tidak lebih baru", () => {
    expect(lintasanBaru([116, -8.6], pesawat(30, 116), pesawat(30, 116.1), T)).toBeNull();
    expect(letakPada(pesawat(0, 116.1), undefined, T)).toEqual([116.1, -8.6]);
  });

  it("ditandai posisi terakhir setelah 60 detik tanpa kabar", () => {
    expect(posisiBasi(pesawat(0, 116), T + 60_000)).toBe(false);
    expect(posisiBasi(pesawat(0, 116), T + 60_001)).toBe(true);
  });
});
