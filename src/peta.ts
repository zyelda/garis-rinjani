import { LngLat, Map as PetaMapLibre, setWorkerUrl, type MapOptions } from "maplibre-gl";
import alamatWorker from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { ATURAN, type Tingkat } from "./kualitas";
import { warnaLaut, type Cahaya, type PosisiMatahari } from "./matahari";
import { pasangUbinLombok } from "./ubin-lombok";
import { BATAS_ZONA, ZONA } from "./zona";

setWorkerUrl(alamatWorker);
pasangUbinLombok();

const BATAS_PUSAT = { barat: 115.8, selatan: -8.97, timur: 116.75, utara: -8.2 };
const PULAU: [number, number, number, number] = [115.82, -8.96, 116.74, -8.21];
export const PITCH_AWAL = 50;
const ZOOM_MIN = 7.5;
const ZOOM_MAKS = 18;
const PEMBESARAN_MEDAN = 1.2;
const PITCH_MAKS = 65;

const MEDAN = {
  type: "raster-dem" as const,
  tiles: ["lombok://medan/{z}/{x}/{y}"],
  encoding: "terrarium" as const,
  tileSize: 512,
  // Tanpa batas bawah, MapLibre ikut mengunduh ubin zoom 5 dan 6 yang hampir seluruhnya di luar Lombok.
  minzoom: 7,
  // Di atas Lombok, Mapterhorn menjawab 404 mulai zoom 13.
  maxzoom: 12,
  bounds: BATAS_ZONA,
};

const DI_LOMBOK = ["within", { type: "Polygon", coordinates: [ZONA] }];
const NAMA = ["coalesce", ["get", "name:id"], ["get", "name"]];

const GAYA = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  transition: { duration: 0, delay: 0 },
  sources: {
    citra: {
      type: "raster",
      tiles: ["lombok://citra/{z}/{x}/{y}"],
      tileSize: 256,
      maxzoom: 14,
      bounds: BATAS_ZONA,
    },
    // MapLibre menyarankan sumber terpisah untuk medan dan bayangan bukit.
    medan: MEDAN,
    "medan-bayangan": MEDAN,
    osm: { type: "vector", url: "https://tiles.openfreemap.org/planet", bounds: BATAS_ZONA },
  },
  layers: [
    { id: "latar", type: "background", paint: { "background-color": "#17323c" } },
    { id: "citra", type: "raster", source: "citra", paint: { "raster-fade-duration": 0 } },
    {
      id: "bayangan",
      type: "hillshade",
      source: "medan-bayangan",
      paint: {
        "hillshade-illumination-anchor": "map",
        "hillshade-shadow-color": "#0b1a1c",
        "hillshade-highlight-color": "#fff4df",
        "hillshade-accent-color": "#1c2f2c",
      },
    },
    { id: "selubung", type: "background", paint: { "background-color": "#0a1826", "background-opacity": 0 } },
    {
      id: "jalan",
      type: "line",
      source: "osm",
      "source-layer": "transportation",
      minzoom: 9,
      filter: ["all", ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false], DI_LOMBOK],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#f3efe2",
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.35, 12, 0.75],
        "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 9, 0.6, 15, 5],
      },
    },
    {
      id: "tempat",
      type: "symbol",
      source: "osm",
      "source-layer": "place",
      filter: [
        "all",
        ["step", ["zoom"], ["match", ["get", "class"], ["city", "town"], true, false], 11, ["match", ["get", "class"], ["city", "town", "village"], true, false]],
        DI_LOMBOK,
      ],
      layout: {
        "text-field": NAMA,
        "text-font": ["Noto Sans Regular"],
        "text-size": ["match", ["get", "class"], "city", 16, "town", 14, 13],
        "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
      },
      paint: { "text-color": "#fffdf5", "text-halo-color": "#14231f", "text-halo-width": 1.5 },
    },
    // Lapisan teratas ditempatkan lebih dulu, jadi nama Rinjani menang atas nama kota di sekitarnya.
    {
      id: "puncak",
      type: "symbol",
      source: "osm",
      "source-layer": "mountain_peak",
      minzoom: 7,
      filter: ["all", ["==", ["get", "class"], "volcano"], ["has", "name"], [">=", ["coalesce", ["get", "ele"], 0], ["step", ["zoom"], 3000, 11, 0]], DI_LOMBOK],
      layout: {
        "text-field": ["concat", NAMA, ["case", ["has", "ele"], ["concat", "\n", ["to-string", ["get", "ele"]], " m"], ""]],
        "text-font": ["Noto Sans Regular"],
        "text-size": 13,
        "symbol-sort-key": ["-", 0, ["coalesce", ["get", "ele"], 0]],
      },
      paint: { "text-color": "#fffdf5", "text-halo-color": "#14231f", "text-halo-width": 1.5 },
    },
  ],
} as unknown as MapOptions["style"];

