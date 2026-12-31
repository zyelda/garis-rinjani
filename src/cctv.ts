import type { Map as PetaMapLibre } from "maplibre-gl";
import { aksi, bagian, baris, catatan, duaBaris, penafian, tautan, tombolBaris } from "./bagian";
import simpang from "./data/cctv.json";
import { h } from "./dom";
import type { KeadaanGerak } from "./gerak";
import { ikon } from "./ikon";
import { GELAP, HURUF, SUMBER_TITIK, TERANG, gambarIkon, titik } from "./lapisan";
import { setelan } from "./setelan";

const PORTAL = "https://cctv.mataramkota.go.id/cctv";
const cari = (id: string) => simpang.find((s) => s.id === id);
export const letakCctv = (id: string): [number, number] | null => {
  const s = cari(id);
  return s ? [s.bujur, s.lintang] : null;
};

export function gambarCctv(peta: PetaMapLibre, { nyala }: KeadaanGerak): void {
  if (!peta.getSource("cctv")) {
    if (!nyala.cctv) return;
    peta.addImage("kamera", gambarIkon("kamera", TERANG), { pixelRatio: 2 });
    peta.addSource("cctv", { ...SUMBER_TITIK, data: { type: "FeatureCollection", features: simpang.map((s) => titik({ id: s.id, nama: s.nama }, [s.bujur, s.lintang])) } });
    peta.addLayer({
      id: "cctv",
      type: "symbol",
      source: "cctv",
      minzoom: 10,
      layout: { "icon-image": "kamera", "icon-size": 0.9, "icon-padding": 0, "text-field": ["step", ["zoom"], "", 13.5, ["get", "nama"]], "text-font": HURUF, "text-size": 13, "text-anchor": "top", "text-offset": [0, 1], "text-optional": true },
      paint: { "text-color": TERANG, "text-halo-color": GELAP, "text-halo-width": 2 },
    });
  }
  peta.setLayoutProperty("cctv", "visibility", nyala.cctv ? "visible" : "none");
}

const jumlah = (n: number) => `${n} kamera`;
const penjelasan = () => catatan("Kamera milik Dinas Perhubungan Kota Mataram. Videonya dibuka di situs mereka, dan ada kamera yang bisa sedang mati.");

export const isiCctv = (): Node[] => [
  h("div", {}, ...simpang.map((s) => tombolBaris(`cctv-${s.id}`, { jenis: "cctv", id: s.id }, ikon("kamera"), duaBaris(s.nama, jumlah(s.kamera))))),
  penjelasan(),
  setelan.lapisan.cctv || setelan.tampilan === "lalin" ? catatan("Letaknya tampak di Mataram setelah peta didekatkan.") : h("button", { type: "button", class: "tombol", "data-kunci": "nyala-cctv", click: () => aksi.nyalakan("cctv") }, "Tampilkan kamera di peta"),
];

export const kepalaCctv = (id: string) => ({ tempat: cari(id)?.nama ?? "Kota Mataram", judul: "Kamera lalu lintas", bacaan: "", keterangan: "Kota Mataram" });

export const isiCctvSatu = (id: string): Node[] => [
  bagian("Lihat videonya", h("p", {}, "Video langsungnya ada di portal Dinas Perhubungan Kota Mataram. Cari nama simpang ini di sana."), tautan(PORTAL, "Buka portal CCTV Mataram")),
  bagian("Rincian", h("dl", {}, baris("Simpang", cari(id)?.nama ?? "Belum ada data"), baris("Jumlah", cari(id) ? jumlah(cari(id)!.kamera) : "Belum ada data"), baris("Pemilik", "Dinas Perhubungan Kota Mataram"))),
  penjelasan(),
  penafian(),
];
