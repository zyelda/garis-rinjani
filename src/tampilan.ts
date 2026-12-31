import { addProtocol, type ExpressionSpecification, type FilterSpecification, type Map as PetaMapLibre } from "maplibre-gl";
import { ZOOM_CITRA, ubinLombok } from "../bersama/lalin";
import { keadaanDekat } from "./keadaan-tampilan";
import { warnaLaut, type Cahaya, type PosisiMatahari } from "./matahari";
import type { NamaTampilan } from "./setelan";
import { potong } from "./ubin-lombok";
import { BATAS_ZONA, ZONA, letakUbin } from "./zona";

type Rgb = [number, number, number];
type NamaWarna = "darat" | "hijau" | "kota" | "bangunan" | "gang" | "tepi" | "air";
type Palet = Record<NamaWarna, [siang: Rgb, malam: Rgb]>;

// Klasik memakai warna batu apung dan pasir dari DESIGN.md. Dasar Lalu lintas sengaja gelap, supaya garis macet paling menonjol.
const PALET: Record<"klasik" | "lalin", Palet> = {
  klasik: {
    darat: [[205, 208, 188], [56, 66, 60]],
    hijau: [[172, 189, 154], [45, 59, 50]],
    kota: [[216, 208, 191], [68, 71, 65]],
    bangunan: [[186, 175, 156], [86, 86, 78]],
    gang: [[245, 241, 229], [106, 108, 98]],
    tepi: [[138, 128, 106], [30, 37, 34]],
    air: [[86, 130, 142], [28, 52, 62]],
  },
  lalin: {
    darat: [[70, 83, 78], [42, 52, 48]],
    hijau: [[62, 76, 69], [36, 46, 41]],
    kota: [[79, 91, 85], [49, 58, 54]],
    bangunan: [[98, 110, 103], [62, 71, 66]],
    gang: [[112, 123, 116], [73, 82, 77]],
    tepi: [[42, 52, 48], [24, 31, 28]],
    air: [[44, 72, 83], [22, 40, 49]],
  },
};
const LAPISAN_DASAR = ["klasik-darat", "klasik-hijau", "klasik-kota", "klasik-sungai", "klasik-air", "klasik-bangunan", "klasik-gang", "klasik-tutup", "klasik-tepi"];
const MIN_BANGUNAN = 14;
const ULANG_GAGAL_MS = 60_000;

let kini: NamaTampilan = "satelit";
let kabari = () => {};
let peta: PetaMapLibre;
let ditahan = 0;

const kosong = () => ({ data: new ArrayBuffer(0) });

function catat(alasan: "jatah" | "gagal" | null): void {
  if (keadaanDekat.alasan === alasan) return;
  keadaanDekat.alasan = alasan;
  kabari();
}

// Citra dekat yang gagal dijawab kosong. Citra EOX di bawahnya tetap tampil, dan sebabnya ditulis di Menu.
function pasangProtokol(): void {
  addProtocol("dekat", async ({ url }, { signal }) => {
    const letak = url.slice("dekat://".length).split("/").map(Number) as [number, number, number];
    const tempat = letakUbin("citra", ...letak);
    if (tempat === "luar" || !ubinLombok(letak, ZOOM_CITRA) || ditahan > Date.now()) return kosong();
    try {
      const respons = await fetch(`/api/citra/${letak.join("/")}`, { signal });
      if (!respons.ok) throw ((await respons.json().catch(() => null)) as { alasan?: string } | null)?.alasan ?? "gagal";
      const isi = await respons.blob();
      const data = tempat === "dalam" ? await isi.arrayBuffer() : await potong("citra", isi, ...letak);
      catat(null);
      return { data };
    } catch (galat) {
      if (signal.aborted) throw galat;
      ditahan = Date.now() + ULANG_GAGAL_MS;
      if (keadaanDekat.alasan === null) setTimeout(cobaLagi, ULANG_GAGAL_MS + 500);
      catat(galat === "jatah" ? "jatah" : "gagal");
      return kosong();
    }
  });
}

