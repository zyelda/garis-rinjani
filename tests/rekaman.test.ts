import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ambilRekaman } from "../src/data";

const KEMARIN = Date.parse("2026-12-26T00:00:00+08:00");
const permintaan = vi.fn(async (_alamat: string) => new Response(JSON.stringify({ hari: "2026-12-26", slot: [] })));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", permintaan);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("rekaman yang diambil sebelum harinya selesai diminta lagi, yang sudah lengkap tidak", async () => {
  vi.setSystemTime("2026-12-26T23:58:00+08:00");
  await ambilRekaman(KEMARIN);
  vi.setSystemTime("2026-12-27T00:01:00+08:00");
  await ambilRekaman(KEMARIN);
  expect(permintaan).toHaveBeenCalledTimes(1);

  vi.setSystemTime("2026-12-27T00:04:00+08:00");
  await ambilRekaman(KEMARIN);
  expect(permintaan).toHaveBeenCalledTimes(2);
  expect(permintaan.mock.lastCall![0]).toContain("/api/hari/2026-12-26");

  vi.setSystemTime("2026-12-27T15:00:00+08:00");
  await ambilRekaman(KEMARIN);
  expect(permintaan).toHaveBeenCalledTimes(2);
});
