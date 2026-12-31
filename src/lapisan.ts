import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { ExpressionSpecification, GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import { KECAMATAN } from "../bersama/bmkg";
import { diDalam } from "../bersama/geo";
import { TITIK_LAUT, TITIK_UDARA, kategoriPm25, rataPm25 } from "../bersama/lingkungan";
import type { Gempa, Titik } from "../bersama/tipe";
import { KECAMATAN_UTAMA } from "./nama";
import { gempaDekat, keadaan, kunciGempa, kunciPanas, langkahPada, lautPada, panasPada, peringatanPada } from "./data";
import { IKON, ikonCuaca, type NamaIkon } from "./ikon";
import { KAWAH_BARUJARI, RINJANI, levelRinjani, lingkaran, rinjaniBasi } from "./rinjani";
import { bidangLombok } from "./zona";

export type NamaLapisan = "cuaca" | "awan" | "hujan" | "laut" | "udara" | "gempa" | "peringatan" | "laporan" | "panas" | "rinjani" | "cahaya" | "lalin" | "cctv" | "berita" | "pesawat" | "genangan";
const ISI_LAPISAN: Record<NamaLapisan, string[]> = {
  cuaca: ["cuaca"],
  gempa: ["gempa", "gempa-nama", "gelombang"],
  peringatan: ["peringatan-isi", "peringatan-garis"],
  laut: ["laut"],
  udara: ["udara"],
  panas: ["panas"],
  rinjani: ["rinjani-zona", "rinjani"],
  // Dua lapisan gambar ini diatur modulnya sendiri, awan.ts dan cahaya-malam.ts.
  awan: [],
  cahaya: [],
  // Yang di bawah ini diatur pergerakan.ts, yang baru dimuat setelah peta siap.
  hujan: [],
  laporan: [],
  cctv: [],
  lalin: [],
  berita: [],
  pesawat: [],
  genangan: [],
};
const IKON_CUACA: NamaIkon[] = ["cerah", "cerah-malam", "cerah-berawan", "cerah-berawan-malam", "berawan", "kabut", "hujan-ringan", "hujan", "petir"];
const HANGAT = { waspada: "#f2c14e", siaga: "#f58a3c", awas: "#ff6b57" };
const WARNA_LEVEL = ["#fffdf5", "#fffdf5", HANGAT.waspada, HANGAT.siaga, HANGAT.awas];
export const TERANG = "#fffdf5";
export const GELAP = "#14231f";
export const WARNA_LALIN = { lancar: "#7cc4c9", ramai: "#e6dcc0", padat: HANGAT.waspada, macet: HANGAT.awas };
export const HURUF = ["Noto Sans Regular"];
export const KOSONG = { type: "FeatureCollection" as const, features: [] };

// MapLibre menghitung ubin tiap sumber di setiap bingkai. Zoom 9 cukup teliti (10 m) dan ubinnya jauh lebih sedikit dari bawaannya, zoom 18.
export const SUMBER_TITIK = { type: "geojson" as const, data: KOSONG, maxzoom: 9 };

export function gambarIkon(nama: NamaIkon, isi?: string): ImageData {
  const kanvas = document.createElement("canvas");
  kanvas.width = kanvas.height = 56;
  const c = kanvas.getContext("2d")!;
  c.scale(2, 2);
  c.translate(2, 2);
  c.lineCap = c.lineJoin = "round";
  const jalur = new Path2D(IKON[nama]);
  c.strokeStyle = GELAP;
  c.lineWidth = 4.5;
  c.stroke(jalur);
  if (isi) {
    c.fillStyle = isi;
    c.fill(jalur);
  }
  c.strokeStyle = isi ? GELAP : TERANG;
  c.lineWidth = 1.75;
  c.stroke(jalur);
  return c.getImageData(0, 0, 56, 56);
}

export function pasangLapisan(peta: PetaMapLibre): void {
  for (const nama of IKON_CUACA) if (!peta.hasImage(nama)) peta.addImage(nama, gambarIkon(nama), { pixelRatio: 2 });
  peta.addSource("kecamatan", { type: "geojson", data: "/data/kecamatan.json", maxzoom: 11 });
  if (!peta.hasImage("panah")) {
    peta.addImage("panah", gambarIkon("panah"), { pixelRatio: 2 });
    peta.addImage("panas", gambarIkon("panas", HANGAT.siaga), { pixelRatio: 2 });
    peta.addImage("rinjani", gambarIkon("rinjani", WARNA_LEVEL[RINJANI.level]), { pixelRatio: 2 });
  }
  peta.addSource("rinjani", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: KAWAH_BARUJARI } } });
  peta.addSource("rinjani-zona", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [lingkaran(KAWAH_BARUJARI, RINJANI.radiusKm)] } } });
  for (const nama of ["cuaca", "gempa", "peringatan", "laut", "udara", "panas"]) peta.addSource(nama, SUMBER_TITIK);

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
    paint: { "text-color": "#fffdf5", "text-halo-color": "#14231f", "text-halo-width": 2 },
  });
  pasangLapisanLingkungan(peta);
  peta.addLayer({ id: "gelombang", type: "circle", source: "gempa", filter: ["==", ["get", "kunci"], ""], paint: { "circle-radius": 0, "circle-color": "transparent", "circle-stroke-color": HANGAT.awas, "circle-stroke-width": 2, "circle-stroke-opacity": 0, "circle-pitch-alignment": "map" } });
  peta.addLayer({ id: "gempa", type: "circle", source: "gempa", paint: { "circle-radius": ["interpolate", ["linear"], ["get", "magnitudo"], 2, 5, 7, 16], "circle-color": HANGAT.awas, "circle-opacity": 0.35, "circle-stroke-color": HANGAT.awas, "circle-stroke-width": 2, "circle-pitch-alignment": "map" } });
  peta.addLayer({ id: "gempa-nama", type: "symbol", source: "gempa", layout: { "text-field": ["get", "label"], "text-font": HURUF, "text-size": 13, "text-offset": [0, 1.4], "text-anchor": "top" }, paint: { "text-color": "#fffdf5", "text-halo-color": "#14231f", "text-halo-width": 2 } });
}

