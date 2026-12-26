// Menggabungkan batas desa menjadi batas kecamatan, karena berkas kecamatan dari sumber yang sama terlalu kasar.
// Sumber: github.com/cahyadsn/wilayah_boundaries (MIT). Jalankan setelah siapkan-wilayah.mjs.
import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ASAL = "https://raw.githubusercontent.com/cahyadsn/wilayah_boundaries/main/db";
const nama = new Map(JSON.parse(readFileSync("bersama/kecamatan.json", "utf8")).map((k) => [k.kode, k.nama]));
const kabupaten = [...new Set([...nama.keys()].map((k) => k.slice(0, 5)))];

// Tingkat kurung di sumber tidak seragam, jadi tiap cincin dicari sampai ketemu pasangan angka.
const cincin = (a) => (typeof a[0]?.[0] === "number" ? [a.map(([lat, lon]) => [lon, lat])] : a.flatMap(cincin));
async function bentuk(berkas) {
  const respons = await fetch(`${ASAL}/${berkas}`);
  if (!respons.ok) throw new Error(`${berkas}: HTTP ${respons.status}`);
  return [...(await respons.text()).matchAll(/\('(52\.\d{2}\.\d{2})(?:\.\d{4})?','((?:[^']|'')*)',-?[\d.]+,-?[\d.]+,'(\[[^']*\])'/g)].map(([, kode, sebutan, jalur]) => ({
    kode,
    sebutan,
    cincin: cincin(JSON.parse(jalur)).filter((c) => c.length >= 4),
  }));
}

const KM = 111;
const didalam = ([x, y], c) => c.reduce((d, [a, b], i) => {
  const [p, q] = c.at(i - 1);
  return b > y !== q > y && x < ((p - a) * (y - b)) / (q - b) + a ? !d : d;
}, false);
const jarakRuas = ([x, y], [a, b], [p, q]) => {
  const panjang = (p - a) ** 2 + (q - b) ** 2;
  const t = panjang ? Math.max(0, Math.min(1, ((x - a) * (p - a) + (y - b) * (q - b)) / panjang)) : 0;
  return Math.hypot(x - a - t * (p - a), y - b - t * (q - b)) * KM;
};
const jarak = (titik, k) => (k.cincin.some((c) => didalam(titik, c)) ? 0 : Math.min(...k.cincin.flatMap((c) => c.map((t, i) => jarakRuas(titik, t, c.at(i - 1))))));
const tengah = (c) => [0, 1].map((s) => c.reduce((a, t) => a + t[s], 0) / c.length);

const [kasar, ...perKabupaten] = await Promise.all([bentuk("kec/wilayah_boundaries_kec_52.sql"), ...kabupaten.map((k) => bentuk(`kel/52/wilayah_boundaries_kel_${k}.sql`))]);
const kecamatan = kasar.filter((k) => nama.has(k.kode));
const desa = perKabupaten.flat();

// Beberapa desa di sumber memakai bentuk milik desa lain. Yang letaknya jauh dari kecamatannya ikut kecamatan tempat bentuk itu berada.
const BATAS_KM = 1;
for (const d of desa) {
  const titik = tengah(d.cincin.reduce((a, b) => (b.length > a.length ? b : a)));
  if (jarak(titik, kecamatan.find((k) => k.kode === d.kode)) <= BATAS_KM) continue;
  const tujuan = kecamatan.map((k) => [jarak(titik, k), k.kode]).sort((a, b) => a[0] - b[0])[0];
  console.log(`${d.sebutan}: ${nama.get(d.kode)} -> ${nama.get(tujuan[1])}`);
  d.kode = tujuan[1];
}

const folder = mkdtempSync(join(tmpdir(), "batas-"));
const [masuk, keluar] = ["desa.json", "kecamatan.json"].map((b) => join(folder, b));
writeFileSync(masuk, JSON.stringify({ type: "FeatureCollection", features: desa.map((d) => ({ type: "Feature", properties: { kode: d.kode }, geometry: { type: "MultiPolygon", coordinates: d.cincin.map((c) => [c]) } })) }));
execSync(`npx --yes mapshaper@0.8.32 "${masuk}" -clean gap-fill-area=20km2 -dissolve kode -filter-slivers -simplify interval=60 keep-shapes -o "${keluar}" precision=0.0001`, { stdio: "inherit" });

const hasil = JSON.parse(readFileSync(keluar, "utf8")).features;
rmSync(folder, { recursive: true });
const hilang = [...nama.keys()].filter((kode) => !hasil.some((f) => f.properties.kode === kode));
if (hasil.length !== nama.size || hilang.length) throw new Error(`Diharapkan ${nama.size} kecamatan, dapat ${hasil.length}. Hilang: ${hilang.join(", ")}`);
for (const f of hasil) {
  f.id = Number(f.properties.kode.replaceAll(".", ""));
  f.properties.nama = nama.get(f.properties.kode);
}
writeFileSync("public/data/kecamatan.json", JSON.stringify({ type: "FeatureCollection", features: hasil }));
console.log(`${desa.length} desa digabung menjadi ${hasil.length} kecamatan`);
