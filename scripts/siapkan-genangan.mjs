// Menyiapkan bahan lapisan potensi genangan: lahan landai tiap kecamatan (Mapterhorn) dan debit sungai
// yang tergolong tinggi di sana (GloFAS lewat Open-Meteo). Sekitar 9 menit, karena mengikuti jatah gratis per menit.
// Tambahkan kata "landai" untuk menyusun ulang bentuk lahannya saja.
import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { runnerImport } from "vite";

// Kemiringan 1,5 derajat berarti naik sekitar 2,6 m tiap 100 m.
const LANDAI_DERAJAT = 1.5;
// Di atas ini hanya ada Danau Segara Anak dan lereng Rinjani. Lembah Sembalun ada di sekitar 1.150 m.
const TINGGI_MAKS_M = 1500;
const batas = JSON.parse(readFileSync("public/data/kecamatan.json", "utf8"));
const browser = await chromium.launch({ channel: "chromium" });
const halaman = await browser.newPage();
await halaman.goto("https://tiles.mapterhorn.com/", { waitUntil: "commit" }).catch(() => {});
const hasil = await halaman.evaluate(
  async ([batas, LANDAI, TINGGI_MAKS]) => {
    const Z = 11, UKURAN = 512, SEL = 6;
    const [BARAT, TIMUR, UTARA, SELATAN] = [115.81, 116.76, -8.19, -8.98];
    const n = 2 ** Z * UKURAN;
    const px = (lon) => ((lon + 180) / 360) * n;
    const py = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
    const lon = (x) => (x / n) * 360 - 180;
    const lat = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
    const [x0, x1, y0, y1] = [Math.floor(px(BARAT)), Math.ceil(px(TIMUR)), Math.floor(py(UTARA)), Math.ceil(py(SELATAN))];
    const [lebar, tinggi] = [x1 - x0, y1 - y0];
    const buat = () => Object.assign(document.createElement("canvas"), { width: lebar, height: tinggi }).getContext("2d", { willReadFrequently: true });
    const dem = buat(), wilayah = buat();
    const tugas = [];
    for (let tx = Math.floor(x0 / UKURAN); tx * UKURAN < x1; tx++)
      for (let ty = Math.floor(y0 / UKURAN); ty * UKURAN < y1; ty++)
        tugas.push(fetch(`https://tiles.mapterhorn.com/${Z}/${tx}/${ty}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" })).then((g) => dem.drawImage(g, tx * UKURAN - x0, ty * UKURAN - y0)));
    await Promise.all(tugas);
    // Warna merah menyimpan nomor kecamatan. Piksel tepi yang tercampur dibuang lewat syarat alfa penuh.
    batas.features.forEach((f, i) => {
      wilayah.fillStyle = `rgb(${i + 1} 0 0)`;
      const bentuk = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      for (const poligon of bentuk) {
        wilayah.beginPath();
        for (const c of poligon) c.forEach(([a, b], j) => wilayah[j ? "lineTo" : "moveTo"](px(a) - x0, py(b) - y0));
        wilayah.fill("evenodd");
      }
    });
    const d = dem.getImageData(0, 0, lebar, tinggi).data, w = wilayah.getImageData(0, 0, lebar, tinggi).data;
    const m = new Float32Array(lebar * tinggi);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
    // Rata-rata 5x5 meredam atap dan pepohonan, yang di data ini ikut terbaca sebagai tanah.
    const halus = new Float32Array(m.length);
    for (let y = 2; y < tinggi - 2; y++) for (let x = 2; x < lebar - 2; x++) {
      let jumlah = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) jumlah += m[(y + b) * lebar + x + a];
      halus[y * lebar + x] = jumlah / 25;
    }
    const meterPiksel = (40_075_016.686 * Math.cos((-8.58 * Math.PI) / 180)) / n;
    const batasTan = Math.tan((LANDAI * Math.PI) / 180);
    const luas = batas.features.map(() => ({ semua: 0, landai: 0 }));
    // Bagian landai tiap kotak, 0 sampai 1. Batasnya nanti ditarik di nilai 0,5, supaya tepinya halus.
    const [kolom, baris] = [Math.floor(lebar / SEL), Math.floor(tinggi / SEL)];
    const mentah = new Float32Array(kolom * baris);
    for (let y = 0; y < baris; y++) for (let x = 0; x < kolom; x++) {
      const suara = new Map();
      let datar = 0;
      for (let b = 0; b < SEL; b++) for (let a = 0; a < SEL; a++) {
        const i = (y * SEL + b) * lebar + x * SEL + a;
        if (w[i * 4 + 3] !== 255 || halus[i] > TINGGI_MAKS) continue;
        const k = w[i * 4] - 1;
        suara.set(k, (suara.get(k) ?? 0) + 1);
        const gx = (halus[i + 1] - halus[i - 1]) / (2 * meterPiksel), gy = (halus[i + lebar] - halus[i - lebar]) / (2 * meterPiksel);
        if (Math.hypot(gx, gy) <= batasTan) datar++;
      }
      mentah[y * kolom + x] = datar / (SEL * SEL);
      const [k, banyak] = [...suara].sort((a, b) => b[1] - a[1])[0] ?? [-1, 0];
      if (!luas[k] || banyak < (SEL * SEL) / 2) continue;
      luas[k].semua++;
      if (datar >= (SEL * SEL) / 2) luas[k].landai++;
    }
    const nilai = mentah.slice();
    for (let y = 1; y < baris - 1; y++) for (let x = 1; x < kolom - 1; x++) {
      let jumlah = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) jumlah += mentah[(y + b) * kolom + x + a] * (a || b ? (a && b ? 1 : 2) : 4);
      nilai[y * kolom + x] = jumlah / 16;
    }
    const fitur = [];
    const letak = (x, y) => [lon((x + 0.5) * SEL + x0), lat((y + 0.5) * SEL + y0)];
    for (let y = 0; y < baris - 1; y++) for (let x = 0; x < kolom - 1; x++) {
      const sudut = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([a, b]) => ({ a, b, n: nilai[b * kolom + a] }));
      const cincin = sudut.flatMap((p, i) => {
        const q = sudut[(i + 1) % 4];
        const t = (0.5 - p.n) / (q.n - p.n);
        return [...(p.n >= 0.5 ? [letak(p.a, p.b)] : []), ...(p.n >= 0.5 !== q.n >= 0.5 ? [letak(p.a + (q.a - p.a) * t, p.b + (q.b - p.b) * t)] : [])];
      });
      if (cincin.length >= 3) fitur.push({ type: "Feature", properties: { landai: 1 }, geometry: { type: "Polygon", coordinates: [[...cincin, cincin[0]]] } });
    }
    return { fitur, luas, sel: SEL * meterPiksel };
  },
  [batas, LANDAI_DERAJAT, TINGGI_MAKS_M],
);
await browser.close();

const folder = mkdtempSync(join(tmpdir(), "landai-"));
const [sel, satu, rapi] = ["sel.json", "satu.json", "rapi.json"].map((nama) => join(folder, nama));
writeFileSync(sel, JSON.stringify({ type: "FeatureCollection", features: hasil.fitur }));
const mapshaper = (perintah) => execSync(`npx --yes mapshaper@0.8.32 ${perintah}`, { stdio: "inherit" });
mapshaper(`"${sel}" -dissolve landai -clean gap-fill-area=0.4km2 -filter-islands min-area=0.6km2 -simplify weighted interval=180 keep-shapes -o "${satu}" format=geojson`);
mapshaper(`-i "${satu}" public/data/kecamatan.json combine-files -union name=gabung -filter "Boolean(landai && kode)" -dissolve kode -filter-islands min-area=0.1km2 remove-empty -o "${rapi}" format=geojson precision=0.0003`);
const landai = JSON.parse(readFileSync(rapi, "utf8"));
rmSync(folder, { recursive: true });
writeFileSync("public/data/landai.json", JSON.stringify(landai));
console.log(`${landai.features.length} kecamatan punya lahan landai, sisi sel ${Math.round(hasil.sel)} m`);

const persenLandai = (kode) => {
  const { landai: datar, semua } = hasil.luas[batas.features.findIndex((f) => f.properties.kode === kode)];
  return Math.round((datar / Math.max(1, semua)) * 100);
};
if (process.argv[2] === "landai") {
  const lama = JSON.parse(readFileSync("bersama/genangan.json", "utf8"));
  for (const kode of Object.keys(lama)) lama[kode].landai = persenLandai(kode);
  writeFileSync("bersama/genangan.json", `${JSON.stringify(lama)}\n`);
  process.exit();
}

const LANGKAH = 0.05;
const JEDA_MS = 55_000;
const tunggu = (ms) => new Promise((lanjut) => setTimeout(lanjut, ms));
async function debit(titik, rentang) {
  const url = `https://flood-api.open-meteo.com/v1/flood?latitude=${titik.map((t) => t[1])}&longitude=${titik.map((t) => t[0])}&daily=river_discharge&${rentang}`;
  const respons = await fetch(url, { headers: { "User-Agent": "peta-nonkomersial/0.1" } });
  if (!respons.ok) throw new Error(`Debit menjawab HTTP ${respons.status}: ${(await respons.text()).slice(0, 200)}`);
  const isi = await respons.json();
  return (Array.isArray(isi) ? isi : [isi]).map((d) => d.daily.river_discharge.filter((n) => n !== null));
}

const kisi = [];
for (let lat = -8.225; lat > -8.95; lat -= LANGKAH) for (let lon = 115.825; lon < 116.75; lon += LANGKAH) kisi.push([Number(lon.toFixed(3)), Number(lat.toFixed(3))]);
const rata = [];
for (let i = 0; i < kisi.length; i += 95) rata.push(...(await debit(kisi.slice(i, i + 95), "past_days=13&forecast_days=1")).map((d) => (d.length ? d.reduce((a, b) => a + b, 0) / d.length : null)));

const { diDalam } = (await runnerImport("./bersama/geo.ts")).module;
const daftar = JSON.parse(readFileSync("bersama/kecamatan.json", "utf8"));
// Yang dipilih kotak model berdebit terbesar yang menyentuh kecamatannya, karena di sanalah sungai utamanya.
const sungai = daftar.map((k) => {
  const g = batas.features.find((f) => f.properties.kode === k.kode).geometry;
  const bentuk = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  const kena = ([lon, lat]) => [0, 1, 2, 3, 4].flatMap((a) => [0, 1, 2, 3, 4].map((b) => [lon - 0.02 + a / 100, lat - 0.02 + b / 100])).filter((t) => bentuk.some((p) => diDalam(t, p[0]))).length;
  const calon = kisi.map((t, i) => ({ t, q: rata[i] })).filter((c) => c.q !== null);
  const menyentuh = calon.filter((c) => Math.abs(c.t[0] - k.lon) < 0.3 && Math.abs(c.t[1] - k.lat) < 0.3 && kena(c.t) >= 5);
  const jarak = (c) => Math.hypot(c.t[0] - k.lon, c.t[1] - k.lat);
  return (menyentuh.length ? menyentuh.reduce((a, b) => (b.q > a.q ? b : a)) : calon.reduce((a, b) => (jarak(b) < jarak(a) ? b : a))).t;
});
const unik = [...new Map(sungai.map((t) => [String(t), t])).values()];
const batasTinggi = new Map();
for (let i = 0; i < unik.length; i += 6) {
  await tunggu(JEDA_MS);
  const bagian = unik.slice(i, i + 6);
  (await debit(bagian, "start_date=2023-01-01&end_date=2025-12-31")).forEach((d, j) => {
    const urut = d.sort((a, b) => a - b);
    batasTinggi.set(String(bagian[j]), [0.9, 0.98].map((p) => Number(urut[Math.floor(p * (urut.length - 1))].toPrecision(3))));
  });
  console.log(`debit ${Math.min(i + 6, unik.length)} dari ${unik.length}`);
}
const isi = Object.fromEntries(
  daftar.map((k, i) => [k.kode, { landai: persenLandai(k.kode), sungai: sungai[i], tinggi: batasTinggi.get(String(sungai[i])) }]),
);
writeFileSync("bersama/genangan.json", `${JSON.stringify(isi)}\n`);
console.log(`${unik.length} kotak sungai ditulis ke bersama/genangan.json`);