function pasangLapisanLingkungan(peta: PetaMapLibre): void {
  const huruf = { "text-color": TERANG, "text-halo-color": GELAP, "text-halo-width": 2 };
  peta.addLayer({ id: "rinjani-zona", type: "line", source: "rinjani-zona", paint: { "line-color": WARNA_LEVEL[RINJANI.level]!, "line-width": 2, "line-dasharray": [2, 2] } }, "tempat");
  peta.addLayer({
    id: "udara",
    type: "symbol",
    source: "udara",
    layout: { "text-field": ["get", "label"], "text-font": HURUF, "text-size": 13, "text-line-height": 1.15, "text-padding": 2 },
    paint: huruf,
  });
  peta.addLayer({
    id: "laut",
    type: "symbol",
    source: "laut",
    layout: {
      // Panah menunjuk ke arah angin bertiup, sedangkan modelnya mencatat dari mana angin datang.
      "icon-image": "panah",
      "icon-rotate": ["get", "putar"],
      "icon-rotation-alignment": "map",
      "icon-pitch-alignment": "map",
      "text-field": ["get", "ringkas"],
      "text-font": HURUF,
      "text-size": 12.5,
      // Titik di ujung barat dan timur berada di tepi layar HP, jadi tulisannya diarahkan ke dalam.
      "text-variable-anchor-offset": [
        "match",
        ["get", "id"],
        "selat-alas",
        ["literal", ["top-right", [0.6, 0.9]]],
        "sekotong",
        ["literal", ["top-left", [-0.6, 0.9]]],
        ["utara", "gili"],
        ["literal", ["bottom", [0, -1.1], "top", [0, 1.1]]],
        ["literal", ["top", [0, 1.1], "bottom", [0, -1.1]]],
      ] as unknown as ExpressionSpecification,
      "text-justify": "auto",
      "text-line-height": 1.15,
      "text-padding": 2,
    },
    paint: huruf,
  });
  peta.addLayer({
    id: "rinjani",
    type: "symbol",
    source: "rinjani",
    layout: { "icon-image": "rinjani", "icon-anchor": "bottom", "text-field": `Gunung Rinjani\n${rinjaniBasi() ? "Status belum diperbarui" : levelRinjani}`, "text-font": HURUF, "text-size": 13, "text-anchor": "top", "text-line-height": 1.15 },
    paint: huruf,
  });
  // Dari jauh cukup angka dan satuannya. Kata "Ombak" dan "Angin" muncul setelah peta didekatkan.
  const pilihLabel = () => peta.setLayoutProperty("laut", "text-field", ["get", peta.getZoom() >= 9 ? "label" : "ringkas"]);
  pilihLabel();
  peta.on("zoomend", pilihLabel);
  peta.addLayer({ id: "panas", type: "symbol", source: "panas", layout: { "icon-image": "panas", "icon-allow-overlap": true, "icon-size": 0.9 } });
}

const isi = (peta: PetaMapLibre, sumber: string, features: Feature[]) => peta.getSource<GeoJSONSource>(sumber)?.setData({ type: "FeatureCollection", features });

