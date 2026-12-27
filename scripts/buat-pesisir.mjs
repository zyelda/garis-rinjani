// Menentukan kecamatan yang punya pantai dan titik pantau laut terdekatnya: node scripts/buat-pesisir.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { TITIK_LAUT } from "../bersama/lingkungan.ts";

const PANTAI_MIN_KM = 2;
const { features } = JSON.parse(readFileSync("public/data/kecamatan.json", "utf8"));
const km = (a, b) => Math.hypot((a[0] - b[0]) * 110.1, (a[1] - b[1]) * 110.6);
const kunci = (a, b) => [a, b].map(String).sort().join(" ");
const cincin = ({ type, coordinates }) => (type === "Polygon" ? coordinates : coordinates.flat());
const sisi = (f) => cincin(f.geometry).flatMap((c) => c.slice(1).map((b, i) => [c[i], b]));

// Sisi yang hanya dimiliki satu kecamatan berbatasan dengan laut, karena Lombok sebuah pulau.
const pemilik = new Map();
for (const f of features) for (const [a, b] of sisi(f)) pemilik.set(kunci(a, b), (pemilik.get(kunci(a, b)) ?? 0) + 1);

const pesisir = {};
for (const f of features) {
  const pantai = sisi(f).filter(([a, b]) => pemilik.get(kunci(a, b)) === 1);
  if (pantai.reduce((n, [a, b]) => n + km(a, b), 0) < PANTAI_MIN_KM) continue;
  const jarak = (t) => Math.min(...pantai.map(([a]) => km(a, [t.lon, t.lat])));
  pesisir[f.properties.kode] = [...TITIK_LAUT].sort((a, b) => jarak(a) - jarak(b))[0].id;
}
writeFileSync("src/data/pesisir.json", `${JSON.stringify(pesisir, null, 1)}\n`);
console.log(`${Object.keys(pesisir).length} kecamatan pesisir`);
