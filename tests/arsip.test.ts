import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { KECAMATAN } from "../bersama/bmkg";
import { LAHAN } from "../bersama/genangan";
import type { Orbit } from "../bersama/orbit";
import type { CatatanArsip, RekamanHari } from "../bersama/tipe";
import { Arsip, HARI, awalHariWita } from "../worker/arsip";
import { Pergerakan } from "../worker/pergerakan";
import { basisData } from "./basis";
import orbit from "./orbit-contoh.json";

const cuaca = { data: [{ cuaca: [[{ datetime: "2026-12-27T04:00:00Z", t: 29, weather: 3, weather_desc: "Berawan", hu: 77, ws: 9, wd: "W", tcc: 80, analysis_date: "2026-12-26T12:00:00" }]] }] };

const buatArsip = () => new Arsip(basisData());

async function putar(arsip: Arsip, jawab: (ke: number) => Response): Promise<number> {
  let ke = 0;
  const selesai = arsip.catat(async (url) => (url.includes("/publik/cuaca/") ? jawab(++ke) : new Response("rusak", { status: 500 })));
  await vi.runAllTimersAsync();
  await selesai;
  return ke;
}
const catatan = (arsip: Arsip) => JSON.parse(arsip.catatan()) as CatatanArsip;
const jumlah = (arsip: Arsip) => Object.keys(JSON.parse(arsip.prakiraan()).data).length;

beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-27T04:30:00Z") }));
afterEach(() => void vi.useRealTimers());

it("menyimpan yang berhasil, mencatat yang gagal, lalu melengkapinya di ronde berikutnya", async () => {
  const arsip = buatArsip();
  expect(await putar(arsip, (ke) => (ke <= 6 ? Response.json(cuaca) : new Response("", { status: 502 })))).toBe(18);
  expect(jumlah(arsip)).toBe(6);
  expect(catatan(arsip).kendala).toContain("prakiraan: 12 dari 18 belum terambil, Error: HTTP 502");

  for (let ronde = 0; ronde < 3; ronde++) await putar(arsip, () => Response.json(cuaca));
  expect(jumlah(arsip)).toBe(54);
  expect(catatan(arsip).kendala?.some((k) => k.startsWith("prakiraan"))).toBe(false);
});

it("berhenti meminta begitu BMKG menolak karena terlalu sering", async () => {
  const arsip = buatArsip();
  expect(await putar(arsip, (ke) => (ke <= 2 ? Response.json(cuaca) : new Response("", { status: 429 })))).toBe(3);
  expect(jumlah(arsip)).toBe(2);
});

it("mencoba BMKG lagi di ronde yang sama, paling banyak tiga kali, dan jamnya tetap terekam", async () => {
  const ronde = async (menolak: number) => {
    const arsip = buatArsip();
    let gempa = 0;
    const selesai = arsip.catat(async (url) => {
      if (url.includes("gempa")) return ++gempa <= menolak ? new Response("", { status: 429 }) : Response.json({ Infogempa: { gempa: [] } });
      return url.includes("nowcast") ? new Response("<rss></rss>") : new Response("", { status: 500 });
    });
    await vi.runAllTimersAsync();
    await selesai;
    return { gempa, terekam: catatan(arsip).slotHariIni };
  };
  const jam = Date.now();
  // Gempa punya dua daftar, jadi percobaan yang berhasil memakai dua permintaan.
  expect(await ronde(1)).toEqual({ gempa: 3, terekam: [jam] });
  vi.setSystemTime(jam);
  expect(await ronde(99)).toEqual({ gempa: 3, terekam: [] });
});