// Label cuaca sudah memuat nama kecamatan. Nama kota dari OSM hanya muncul kalau label itu tidak ada.
let adaCuaca = false;
const aturNamaKota = (peta: PetaMapLibre) => peta.setLayoutProperty("tempat", "visibility", adaCuaca && peta.getLayoutProperty("cuaca", "visibility") !== "none" ? "none" : "visible");

export function isiLapisan(peta: PetaMapLibre, waktu: Date, malam: boolean): void {
  const cuaca = KECAMATAN.flatMap((k): Feature[] => {
    const l = langkahPada(k.kode, waktu);
    if (l?.[1] == null) return [];
    const utama = KECAMATAN_UTAMA.indexOf(k.kode);
    return [titik({ kode: k.kode, nama: k.nama, suhu: `${l[1]}°`, ikon: ikonCuaca(l[2], malam), urut: utama < 0 ? 50 : utama }, [k.lon, k.lat])];
  });
  isi(peta, "cuaca", cuaca);
  adaCuaca = cuaca.length > 0;
  aturNamaKota(peta);
  isi(
    peta,
    "peringatan",
    peringatanPada(waktu).map((p) => ({ type: "Feature", properties: { id: p.id }, geometry: { type: "MultiPolygon", coordinates: bidangLombok(p.poligon).map((c) => [c]) } })),
  );
  isi(
    peta,
    "gempa",
    gempaDekat()
      .filter((g) => Date.parse(g.waktu) <= waktu.getTime())
      .map((g) => ({ type: "Feature", properties: { kunci: kunciGempa(g), magnitudo: g.magnitudo, label: `Gempa M${g.magnitudo.toLocaleString("id-ID")}` }, geometry: { type: "Point", coordinates: [g.bujur, g.lintang] } })),
  );
}

const bulat = (n: number | null) => (n === null ? "belum ada data" : String(Math.round(n)));
const meter = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const titik = (properties: Record<string, unknown>, coordinates: Titik): Feature => ({ type: "Feature", properties, geometry: { type: "Point", coordinates } });

export function isiLingkungan(peta: PetaMapLibre, waktu: Date): void {
  isi(
    peta,
    "laut",
    TITIK_LAUT.flatMap((t) => {
      const l = lautPada(t.id, waktu);
      if (!l) return [];
      const ringkas = [l.ombak === null ? null : `${meter(l.ombak)} m`, l.angin === null ? null : `${bulat(l.angin)} km/jam`].filter(Boolean).join("\n");
      return titik({ id: t.id, putar: ((l.arahAngin ?? 0) + 180) % 360, ringkas, label: `${l.ombak === null ? "Ombak belum ada data" : `Ombak ${meter(l.ombak)} m`}\nAngin ${bulat(l.angin)}${l.angin === null ? "" : " km/jam"}` }, [t.lon, t.lat]);
    }),
  );
  isi(
    peta,
    "udara",
    TITIK_UDARA.flatMap((t) => {
      const deret = keadaan.udara?.data[t.id];
      const nilai = deret ? rataPm25(deret, waktu) : null;
      return nilai === null ? [] : titik({ id: t.id, label: `PM2,5: ${Math.round(nilai)}\n${kategoriPm25(nilai)}` }, [t.lon, t.lat]);
    }),
  );
  isi(peta, "panas", panasPada(waktu).map((p) => titik({ kunci: kunciPanas(p) }, [p.bujur, p.lintang])));
}

export function tampilkanLapisan(peta: PetaMapLibre, nama: NamaLapisan, tampil: boolean): void {
  for (const id of ISI_LAPISAN[nama]) peta.setLayoutProperty(id, "visibility", tampil ? "visible" : "none");
  if (nama === "cuaca") aturNamaKota(peta);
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

const LAMA_SOROT_MS = 450;
const TEBAL_SOROT = 3;
let disorot = "";

// Garis batasnya mulai tebal lalu mengecil, supaya kecamatan yang terpilih langsung ketemu di peta.
export function sorotKecamatan(peta: PetaMapLibre, kode: string, bergerak: boolean): void {
  if (kode === disorot) return;
  disorot = kode;
  peta.setFilter("kecamatan-pilih", ["==", ["get", "kode"], kode]);
  if (!kode || !bergerak) return;
  const mulai = performance.now();
  const langkah = (kini: number) => {
    if (disorot !== kode) return;
    const sisa = 1 - Math.min(1, (kini - mulai) / LAMA_SOROT_MS);
    peta.setPaintProperty("kecamatan-pilih", "line-width", TEBAL_SOROT + 7 * sisa * sisa);
    if (sisa > 0) requestAnimationFrame(langkah);
  };
  requestAnimationFrame(langkah);
}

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
