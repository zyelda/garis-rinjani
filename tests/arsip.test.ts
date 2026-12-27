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

const seri = (kolom: string[], titik: number) => Array.from({ length: titik }, () => ({ hourly: { time: [1798243200], ...Object.fromEntries(kolom.map((k) => [k, [1]])) } }));
const firms = "latitude,longitude,acq_date,acq_time,confidence,frp\n-8.5,116.3,2026-12-27,0310,h,4.5";
function lingkungan(url: string): Response {
  if (url.includes("marine-api")) return Response.json(seri(["wave_height", "wave_direction", "wave_period"], 8));
  if (url.includes("air-quality")) return Response.json(seri(["pm2_5"], 5));
  if (url.includes("open-meteo")) return Response.json(seri(["wind_speed_10m", "wind_direction_10m", "wind_gusts_10m"], 8));
  if (url.includes("MODIS")) return new Response("Invalid", { status: 500 });
  return new Response(url.includes("NOAA21") ? firms : firms.split("\n")[0]);
}
async function catat(arsip: Arsip, kunci?: string): Promise<string[]> {
  const diminta: string[] = [];
  const selesai = arsip.catat(async (url) => {
    diminta.push(url);
    return url.includes("bmkg") ? new Response("", { status: 429 }) : lingkungan(url);
  }, kunci);
  await vi.runAllTimersAsync();
  await selesai;
  return diminta.filter((u) => !u.includes("bmkg"));
}

it("tetap menyimpan ombak, udara, dan titik panas saat BMKG menolak", async () => {
  const arsip = buatArsip();
  expect(await catat(arsip, "KUNCI-TES")).toHaveLength(7);
  expect(JSON.parse(arsip.salinan("laut")!)).toMatchObject({ status: "terbaru", data: { gili: { ombak: [1], angin: [1] } } });
  expect(JSON.parse(arsip.salinan("udara")!).data.selatan.pm25).toEqual([1]);
  expect(arsip.panas().data).toEqual([{ waktu: "2026-12-27T03:10:00.000Z", bujur: 116.3, lintang: -8.5, satelit: "NOAA-21", keyakinan: "tinggi", dayaMw: 4.5 }]);
  expect(JSON.stringify(arsip.catatan())).not.toContain("KUNCI-TES");
  expect(arsip.catatan().kendala?.some((k) => /Terra dan Aqua/.test(k))).toBe(true);
  // Data model tidak diminta lagi sebelum waktunya.
  expect(await catat(arsip, "KUNCI-TES")).toEqual([]);
});

it("tanpa key FIRMS, titik panas gagal dengan sebab yang jelas dan yang lain tetap jalan", async () => {
  const arsip = buatArsip();
  expect((await catat(arsip)).some((u) => u.includes("firms"))).toBe(false);
  expect(arsip.panas()).toMatchObject({ status: "gagal", diambilPada: null, data: [] });
  expect(arsip.catatan().kendala?.join()).toContain("key FIRMS belum dipasang");
  expect(arsip.salinan("laut")).not.toBeNull();
});