function cobaLagi(): void {
  if (keadaanDekat.alasan === null) return;
  if (!document.hidden && kini === "satelit" && peta.getZoom() >= ZOOM_CITRA.min - 1) peta.refreshTiles("citra-dekat");
  setTimeout(cobaLagi, ULANG_GAGAL_MS + 500);
}

function pasangDekat(): void {
  pasangProtokol();
  peta.addSource("citra-dekat", { type: "raster", tiles: ["dekat://{z}/{x}/{y}"], tileSize: 256, minzoom: ZOOM_CITRA.min, maxzoom: ZOOM_CITRA.maks, bounds: BATAS_ZONA });
  peta.addLayer({ id: "citra-dekat", type: "raster", source: "citra-dekat", minzoom: ZOOM_CITRA.min - 1, paint: { "raster-fade-duration": 0 } }, "bayangan");
}

const jenis = (...nama: string[]) => ["match", ["get", "class"], nama, true, false] as unknown as FilterSpecification;

function pasangDasar(): void {
  const osm = { source: "osm" };
  const sebelum = "bayangan";
  peta.addSource("klasik-tutup", {
    type: "geojson",
    data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[112, -12], [121, -12], [121, -5], [112, -5], [112, -12]], ZONA] } },
    maxzoom: 9,
  });
  peta.addLayer({ id: "klasik-darat", type: "fill", source: "kecamatan" }, sebelum);
  peta.addLayer({ ...osm, id: "klasik-hijau", type: "fill", "source-layer": "landcover", filter: jenis("wood", "grass", "wetland") }, sebelum);
  peta.addLayer({ ...osm, id: "klasik-kota", type: "fill", "source-layer": "landuse", filter: jenis("residential", "commercial", "industrial", "retail") }, sebelum);
  peta.addLayer({ ...osm, id: "klasik-sungai", type: "line", "source-layer": "waterway", minzoom: 11, paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.5, 16, 3] } }, sebelum);
  peta.addLayer({ ...osm, id: "klasik-air", type: "fill", "source-layer": "water" }, sebelum);
  peta.addLayer({ ...osm, id: "klasik-bangunan", type: "fill", "source-layer": "building", minzoom: 13 }, sebelum);
  peta.addLayer(
    {
      ...osm,
      id: "klasik-gang",
      type: "line",
      "source-layer": "transportation",
      minzoom: 11,
      filter: jenis("tertiary", "minor", "service", "track", "path"),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-width": [
          "interpolate", ["exponential", 1.5], ["zoom"],
          11, ["match", ["get", "class"], "tertiary", 0.8, 0.3],
          15, ["match", ["get", "class"], "tertiary", 5, "minor", 3, 1.2],
          18, ["match", ["get", "class"], "tertiary", 18, "minor", 12, 4],
        ] as unknown as ExpressionSpecification,
      },
    },
    sebelum,
  );
  // Ubin OpenStreetMap ikut memuat Bali dan Sumbawa. Keduanya ditutup warna laut, karena hanya Lombok yang digambar.
  peta.addLayer({ id: "klasik-tutup", type: "fill", source: "klasik-tutup" }, sebelum);
  peta.addLayer(
    { ...osm, id: "klasik-tepi", type: "line", "source-layer": "transportation", minzoom: 9, filter: peta.getFilter("jalan") as FilterSpecification, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 9, 1.8, 15, 7.5] } },
    "jalan",
  );
}

function pasangBangunan(): void {
  // Hampir semua bangunan di OpenStreetMap Lombok tidak punya tinggi, jadi OpenFreeMap mengisinya 5 meter.
  peta.addLayer(
    {
      id: "bangunan-3d",
      type: "fill-extrusion",
      source: "osm",
      "source-layer": "building",
      minzoom: MIN_BANGUNAN,
      paint: { "fill-extrusion-height": ["coalesce", ["get", "render_height"], 5], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], MIN_BANGUNAN, 0, MIN_BANGUNAN + 0.6, 0.86] },
    },
    "tempat",
  );
}

