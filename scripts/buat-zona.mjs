import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Zona ini memisahkan Lombok dan gili-gilinya dari Bali, Nusa Penida, dan Sumbawa.
const JARAK_PANTAI = "4km";
const folder = mkdtempSync(join(tmpdir(), "zona-"));
const keluar = join(folder, "zona.json");
execSync(`npx --yes mapshaper@0.8.32 public/data/kecamatan.json -dissolve -buffer ${JARAK_PANTAI} -dissolve -simplify interval=600 keep-shapes -o "${keluar}" format=geojson precision=0.001`, { stdio: "inherit" });

const isi = JSON.parse(readFileSync(keluar, "utf8"));
const bentuk = isi.features?.[0].geometry ?? isi.geometries?.[0] ?? isi;
if (bentuk.type !== "Polygon" || bentuk.coordinates.length !== 1) throw new Error(`Zona harus satu bentuk utuh, hasilnya ${bentuk.type}`);
writeFileSync("src/data/zona.json", JSON.stringify(bentuk.coordinates[0]));
rmSync(folder, { recursive: true });
console.log(`${bentuk.coordinates[0].length} titik ditulis ke src/data/zona.json`);
