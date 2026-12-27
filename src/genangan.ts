import type { ExpressionSpecification, GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import type { Feature, FeatureCollection } from "geojson";
import { KECAMATAN } from "../bersama/bmkg";
import { BATAS_HUJAN, NAMA_INDIKASI, hitungGenangan, type HasilGenangan } from "../bersama/genangan";
import type { Kecamatan } from "../bersama/tipe";
import { aksi, baris, barisStatus, belumAda, catatan, duaBaris, koma, tautan, tombolBaris } from "./bagian";
import { keadaan, pakaiJenis } from "./data";
import { h } from "./dom";
import type { KeadaanGerak } from "./gerak";
import { GELAP, HURUF, KOSONG, SUMBER_TITIK, TERANG, titik } from "./lapisan";
import { setelan } from "./setelan";
import { kapanWita } from "./waktu";

const HALAMAN_RESMI = "https://www.bmkg.go.id/peringatan-dini/curah-hujan/nowcasting/52";
// Biru bertingkat, supaya tidak tertukar dengan kuning, jingga, dan merah pada peringatan resmi.
const WARNA = ["#000000", "#2f74b5", "#4aa8e0", "#a5e3f5"];

let kabari = () => {};
export const mulaiGenangan = (saatBerubah: () => void) => void (kabari = saatBerubah);

const ULANG_LAHAN_MS = 30_000;
let lahan: FeatureCollection | null = null;
let lahanGagal = false;
let sedangLahan = false;
async function muatLahan(peta: PetaMapLibre): Promise<void> {
  if (lahan || sedangLahan || lahanGagal) return;
  sedangLahan = true;
  lahan = await fetch("/data/landai.json").then((r) => (r.ok ? (r.json() as Promise<FeatureCollection>) : null)).catch(() => null);
  sedangLahan = false;
  lahanGagal = !lahan;
  if (lahan) peta.getSource<GeoJSONSource>("landai")?.setData(lahan);
  else
    setTimeout(() => {
      lahanGagal = false;
      if (setelan.lapisan.genangan) void muatLahan(peta);
    }, ULANG_LAHAN_MS);
  kabari();
}

const semua = (waktu: Date) =>
  KECAMATAN.map((k) => ({ k, hasil: keadaan.genangan && hitungGenangan(k.kode, keadaan.genangan.data, waktu) })).filter((d): d is { k: Kecamatan; hasil: HasilGenangan } => d.hasil !== null);

const hanya = (kode: string[]): ExpressionSpecification => ["in", ["get", "kode"], ["literal", kode]];

function pasang(peta: PetaMapLibre): void {
  peta.addSource("landai", { type: "geojson", data: lahan ?? KOSONG, maxzoom: 11 });
  peta.addSource("genangan", SUMBER_TITIK);
  peta.addLayer({ id: "genangan-isi", type: "fill", source: "landai", filter: hanya([]), paint: { "fill-opacity": 0.55 } }, "jalan");
  peta.addLayer({ id: "genangan-garis", type: "line", source: "landai", filter: hanya([]), paint: { "line-width": 1.8 } }, "jalan");
  peta.addLayer({
    id: "genangan-nama",
    type: "symbol",
    source: "genangan",
    layout: { "text-field": ["get", "label"], "text-font": HURUF, "text-size": 13, "text-line-height": 1.15, "symbol-sort-key": ["-", 0, ["get", "indikasi"]], "text-padding": 4 },
    paint: { "text-color": TERANG, "text-halo-color": GELAP, "text-halo-width": 2 },
  });
  tanda = "";
}

let tanda = "";
export function gambarGenangan(peta: PetaMapLibre, { waktu, nyala }: KeadaanGerak): void {
  if (!peta.getSource("landai")) {
    if (!nyala.genangan) return;
    pasang(peta);
  }
  for (const id of ["genangan-isi", "genangan-garis", "genangan-nama"]) peta.setLayoutProperty(id, "visibility", nyala.genangan ? "visible" : "none");
  if (!nyala.genangan) return;
  pakaiJenis("genangan");
  void muatLahan(peta);
  const daftar = semua(waktu).filter((d) => d.hasil.indikasi > 0);
  const baru = daftar.map((d) => d.k.kode + d.hasil.indikasi).join();
  if (baru === tanda) return;
  tanda = baru;
  const kode = daftar.map((d) => d.k.kode);
  const warna = ["match", ["get", "kode"], ...daftar.flatMap((d) => [d.k.kode, WARNA[d.hasil.indikasi]!]), WARNA[1]] as unknown as ExpressionSpecification;
  for (const [id, sifat] of [["genangan-isi", "fill-color"], ["genangan-garis", "line-color"]] as const) {
    peta.setFilter(id, hanya(kode));
    peta.setPaintProperty(id, sifat, daftar.length ? warna : WARNA[1]);
  }
  const features = daftar.map(({ k, hasil }): Feature => titik({ label: `${k.nama}\n${NAMA_INDIKASI[hasil.indikasi]}`, indikasi: hasil.indikasi }, [k.lon, k.lat]));
  peta.getSource<GeoJSONSource>("genangan")!.setData({ type: "FeatureCollection", features });
}

const mm = (n: number) => `${koma(n, n < 10 ? 1 : 0)} mm`;
const teksDebit = (h: HasilGenangan) => (h.debit === null ? "belum ada data" : `${koma(h.debit)} m³/s, ${h.debit >= h.tinggi[1] ? "jauh di atas biasanya" : h.debit >= h.tinggi[0] ? "di atas biasanya" : "tidak di atas biasanya"}`);
const dibuka = () => setelan.mode === "bencana" || setelan.lapisan.genangan;

const tombolPeta = () => {
  const nyala = setelan.lapisan.genangan;
  return h("button", { type: "button", class: "tombol", "data-kunci": "nyala-genangan", click: () => aksi.nyalakan("genangan", !nyala) }, nyala ? "Sembunyikan genangan dari peta" : "Tampilkan potensi genangan di peta");
};
const PENJELASAN = "Hitungan buatan Garis Rinjani dari model hujan 24 jam, model debit sungai, dan kelandaian lahan. Bukan peringatan resmi. Selokan, pasang laut, dan tanggul tidak ikut dihitung.";

export function isiGenangan(waktu: Date): Node[] {
  if (!dibuka()) return [catatan(PENJELASAN), tombolPeta()];
  pakaiJenis("genangan");
  const data = semua(waktu);
  const kena = data.filter((d) => d.hasil.indikasi > 0).sort((a, b) => b.hasil.indikasi - a.hasil.indikasi || b.hasil.hujan - a.hasil.hujan);
  const terbanyak = data.length ? data.reduce((a, b) => (b.hasil.hujan > a.hasil.hujan ? b : a)) : null;
  return [
    kena.length
      ? h("div", {}, ...kena.map(({ k, hasil }) => tombolBaris(`genangan-${k.kode}`, { jenis: "kecamatan", kode: k.kode }, h("span", { class: "contoh-genangan", "data-indikasi": String(hasil.indikasi) }), duaBaris(k.nama, `${NAMA_INDIKASI[hasil.indikasi]}. Hujan ${mm(hasil.hujan)}, debit ${teksDebit(hasil)}`))))
      : terbanyak
        ? h("p", { class: "kosong" }, `Model tidak memberi indikasi genangan untuk ${kapanWita(waktu)}. Hujan 24 jam terbanyak ${mm(terbanyak.hasil.hujan)}, di ${terbanyak.k.nama}. Genangan tetap bisa terjadi.`)
        : belumAda("genangan", "Belum ada data hujan 24 jam yang lengkap untuk jam ini."),
    tombolPeta(),
    ...(lahanGagal && setelan.lapisan.genangan ? [h("p", { class: "kosong" }, "Bentuk lahan landai gagal diambil, jadi warnanya belum tampak di peta. Dicoba lagi otomatis.")] : []),
    catatan(PENJELASAN),
    h("dl", {}, barisStatus("genangan")),
    tautan(HALAMAN_RESMI, "Lihat peringatan hujan resmi di BMKG"),
  ];
}

export function isiGenanganKecamatan(kode: string, waktu: Date): Node[] {
  if (!dibuka()) return [];
  pakaiJenis("genangan");
  const hasil = keadaan.genangan && hitungGenangan(kode, keadaan.genangan.data, waktu);
  if (!hasil) return [belumAda("genangan", "Belum ada data hujan 24 jam yang lengkap untuk jam ini.")];
  const curam = hasil.indikasi === 0 && hasil.hujan >= BATAS_HUJAN[0];
  return [
    h("dl", {}, baris("Hasil model", NAMA_INDIKASI[hasil.indikasi]), baris("Hujan 24 jam sampai jam ini", mm(hasil.hujan)), baris("Debit sungai utama", teksDebit(hasil)), baris("Lahan landai", `${hasil.landai}% wilayah kecamatan`)),
    ...(curam ? [catatan("Hujannya cukup banyak, tetapi hampir tidak ada lahan landai di sini. Di lereng, waspadai longsor dan ikuti kabar BMKG serta BPBD.")] : []),
    catatan(PENJELASAN),
    tautan(HALAMAN_RESMI, "Lihat peringatan hujan resmi di BMKG"),
  ];
}
