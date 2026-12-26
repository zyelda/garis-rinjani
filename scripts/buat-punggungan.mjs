// Menghitung garis langit Lombok: titik tertinggi di tiap bujur, dari barat ke timur.
// Data elevasi: Mapterhorn. Dekode WebP memakai browser Playwright supaya tidak menambah dependensi.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const batas = JSON.parse(readFileSync("public/data/kecamatan.json", "utf8"));
const browser = await chromium.launch({ channel: "chromium" });
const halaman = await browser.newPage();
await halaman.goto("https://tiles.mapterhorn.com/", { waitUntil: "commit" }).catch(() => {});
const hasil = await halaman.evaluate(async (batas) => {
  const Z = 10, UKURAN = 512, KOLOM = 240;
  const BARAT = 115.82, TIMUR = 116.74, UTARA = -8.2, SELATAN = -8.97;
  const n = 2 ** Z * UKURAN;
  const px = (lon) => ((lon + 180) / 360) * n;
  const py = (lat) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n; };
  const [x0, x1, y0, y1] = [Math.floor(px(BARAT)), Math.ceil(px(TIMUR)), Math.floor(py(UTARA)), Math.ceil(py(SELATAN))];
  const buat = () => { const k = document.createElement("canvas"); k.width = x1 - x0; k.height = y1 - y0; return k.getContext("2d", { willReadFrequently: true }); };
  const dem = buat(), topeng = buat();
  const tugas = [];
  for (let tx = Math.floor(x0 / UKURAN); tx * UKURAN < x1; tx++)
    for (let ty = Math.floor(y0 / UKURAN); ty * UKURAN < y1; ty++)
      tugas.push(fetch(`https://tiles.mapterhorn.com/${Z}/${tx}/${ty}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" })).then((g) => dem.drawImage(g, tx * UKURAN - x0, ty * UKURAN - y0)));
  await Promise.all(tugas);
  topeng.fillStyle = "#fff";
  for (const f of batas.features) for (const poligon of f.geometry.coordinates) {
    topeng.beginPath();
    for (const c of poligon) c.forEach(([lon, lat], i) => topeng[i ? "lineTo" : "moveTo"](px(lon) - x0, py(lat) - y0));
    topeng.fill("evenodd");
  }
  const lebar = x1 - x0, tinggi = y1 - y0;
  const d = dem.getImageData(0, 0, lebar, tinggi).data, t = topeng.getImageData(0, 0, lebar, tinggi).data;
  const kolom = new Array(KOLOM).fill(0);
  let puncak = { m: 0 };
  for (let y = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++) {
    const i = (y * lebar + x) * 4;
    if (t[i + 3] < 128) continue;
    const m = d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
    const k = Math.min(KOLOM - 1, Math.floor((x / lebar) * KOLOM));
    if (m > kolom[k]) kolom[k] = Math.round(m);
    if (m > puncak.m) puncak = { m: Math.round(m), lon: ((x + x0) / n) * 360 - 180 };
  }
  return { kolom, puncak, ubin: tugas.length };
}, batas);
await browser.close();
if (hasil.puncak.m < 3600 || hasil.puncak.m > 3800) throw new Error(`Puncak tidak masuk akal: ${hasil.puncak.m} m`);
writeFileSync("src/data/punggungan.json", `${JSON.stringify(hasil.kolom)}\n`);
console.log(`${hasil.ubin} ubin, puncak ${hasil.puncak.m} m di ${hasil.puncak.lon.toFixed(3)} BT, kolom tanpa daratan: ${hasil.kolom.filter((m) => !m).length}`);
