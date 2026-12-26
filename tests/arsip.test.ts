import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Arsip } from "../worker/arsip";

const cuaca = { data: [{ cuaca: [[{ datetime: "2026-12-27T04:00:00Z", t: 29, weather: 3, weather_desc: "Berawan", hu: 77, ws: 9, wd: "W", tcc: 80, analysis_date: "2026-12-26T12:00:00" }]] }] };

function buatArsip(): Arsip {
  const basis = new DatabaseSync(":memory:");
  const exec = (kueri: string, ...isi: SQLInputValue[]) => {
    if (kueri.trim().split(";").filter((k) => k.trim()).length > 1) {
      basis.exec(kueri);
      return { toArray: () => [] };
    }
    const baris = basis.prepare(kueri).all(...isi);
    return { toArray: () => baris };
  };
  return new Arsip({ exec } as unknown as SqlStorage);
}

async function putar(arsip: Arsip, jawab: (ke: number) => Response): Promise<number> {
  let ke = 0;
  const selesai = arsip.catat(async (url) => (url.includes("/publik/cuaca/") ? jawab(++ke) : new Response("rusak", { status: 500 })));
  await vi.runAllTimersAsync();
  await selesai;
  return ke;
}
const jumlah = (arsip: Arsip) => Object.keys(JSON.parse(arsip.prakiraan()).data).length;

beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-27T04:30:00Z") }));
afterEach(() => void vi.useRealTimers());

it("menyimpan yang berhasil, mencatat yang gagal, lalu melengkapinya di ronde berikutnya", async () => {
  const arsip = buatArsip();
  expect(await putar(arsip, (ke) => (ke <= 6 ? Response.json(cuaca) : new Response("", { status: 502 })))).toBe(18);
  expect(jumlah(arsip)).toBe(6);
  expect(arsip.catatan().kendala).toContain("prakiraan: 12 dari 18 belum terambil, Error: HTTP 502");

  for (let ronde = 0; ronde < 3; ronde++) await putar(arsip, () => Response.json(cuaca));
  expect(jumlah(arsip)).toBe(54);
  expect(arsip.catatan().kendala?.some((k) => k.startsWith("prakiraan"))).toBe(false);
});

it("berhenti meminta begitu BMKG menolak karena terlalu sering", async () => {
  const arsip = buatArsip();
  expect(await putar(arsip, (ke) => (ke <= 2 ? Response.json(cuaca) : new Response("", { status: 429 })))).toBe(3);
  expect(jumlah(arsip)).toBe(2);
});