const jepit = (nilai: number, min: number, maks: number) => Math.min(maks, Math.max(min, nilai));

export function buatPeta(wadah: HTMLElement): PetaMapLibre {
  const peta = new PetaMapLibre({
    container: wadah,
    style: GAYA,
    center: [116.32, -8.58],
    zoom: 8,
    pitch: PITCH_AWAL,
    minZoom: ZOOM_MIN,
    maxZoom: ZOOM_MAKS,
    maxPitch: PITCH_MAKS,
    attributionControl: false,
    // maxBounds memaksa zoom mendekat di layar tegak sampai pulau terpotong, jadi yang dijepit titik pusatnya.
    transformConstrain: (titik, zoom) => ({
      center: new LngLat(
        jepit(titik.lng, BATAS_PUSAT.barat, BATAS_PUSAT.timur),
        jepit(titik.lat, BATAS_PUSAT.selatan, BATAS_PUSAT.utara),
      ),
      zoom: jepit(zoom, ZOOM_MIN, ZOOM_MAKS),
    }),
    locale: {
      "Map.Title": "Peta 3D Lombok",
    },
  });
  peta.jumpTo(kameraPulau(peta));
  return peta;
}

export function kameraPulau(peta: PetaMapLibre, tertutup = { top: 0, right: 0, bottom: 0, left: 0 }) {
  // Kemiringan kamera melebarkan sisi selatan, jadi layar lebar butuh tepi lebih longgar.
  const tepi = Math.max(14, peta.getContainer().clientWidth * 0.06);
  // Tanpa absolutePadding, sisa ruang lembar yang baru ditutup ikut dihitung dan pulau jadi terlalu kecil.
  const pas = peta.cameraForBounds(PULAU, { padding: { top: tepi + tertutup.top, right: tepi + tertutup.right, bottom: tepi + tertutup.bottom, left: tepi + tertutup.left }, absolutePadding: true });
  return { center: pas?.center ?? ([116.32, -8.58] as [number, number]), zoom: pas?.zoom ?? 8, bearing: 0 };
}

export function terapkanKualitas(peta: PetaMapLibre, tingkat: Tingkat): void {
  const aturan = ATURAN[tingkat];
  peta.setPixelRatio(Math.min(devicePixelRatio, aturan.rasioPikselMaks));
  if (aturan.medan3d) {
    peta.setMaxPitch(PITCH_MAKS);
    peta.setTerrain({ source: "medan", exaggeration: PEMBESARAN_MEDAN });
    if (peta.getPitch() === 0) peta.setPitch(PITCH_AWAL);
  } else {
    peta.setTerrain(null);
    peta.setPitch(0);
    peta.setMaxPitch(0);
  }
}

export function terapkanCahaya(peta: PetaMapLibre, posisi: PosisiMatahari, cahaya: Cahaya): void {
  peta.setPaintProperty("latar", "background-color", warnaLaut(cahaya));
  peta.setPaintProperty("citra", "raster-brightness-max", cahaya.terangCitra);
  peta.setPaintProperty("citra", "raster-brightness-min", cahaya.dasarCitra);
  peta.setPaintProperty("citra", "raster-saturation", cahaya.saturasiCitra);
  peta.setPaintProperty("selubung", "background-opacity", cahaya.selubungMalam);
  peta.setPaintProperty("bayangan", "hillshade-exaggeration", cahaya.kekuatanBayangan);
  peta.setPaintProperty("bayangan", "hillshade-illumination-direction", Math.round(posisi.azimut) % 360);
  peta.setPaintProperty("bayangan", "hillshade-illumination-altitude", jepit(posisi.ketinggian, 5, 90));
  peta.setSky({
    "sky-color": cahaya.langit,
    "horizon-color": cahaya.cakrawala,
    "fog-color": cahaya.cakrawala,
    "sky-horizon-blend": 0.6,
    "horizon-fog-blend": 0.6,
    "fog-ground-blend": 0.85,
    "atmosphere-blend": 0,
  });
}