const seri = (kolom: string[], titik: number) => Array.from({ length: titik }, () => ({ hourly: { time: [1798243200], ...Object.fromEntries(kolom.map((k) => [k, [1]])) } }));
const firms = "latitude,longitude,acq_date,acq_time,confidence,frp\n-8.5,116.3,2026-12-27,0310,h,4.5";
const laut = { table: { columnNames: ["time", "latitude", "longitude", "CRW_SST", "CRW_SSTANOMALY", "CRW_DHW", "CRW_BAA_7D_MAX"], rows: [["2026-12-26T12:00:00Z", -8.325, 116.025, 30, 1, 2, 1]] } };
function lingkungan(url: string): Response {
  if (url.includes("celestrak")) return new Response((orbit as unknown as Orbit[]).find((o) => url.includes(String(o.id)))!.baris.join("\r\n"));
  if (url.includes("erddap")) return Response.json(laut);
  if (url.includes("flood-api")) return Response.json(Array.from({ length: new Set(Object.values(LAHAN).map((l) => String(l.sungai))).size }, () => ({ daily: { time: ["2026-12-26", "2026-12-27", "2026-12-28"], river_discharge: [1, 2, 3] } })));
  if (url.includes("precipitation")) return Response.json(Array.from({ length: KECAMATAN.length }, () => ({ hourly: { time: Array.from({ length: 144 }, (_, i) => 1798156800 + i * 3600), precipitation: Array.from({ length: 144 }, () => 1) } })));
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

it("tetap menyimpan ombak, udara, titik panas, orbit, dan suhu laut saat BMKG menolak", async () => {
  const arsip = buatArsip();
  expect(await catat(arsip, "KUNCI-TES")).toHaveLength(13);
  expect(JSON.parse(arsip.salinan("orbit")!)).toMatchObject({ status: "terbaru", data: orbit });
  expect(JSON.parse(arsip.salinan("suhu-laut")!)).toMatchObject({ status: "terbaru", data: { hari: "2026-12-26", kotak: [[116.025, -8.325, 30, 1, 2, 1]] } });
  expect(JSON.parse(arsip.salinan("laut")!)).toMatchObject({ status: "terbaru", data: { gili: { ombak: [1], angin: [1] } } });
  expect(JSON.parse(arsip.salinan("udara")!).data.selatan.pm25).toEqual([1]);
  expect(arsip.panas().data).toEqual([{ waktu: "2026-12-27T03:10:00.000Z", bujur: 116.3, lintang: -8.5, satelit: "NOAA-21", keyakinan: "tinggi", dayaMw: 4.5 }]);
  expect(arsip.catatan()).not.toContain("KUNCI-TES");
  expect(catatan(arsip).kendala?.some((k) => /Terra dan Aqua/.test(k))).toBe(true);
  // Data model tidak diminta lagi sebelum waktunya.
  expect(await catat(arsip, "KUNCI-TES")).toEqual([]);
});

it("orbit yang baru didapat sebagian dicoba lagi lebih cepat, dan yang lama tidak hilang", async () => {
  const arsip = buatArsip();
  const ronde = async (menjawab: number[]) => {
    let diminta = 0;
    await arsip.catatOrbit(async (url) => {
      diminta++;
      if (!menjawab.some((id) => url.includes(String(id)))) throw new Error("TimeoutError");
      return lingkungan(url);
    });
    return { diminta, ada: (JSON.parse(arsip.salinan("orbit")).data as Orbit[]).map((o) => o.id) };
  };
  const mulai = Date.now();
  const majukan = (menit: number) => vi.setSystemTime(mulai + menit * 60_000);
  expect(await ronde([20580])).toEqual({ diminta: 3, ada: [20580] });
  majukan(120);
  expect(await ronde([25544])).toEqual({ diminta: 0, ada: [20580] });
  majukan(126);
  expect(await ronde([25544, 48274])).toEqual({ diminta: 3, ada: [25544, 48274, 20580] });
  majukan(126 + 300);
  expect((await ronde([])).diminta).toBe(0);
});

it("tanpa key FIRMS, titik panas gagal dengan sebab yang jelas dan yang lain tetap jalan", async () => {
  const arsip = buatArsip();
  expect((await catat(arsip)).some((u) => u.includes("firms"))).toBe(false);
  expect(arsip.panas()).toMatchObject({ status: "gagal", diambilPada: null, data: [] });
  expect(catatan(arsip).kendala?.join()).toContain("key FIRMS belum dipasang");
  expect(arsip.salinan("laut")).not.toBeNull();
});

const hari = (arsip: Arsip, sql: SqlStorage, waktu: string) => {
  const awal = awalHariWita(Date.parse(waktu));
  return JSON.parse(arsip.hari(awal, new Pergerakan(sql, arsip).hari(awal))) as RekamanHari;
};

it("menyimpan salinan model per hari, dan hari berikutnya tidak menimpanya", async () => {
  const sql = basisData();
  const arsip = new Arsip(sql);
  await catat(arsip);
  vi.setSystemTime(new Date("2026-12-28T04:30:00Z"));
  await catat(arsip);
  const kemarin = hari(arsip, sql, "2026-12-27T04:30:00Z");
  const kini = hari(arsip, sql, "2026-12-28T04:30:00Z");
  expect(kemarin.hari).toBe("2026-12-27");
  // Hujan dari sehari sebelumnya ikut, karena yang dihitung jumlah 24 jam. Batas akhirnya jam 24.00.
  expect(kemarin.genangan.hujan["52.71.01"]).toMatchObject({ mulai: Date.parse("2026-12-26T00:00:00+08:00") });
  expect(kemarin.genangan.hujan["52.71.01"]!.mm).toHaveLength(49);
  expect(kemarin.genangan.debit["52.71.01"]).toEqual({ "2026-12-27": 2 });
  expect(kini.genangan.debit["52.71.01"]).toEqual({ "2026-12-28": 3 });
});

it("hari tanpa rekaman dijawab kosong, tidak diisi dari hari lain", async () => {
  const sql = basisData();
  const arsip = new Arsip(sql);
  await putar(arsip, () => Response.json(cuaca));
  expect(hari(arsip, sql, "2026-12-20T04:00:00Z")).toEqual({ hari: "2026-12-20", slot: [], gempa: [], peringatan: [], prakiraan: {}, laut: {}, udara: {}, genangan: { hujan: {}, debit: {} }, panas: [], berita: [], penerbangan: [], jejak: [] });
  expect(Object.keys(hari(arsip, sql, "2026-12-27T04:00:00Z").prakiraan)).toHaveLength(18);
});

it("menghapus rekaman yang lewat 30 hari dan menghitung potongan terekam per hari", async () => {
  const sql = basisData();
  const arsip = new Arsip(sql);
  const awal = Date.now();
  for (const mundur of [31, 29, 1, 0]) {
    sql.exec("INSERT INTO slot VALUES (?), (?)", awal - mundur * HARI, awal - mundur * HARI - 3_600_000);
    sql.exec("INSERT INTO harian VALUES ('laut', ?, '{}')", new Date(awal - mundur * HARI).toISOString().slice(0, 10));
  }
  await putar(arsip, () => Response.json(cuaca));
  expect(catatan(arsip).terekam).toEqual({ "2026-11-28": 2, "2026-12-26": 2, "2026-12-27": 2 });
  expect(sql.exec<{ hari: string }>("SELECT hari FROM harian WHERE jenis = 'laut' ORDER BY hari").toArray().map((h) => h.hari)).toEqual(["2026-11-28", "2026-12-26", "2026-12-27"]);
});

it("membaca prakiraan lewat indeks waktu, supaya arsip 30 hari tidak disapu tiap permintaan", () => {
  const sql = basisData();
  new Arsip(sql);
  const rencana = sql.exec<{ detail: string }>("EXPLAIN QUERY PLAN SELECT * FROM langkah INDEXED BY langkah_waktu WHERE waktu >= 1 AND waktu < 2 ORDER BY kode, waktu").toArray();
  expect(rencana.map((r) => r.detail).join()).toMatch(/SEARCH langkah USING INDEX langkah_waktu/);
});
