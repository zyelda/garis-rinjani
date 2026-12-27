import { expect, it } from "vitest";
import { KOTA_LALIN, ringkasUbin, ubinDi, ubinLombok } from "../bersama/lalin";
import { ubinContoh } from "./ubin-contoh";

it("menghitung ruas per tingkat, dan memisahkan jalan yang ditutup", () => {
  const ubin = ubinContoh([{ tingkat: 0.2 }, { tingkat: 0.35 }, { tingkat: 0.5 }, { tingkat: 0.7 }, { tingkat: 0.8 }, { tingkat: 1 }, { tingkat: 0, tutup: true }]);
  expect(ringkasUbin("mataram", "Mataram", ubin)).toEqual({ id: "mataram", kota: "Mataram", ruas: 6, macet: 1, padat: 2, ramai: 1, tutup: 1 });
});

it("menerima ubin kosong dan mengabaikan lapisan lain", () => {
  expect(ringkasUbin("a", "A", new Uint8Array())).toMatchObject({ ruas: 0, tutup: 0 });
  expect(ringkasUbin("a", "A", ubinContoh([{ tingkat: 0.1 }], "Lain"))).toMatchObject({ ruas: 0 });
  expect(() => ringkasUbin("a", "A", ubinContoh([{ tingkat: 0.1 }]).subarray(0, 1))).toThrow("terpotong");
});

it("hanya mengizinkan ubin yang menyentuh Lombok", () => {
  expect(ubinDi(116.1165, -8.5833, 12)).toEqual([12, 3369, 2146]);
  for (const k of KOTA_LALIN) for (const z of [8, 10, 12]) expect(ubinLombok(ubinDi(k.lon, k.lat, z))).toBe(true);
  expect(ubinLombok(ubinDi(106.8, -6.2, 10))).toBe(false);
  expect(ubinLombok(ubinDi(116.1165, -8.5833, 13))).toBe(false);
  expect(ubinLombok(ubinDi(116.1165, -8.5833, 6))).toBe(false);
});
