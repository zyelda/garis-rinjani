import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { ExpressionSpecification, GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import { KECAMATAN } from "../bersama/bmkg";
import { diDalam } from "../bersama/geo";
import type { Gempa, Titik } from "../bersama/tipe";
import { KECAMATAN_UTAMA } from "./nama";
import { gempaDekat, kunciGempa, langkahPada, peringatanPada } from "./data";
import { IKON, ikonCuaca, type NamaIkon } from "./ikon";

export type NamaLapisan = "cuaca" | "gempa" | "peringatan";
const ISI_LAPISAN: Record<NamaLapisan, string[]> = {
  cuaca: ["cuaca"],
  gempa: ["gempa", "gempa-nama", "gelombang"],
  peringatan: ["peringatan-isi", "peringatan-garis"],
};
const IKON_CUACA: NamaIkon[] = ["cerah", "cerah-malam", "cerah-berawan", "cerah-berawan-malam", "berawan", "kabut", "hujan-ringan", "hujan", "petir"];
const HANGAT = { siaga: "#f58a3c", awas: "#ff6b57" };
const HURUF = ["Noto Sans Regular"];
const KOSONG = { type: "FeatureCollection" as const, features: [] };

function gambarIkon(nama: NamaIkon): ImageData {
  const kanvas = document.createElement("canvas");
  kanvas.width = kanvas.height = 56;
  const c = kanvas.getContext("2d")!;
  c.scale(2, 2);
  c.translate(2, 2);
  c.lineCap = c.lineJoin = "round";
  const jalur = new Path2D(IKON[nama]);
  c.strokeStyle = "#14231f";
  c.lineWidth = 4.5;
  c.stroke(jalur);
  c.strokeStyle = "#fffdf5";
  c.lineWidth = 1.75;
  c.stroke(jalur);
  return c.getImageData(0, 0, 56, 56);
}

export function pasangLapisan(peta: PetaMapLibre): void {
  for (const nama of IKON_CUACA) if (!peta.hasImage(nama)) peta.addImage(nama, gambarIkon(nama), { pixelRatio: 2 });
  peta.addSource("kecamatan", { type: "geojson", data: "/data/kecamatan.json" });
  for (const nama of ["cuaca", "gempa", "peringatan"]) peta.addSource(nama, { type: "geojson", data: KOSONG });

  peta.addLayer({ id: "kecamatan-isi", type: "fill", source: "kecamatan", paint: { "fill-color": "#fffdf5", "fill-opacity": 0 } }, "jalan");
  peta.addLayer({ id: "peringatan-isi", type: "fill", source: "peringatan", paint: { "fill-color": HANGAT.siaga, "fill-opacity": 0.26 } }, "jalan");
  peta.addLayer({ id: "kecamatan-garis", type: "line", source: "kecamatan", minzoom: 9, paint: { "line-color": "#fffdf5", "line-opacity": 0.35, "line-width": 0.8 } }, "jalan");
  peta.addLayer({ id: "peringatan-garis", type: "line", source: "peringatan", paint: { "line-color": HANGAT.siaga, "line-width": 2, "line-dasharray": [3, 2] } }, "jalan");
  peta.addLayer({ id: "kecamatan-pilih", type: "line", source: "kecamatan", filter: ["==", ["get", "kode"], ""], paint: { "line-color": "#7cc4c9", "line-width": 3 } }, "tempat");
  peta.addLayer({
    id: "cuaca",
    type: "symbol",
    source: "cuaca",
    layout: {
      "icon-image": ["get", "ikon"],
      "icon-anchor": "bottom",
      "icon-offset": [0, 2],
      "text-field": ["format", ["get", "nama"], {}, "\n", {}, ["get", "suhu"], { "font-scale": 1.2 }] as ExpressionSpecification,
      "text-font": HURUF,
      "text-size": 13,
      "text-anchor": "top",
      "text-line-height": 1.1,
      "symbol-sort-key": ["get", "urut"],
      "text-padding": 4,
    },
    paint: { "text-color": "#fffdf5", "text-halo-color": "#14231f", "text-halo-width": 1.5 },
  });
  peta.addLayer({ id: "gelombang", type: "circle", source: "gempa", filter: ["==", ["get", "kunci"], ""], paint: { "circle-radius": 0, "circle-color": "transparent", "circle-stroke-color": HANGAT.awas, "circle-stroke-width": 2, "circle-stroke-opacity": 0, "circle-pitch-alignment": "map" } });
  peta.addLayer({ id: "gempa", type: "circle", source: "gempa", paint: { "circle-radius": ["interpolate", ["linear"], ["get", "magnitudo"], 2, 5, 7, 16], "circle-color": HANGAT.awas, "circle-opacity": 0.35, "circle-stroke-color": HANGAT.awas, "circle-stroke-width": 2, "circle-pitch-alignment": "map" } });
  peta.addLayer({ id: "gempa-nama", type: "symbol", source: "gempa", layout: { "text-field": ["get", "label"], "text-font": HURUF, "text-size": 13, "text-offset": [0, 1.4], "text-anchor": "top" }, paint: { "text-color": "#fffdf5", "text-halo-color": "#14231f", "text-halo-width": 1.5 } });
}

const isi = (peta: PetaMapLibre, sumber: string, features: Feature[]) => peta.getSource<GeoJSONSource>(sumber)?.setData({ type: "FeatureCollection", features });

export function isiLapisan(peta: PetaMapLibre, waktu: Date, malam: boolean): void {
  isi(
    peta,
    "cuaca",
    KECAMATAN.flatMap((k) => {
      const l = langkahPada(k.kode, waktu);
      if (l?.[1] == null) return [];
      const utama = KECAMATAN_UTAMA.indexOf(k.kode);
      return { type: "Feature", properties: { kode: k.kode, nama: k.nama, suhu: `${l[1]}°`, ikon: ikonCuaca(l[2], malam), urut: utama < 0 ? 50 : utama }, geometry: { type: "Point", coordinates: [k.lon, k.lat] } };
    }),
  );
  isi(
    peta,
    "peringatan",
    peringatanPada(waktu).map((p) => ({ type: "Feature", properties: { id: p.id }, geometry: { type: "MultiPolygon", coordinates: p.poligon.map((c) => [c]) } })),
  );
  isi(
    peta,
    "gempa",
    gempaDekat()
      .filter((g) => Date.parse(g.waktu) <= waktu.getTime())
      .map((g) => ({ type: "Feature", properties: { kunci: kunciGempa(g), magnitudo: g.magnitudo, label: `Gempa M${g.magnitudo.toLocaleString("id-ID")}` }, geometry: { type: "Point", coordinates: [g.bujur, g.lintang] } })),
  );
}

export function tampilkanLapisan(peta: PetaMapLibre, nama: NamaLapisan, tampil: boolean): void {
  for (const id of ISI_LAPISAN[nama]) peta.setLayoutProperty(id, "visibility", tampil ? "visible" : "none");
  // Label cuaca sudah memuat nama kecamatan, jadi nama kota dari OSM disembunyikan supaya tidak dobel.
  if (nama === "cuaca") peta.setLayoutProperty("tempat", "visibility", tampil ? "none" : "visible");
}

type BatasKecamatan = Feature<Polygon | MultiPolygon, { kode: string }>[];
let batas: Promise<BatasKecamatan> | null = null;

// Dipakai saat ketukan datang sebelum ubin batas selesai digambar, yang bisa terjadi di HP lambat.
export async function kecamatanDi(titik: Titik): Promise<string | null> {
  batas ??= fetch("/data/kecamatan.json")
    .then((r) => r.json())
    .then((isi: { features: BatasKecamatan }) => isi.features);
  const daftar = await batas.catch(() => {
    batas = null;
    return [];
  });
  const kena = daftar.find(({ geometry: g }) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates).some((p) => diDalam(titik, p[0] as Titik[])));
  return kena?.properties.kode ?? null;
}

export const sorotKecamatan = (peta: PetaMapLibre, kode: string) => peta.setFilter("kecamatan-pilih", ["==", ["get", "kode"], kode]);

const LAMA_GELOMBANG_MS = 1400;
let putaran = 0;

export function gelombangGempa(peta: PetaMapLibre, g: Gempa): void {
  cancelAnimationFrame(putaran);
  peta.setFilter("gelombang", ["==", ["get", "kunci"], kunciGempa(g)]);
  const mulai = performance.now();
  const langkah = (kini: number) => {
    const t = (kini - mulai) / LAMA_GELOMBANG_MS;
    const bagian = t % 1;
    peta.setPaintProperty("gelombang", "circle-radius", 10 + bagian * 60);
    peta.setPaintProperty("gelombang", "circle-stroke-opacity", t >= 3 ? 0 : 1 - bagian);
    if (t < 3) putaran = requestAnimationFrame(langkah);
  };
  putaran = requestAnimationFrame(langkah);
}
