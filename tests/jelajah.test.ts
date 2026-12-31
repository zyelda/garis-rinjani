import { gzipSync } from "node:zlib";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { KotakLaut } from "../bersama/suhu-laut";
import { bacaAlamat, tulisAlamat } from "../src/cerita";
import { dekatGili, lautSekitar } from "../src/jelajah/laut";
import { periksaManifest, type Dataset } from "../src/jelajah/manifest";
import { bukaPetak } from "../src/jelajah/petak";

const AKAR = "public/jelajah";
const manifest = periksaManifest(JSON.parse(readFileSync(`${AKAR}/manifest.json`, "utf8")));
const semua = Object.values(manifest.dataset) as Dataset[];
const isi = (folder: string, awal = ""): string[] => readdirSync(`${folder}/${awal}`, { withFileTypes: true }).flatMap((b) => (b.isDirectory() ? isi(folder, `${awal}${b.name}/`) : [`${awal}${b.name}`]));
const json = (d: Dataset, nama: string) => JSON.parse(readFileSync(`${AKAR}/${d.berkas}${nama}`, "utf8"));
const LOMBOK = [115.7, -9.05, 116.85, -8.1] as const;

describe("berkas Jelajah", () => {
  it.each(semua.map((d) => [d.id, d] as const))("%s: isinya sama dengan catatan di manifest", (_, d) => {
    const folder = `${AKAR}/${d.berkas}`;
    const berkas = isi(folder).sort((a, b) => (a < b ? -1 : 1));
    const sidik = createHash("sha256");
    let ukuran = 0;
    for (const b of berkas) {
      const data = readFileSync(folder + b);
      sidik.update(b).update(data);
      ukuran += data.length;
    }
    expect(sidik.digest("hex")).toBe(d.sha256);
    expect(ukuran).toBe(d.ukuranByte);
    if (d.petak) expect(berkas).toEqual(d.petak.map((p) => `${p}.bin`).sort((a, b) => (a < b ? -1 : 1)));
    expect(readdirSync(`${AKAR}/${d.id}`)).toEqual([d.versi]);
    const [barat, selatan, timur, utara] = d.bounds;
    expect(barat).toBeGreaterThanOrEqual(LOMBOK[0]);
    expect(selatan).toBeGreaterThanOrEqual(LOMBOK[1]);
    expect(timur).toBeLessThanOrEqual(LOMBOK[2]);
    expect(utara).toBeLessThanOrEqual(LOMBOK[3]);
  });
  it("muatan pertama tiap cerita di bawah 2 MB", () => {
    const { penduduk, gempa, citra } = manifest.dataset;
    expect(gzipSync(readFileSync(`${AKAR}/${penduduk!.berkas}heksagon.json`)).length).toBeLessThan(400_000);
    expect(gempa!.ukuranByte).toBeLessThan(100_000);
    for (const w of citra!.wilayah) {
      const [a, b] = [w.tanggal[0]!, w.tanggal.at(-1)!].map((t) => statSync(`${AKAR}/${citra!.berkas}${w.id}-${t.tanggal}.webp`).size);
      expect(a! + b!).toBeLessThan(1_100_000);
      for (const t of w.tanggal) expect(existsSync(`${AKAR}/${citra!.berkas}${w.id}-${t.tanggal}.webp`)).toBe(true);
    }
  });
  it("gempa utama tercatat 19.46 WITA dan urutannya menurut waktu", () => {
    const { rangkaian, sejarah } = json(manifest.dataset.gempa!, "gempa.json") as Record<string, [string, number, number, number, number, number][]>;
    const utama = rangkaian!.find((g) => g[2] === 6.9)!;
    expect(new Date(utama[1] + 8 * 3_600_000).toISOString().slice(0, 16)).toBe("2018-08-05T19:46");
    for (const daftar of [rangkaian!, sejarah!]) for (const [i, g] of daftar.entries()) {
      expect(typeof g[3]).toBe("number");
      if (i) expect(g[1]).toBeGreaterThanOrEqual(daftar[i - 1]![1]);
    }
  });
  it("hektare per kabupaten berjumlah sama dengan totalnya di tiap tahun", () => {
    const { hektare, hektareKabupaten } = manifest.dataset.hutan!;
    expect(hektare).toHaveLength(25);
    hektare.forEach((n, i) => expect(Math.abs(Object.values(hektareKabupaten).reduce((a, k) => a + k[i]!, 0) - n)).toBeLessThan(Math.max(2, n * 0.03)));
  });
  it("heksagon berisi urutan 0 sampai 100 dan persen yang masuk akal", () => {
    const { features } = json(manifest.dataset.penduduk!, "heksagon.json") as { features: { properties: Record<string, number> }[] };
    expect(features).toHaveLength((manifest.dataset.penduduk as unknown as { jumlah: number }).jumlah);
    for (const { properties: p } of features) for (const [k, n] of Object.entries(p)) if (!(n >= 0 && n <= 100)) throw new Error(`${k} ${n}`);
  });
  it("menolak manifest yang rusak", () => {
    expect(() => periksaManifest({})).toThrow();
    expect(() => periksaManifest({ dataset: { gempa: { ...manifest.dataset.gempa, atribusi: "" } } })).toThrow(/gempa/);
  });
});

describe("petak", () => {
  it("membuka yang terkompres dan membiarkan yang sudah dibuka server", async () => {
    const asli = new Uint8Array([26, 3, 1, 2, 3]);
    const kemas = new Uint8Array(gzipSync(asli));
    expect(new Uint8Array(await bukaPetak(kemas.buffer))).toEqual(asli);
    expect(new Uint8Array(await bukaPetak(asli.buffer))).toEqual(asli);
    expect((await bukaPetak(new ArrayBuffer(0))).byteLength).toBe(0);
  });
});

describe("alamat cerita", () => {
  it("terbaca kembali sama seperti yang ditulis", () => {
    const a = { id: "hutan" as const, bagian: "pohon", tahun: 2012, peta: [116.4, -8.4, 10.2] as [number, number, number] };
    expect(bacaAlamat(tulisAlamat(a))).toEqual(a);
    expect(bacaAlamat("#cerita=laut")).toEqual({ id: "laut" });
  });
  it("mengabaikan isi yang bukan miliknya", () => {
    for (const isi of ["", "#", "#cerita=", "#cerita=toString", "#peta=1,2,3"]) expect(bacaAlamat(isi)).toBeNull();
    expect(bacaAlamat("#cerita=kota&tahun=abc&peta=1,x,3")).toEqual({ id: "kota" });
  });
});

it("suhu Gili diambil dari kotak terdekat, dan Bali tidak ikut tampil", () => {
  const kotak: KotakLaut[] = [[116.025, -8.325, 30, 1, 2, 1], [116.5, -8.3, 29, 0, 0, 0], [115.5, -8.3, 28, 0, 0, 0]];
  expect(dekatGili(kotak)[2]).toBe(30);
  expect(lautSekitar(kotak)).toHaveLength(2);
});