export interface PilihanTampilan {
  tampilan: NamaTampilan;
  ringan: boolean;
  bangunan: boolean;
}

export function terapkanTampilan(aktif: PetaMapLibre, { tampilan, ringan, bangunan }: PilihanTampilan, saatBerubah: () => void): void {
  peta = aktif;
  kini = tampilan;
  kabari = saatBerubah;
  const satelit = tampilan === "satelit";
  if (!peta.getSource("citra-dekat")) pasangDekat();
  if (!satelit && !peta.getSource("klasik-tutup")) pasangDasar();
  if (!peta.getLayer("bangunan-3d")) pasangBangunan();
  const tampil = (id: string, ya: boolean) => peta.getLayer(id) && peta.setLayoutProperty(id, "visibility", ya ? "visible" : "none");
  for (const id of ["citra", "citra-dekat"]) tampil(id, satelit);
  for (const id of LAPISAN_DASAR) tampil(id, !satelit);
  tampil("bangunan-3d", bangunan && !ringan);
  peta.setPaintProperty("jalan", "line-opacity", tampilan === "klasik" ? 1 : ["interpolate", ["linear"], ["zoom"], 9, satelit ? 0.35 : 0.2, 12, satelit ? 0.75 : 0.4]);
  dilukis = "";
}

const campur = (a: Rgb, b: Rgb, t: number) => `rgb(${a.map((n, i) => Math.round(n + (b[i]! - n) * t)).join(",")})`;
const ATAP: Rgb = [226, 218, 200];
const ATAP_MALAM: Rgb = [92, 98, 94];
let dilukis = "";

// Bangunan disinari dari arah matahari yang sebenarnya, jadi sisi gelapnya berpindah dari pagi ke sore.
export function cahayakanTampilan(aktif: PetaMapLibre, matahari: PosisiMatahari, cahaya: Cahaya): void {
  if (!aktif.getSource("citra-dekat")) return;
  const malam = Math.round(Math.min(1, Math.max(0, (1 - cahaya.terangCitra) / 0.38)) * 20) / 20;
  const laut = warnaLaut(cahaya);
  const tanda = [kini, malam, laut, Math.round(matahari.azimut / 4), Math.round(matahari.ketinggian / 4)].join("|");
  if (tanda === dilukis) return;
  dilukis = tanda;
  aktif.setPaintProperty("citra-dekat", "raster-brightness-max", cahaya.terangCitra);
  aktif.setPaintProperty("citra-dekat", "raster-saturation", cahaya.saturasiCitra);
  aktif.setPaintProperty("bangunan-3d", "fill-extrusion-color", kini === "lalin" ? campur(...PALET.lalin.bangunan, malam) : campur(ATAP, ATAP_MALAM, malam));
  aktif.setLight({ anchor: "map", color: "#fff4df", intensity: 0.45 - 0.25 * malam, position: [1.4, matahari.azimut % 360, 90 - Math.max(12, matahari.ketinggian)] });
  if (kini === "satelit") return;
  const palet = PALET[kini];
  const isi = (id: string, sifat: "fill-color" | "line-color", nama: NamaWarna) => aktif.setPaintProperty(id, sifat, campur(...palet[nama], malam));
  isi("klasik-darat", "fill-color", "darat");
  isi("klasik-hijau", "fill-color", "hijau");
  isi("klasik-kota", "fill-color", "kota");
  isi("klasik-bangunan", "fill-color", "bangunan");
  isi("klasik-gang", "line-color", "gang");
  isi("klasik-tepi", "line-color", "tepi");
  isi("klasik-sungai", "line-color", "air");
  // Laut memakai warna latar yang sama, supaya garis pantai tidak punya tepi ganda.
  aktif.setPaintProperty("klasik-air", "fill-color", ["match", ["get", "class"], "ocean", laut, campur(...palet.air, malam)]);
  aktif.setPaintProperty("klasik-tutup", "fill-color", laut);
}
