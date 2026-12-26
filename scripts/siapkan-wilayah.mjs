// Menyusun batas kecamatan, daftar tempat, dan desa wakil prakiraan BMKG untuk Lombok.
// Sumber: github.com/cahyadsn/wilayah_boundaries (MIT), sesuai Kepmendagri No 300.2.2-2430 Tahun 2025.
import { mkdirSync, writeFileSync } from "node:fs";

const ASAL = "https://raw.githubusercontent.com/cahyadsn/wilayah_boundaries/main/db";
const KABUPATEN = {
  "52.01": "Lombok Barat",
  "52.02": "Lombok Tengah",
  "52.03": "Lombok Timur",
  "52.08": "Lombok Utara",
  "52.71": "Kota Mataram",
};
const JEDA_BMKG_MS = 1300;
const bulat = (n) => Math.round(n * 1e4) / 1e4;

async function baris(berkas, pola) {
  const respons = await fetch(`${ASAL}/${berkas}`);
  if (!respons.ok) throw new Error(`${berkas}: HTTP ${respons.status}`);
  return [...(await respons.text()).matchAll(pola)];
}

const kedalaman = (a) => (Array.isArray(a) ? 1 + kedalaman(a[0]) : 0);
const cincin = (titik) => {
  const hasil = titik.map(([lat, lon]) => [bulat(lon), bulat(lat)]).filter((t, i, s) => !i || t[0] !== s[i - 1][0] || t[1] !== s[i - 1][1]);
  const [awal, akhir] = [hasil[0], hasil.at(-1)];
  if (awal[0] !== akhir[0] || awal[1] !== akhir[1]) hasil.push([...awal]);
  return hasil;
};

const kecamatan = (await baris("kec/wilayah_boundaries_kec_52.sql", /\('(52\.\d{2}\.\d{2})','([^']*)',(-?[\d.]+),(-?[\d.]+),'(\[[^']*\])'/g))
  .filter((m) => KABUPATEN[m[1].slice(0, 5)])
  .map(([, kode, nama, lat, lon, jalur]) => {
    const mentah = JSON.parse(jalur);
    const banyak = kedalaman(mentah) === 4 ? mentah : [mentah];
    const poligon = banyak.map((p) => p.map(cincin).filter((c) => c.length >= 4)).filter((p) => p.length);
    return { kode, nama, kabupaten: KABUPATEN[kode.slice(0, 5)], lon: bulat(+lon), lat: bulat(+lat), poligon };
  })
  .sort((a, b) => a.kode.localeCompare(b.kode));
if (kecamatan.length !== 54) throw new Error(`Diharapkan 54 kecamatan, dapat ${kecamatan.length}`);

const desa = (
  await Promise.all(
    Object.keys(KABUPATEN).map((kab) => baris(`kel/52/wilayah_boundaries_kel_${kab}.sql`, /\('(52\.\d{2}\.\d{2}\.\d{4})','((?:[^']|'')*)',(-?[\d.]+),(-?[\d.]+)/g)),
  )
)
  .flat()
  .map(([, kode, nama, lat, lon]) => ({ kode, nama: nama.replaceAll("''", "'"), kec: kode.slice(0, 8), lon: bulat(+lon), lat: bulat(+lat) }));

const rapat = (teks) => teks.toLowerCase().replace(/[^a-z]/g, "");
const wakil = {};
for (const k of kecamatan) {
  const jarak = (d) => (d.lon - k.lon) ** 2 + (d.lat - k.lat) ** 2;
  // Desa senama kecamatan biasanya pusat keramaiannya. Kalau tidak ada, pakai yang terdekat ke tengah.
  const calon = desa.filter((d) => d.kec === k.kode).sort((a, b) => (rapat(b.nama) === rapat(k.nama)) - (rapat(a.nama) === rapat(k.nama)) || jarak(a) - jarak(b));
  for (const d of calon.slice(0, 5)) {
    await new Promise((lanjut) => setTimeout(lanjut, JEDA_BMKG_MS));
    const respons = await fetch(`https://www.bmkg.go.id/publik/cuaca/${d.kode}`, {
      headers: { "User-Agent": "peta-nonkomersial/0.1" },
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    if (!respons?.ok) continue;
    const lokasi = (await respons.json()).lokasi;
    if (lokasi?.adm3 !== k.kode) continue;
    wakil[k.kode] = { desa: d.kode, nama: lokasi.desa };
    break;
  }
  console.log(k.kode, k.nama, "->", wakil[k.kode] ? `${wakil[k.kode].desa} ${wakil[k.kode].nama}` : "TIDAK ADA");
}

mkdirSync("public/data", { recursive: true });
writeFileSync(
  "public/data/kecamatan.json",
  JSON.stringify({
    type: "FeatureCollection",
    features: kecamatan.map((k) => ({
      type: "Feature",
      id: Number(k.kode.replaceAll(".", "")),
      properties: { kode: k.kode, nama: k.nama },
      geometry: { type: "MultiPolygon", coordinates: k.poligon },
    })),
  }),
);
writeFileSync("public/data/desa.json", JSON.stringify(desa.map((d) => [d.nama, d.kec, d.lon, d.lat])));
writeFileSync(
  "bersama/kecamatan.json",
  `${JSON.stringify(kecamatan.map(({ poligon, ...k }) => ({ ...k, wakil: wakil[k.kode] ?? null })), null, 1)}\n`,
);
console.log(`${kecamatan.length} kecamatan, ${desa.length} desa, ${Object.keys(wakil).length} desa wakil`);
