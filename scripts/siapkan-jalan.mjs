// Menyusun jaringan jalan Lombok untuk ilustrasi lampu malam: node scripts/siapkan-jalan.mjs
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { readFileSync, writeFileSync } from "node:fs";

const Z = 12;
const KELAS = { motorway: 0, trunk: 0, primary: 0, secondary: 1, tertiary: 2 };
// Satu satuan kira-kira 10 meter, cukup untuk cahaya beresolusi 500 meter.
const SATUAN = 1e4;
const zona = JSON.parse(readFileSync("src/data/zona.json", "utf8"));
const kolom = (lon) => Math.floor(((lon + 180) / 360) * 2 ** Z);
const lajur = (lat) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z);
const lon = zona.map((t) => t[0]);
const lat = zona.map((t) => t[1]);

const { tiles } = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const ubin = [];
for (let x = kolom(Math.min(...lon)); x <= kolom(Math.max(...lon)); x++) for (let y = lajur(Math.max(...lat)); y <= lajur(Math.min(...lat)); y++) ubin.push([x, y]);

const jalan = [];
async function ambil([x, y]) {
  const respons = await fetch(tiles[0].replace("{z}", Z).replace("{x}", x).replace("{y}", y));
  if (respons.status === 404 || respons.status === 204) return;
  if (!respons.ok) throw new Error(`Ubin ${x}/${y} menjawab HTTP ${respons.status}`);
  const lapisan = new VectorTile(new PbfReader(await respons.arrayBuffer())).layers.transportation;
  for (let i = 0; i < (lapisan?.length ?? 0); i++) {
    const fitur = lapisan.feature(i);
    const kelas = KELAS[fitur.properties.class];
    if (kelas === undefined || fitur.type !== 2) continue;
    const { geometry } = fitur.toGeoJSON(x, y, Z);
    for (const garis of geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates) jalan.push([kelas, garis]);
  }
}
while (ubin.length) await Promise.all(ubin.splice(0, 8).map(ambil));

// Tiap garis ditulis sebagai titik awal lalu selisih, supaya berkasnya kecil setelah dimampatkan.
const ringkas = [[], [], []];
for (const [kelas, garis] of jalan) {
  const angka = [];
  let [px, py] = [0, 0];
  garis.forEach(([bujur, lintang], i) => {
    const [cx, cy] = [Math.round((bujur - 115) * SATUAN), Math.round((lintang + 10) * SATUAN)];
    const akhir = i === garis.length - 1;
    if (i && !akhir && Math.hypot(cx - px, cy - py) < 12) return;
    angka.push(cx - px, cy - py);
    [px, py] = [cx, cy];
  });
  if (angka.length >= 4) ringkas[kelas].push(angka);
}
writeFileSync("public/data/jalan.json", JSON.stringify(ringkas));
console.log(ringkas.map((k, i) => `kelas ${i}: ${k.length} garis`).join(", "));
