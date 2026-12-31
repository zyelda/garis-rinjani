import type { GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import { diDalam } from "../bersama/geo";
import type { StatusData, Titik } from "../bersama/tipe";
import { aksi, bagian, baris, catatan, duaBaris, lencana, penafian, tautan, tombolBaris } from "./bagian";
import { h } from "./dom";
import type { KeadaanGerak } from "./gerak";
import { ikon } from "./ikon";
import { GELAP, HURUF, SUMBER_TITIK, TERANG, gambarIkon, titik } from "./lapisan";
import { setelan } from "./setelan";
import { kapanWita } from "./waktu";
import { ZONA } from "./zona";

const HARI_DILIHAT = 7;
const ALAMAT = `https://data.petabencana.id/reports?admin=ID-NB&timeperiod=${HARI_DILIHAT * 86_400}&geoformat=geojson`;
const ULANG_MS = 5 * 60_000;
const SEGAR_MS = 20 * 60_000;
const NAMA: Record<string, string> = { flood: "Banjir", earthquake: "Gempa", wind: "Angin kencang", haze: "Kabut asap", volcano: "Gunung api", fire: "Kebakaran", landslide: "Tanah longsor" };

export interface Laporan {
  id: string;
  jenis: string;
  waktu: string;
  teks: string | null;
  letak: Titik;
}

export function uraiLaporan(isi: unknown): Laporan[] {
  const fitur = (isi as { result?: { features?: unknown } }).result?.features;
  if (!Array.isArray(fitur)) throw new Error("bentuk laporan PetaBencana berubah");
  return (fitur as { geometry?: { coordinates?: number[] }; properties?: Record<string, unknown> }[])
    .flatMap(({ geometry, properties: p }): Laporan[] => {
      const [bujur, lintang] = geometry?.coordinates ?? [];
      if (!p || typeof bujur !== "number" || typeof lintang !== "number" || Number.isNaN(Date.parse(String(p.created_at)))) return [];
      const teks = typeof p.text === "string" ? p.text.trim() : "";
      return [{ id: String(p.pkey), jenis: NAMA[String(p.disaster_type)] ?? "Bencana lain", waktu: String(p.created_at), teks: teks || null, letak: [bujur, lintang] }];
    })
    // Kodenya untuk seluruh NTB, jadi laporan dari Sumbawa dibuang di sini.
    .filter((l) => diDalam(l.letak, ZONA))
    .sort((a, b) => b.waktu.localeCompare(a.waktu));
}

let daftar: Laporan[] | null = null;
let diambil = 0;
let dicoba = 0;
let sibuk = false;
let gagal = false;
let kabari = () => {};
let peta: PetaMapLibre | null = null;

export function mulaiLaporan(saatBerubah: () => void): void {
  kabari = saatBerubah;
}

async function minta(): Promise<void> {
  if (sibuk || document.hidden || Date.now() - dicoba < ULANG_MS) return;
  sibuk = true;
  dicoba = Date.now();
  try {
    const respons = await fetch(ALAMAT, { signal: AbortSignal.timeout(12_000) });
    if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
    daftar = uraiLaporan(await respons.json());
    diambil = Date.now();
    gagal = false;
  } catch {
    gagal = true;
  }
  sibuk = false;
  isiPeta();
  kabari();
}

const isiPeta = () => peta?.getSource<GeoJSONSource>("laporan")?.setData({ type: "FeatureCollection", features: (daftar ?? []).map((l) => titik({ id: l.id, jenis: l.jenis }, l.letak)) });

export function gambarLaporan(aktif: PetaMapLibre, { nyala, sekarang }: KeadaanGerak): void {
  const tampil = nyala.laporan && sekarang;
  if (tampil) void minta();
  if (!aktif.getSource("laporan")) {
    if (!tampil) return;
    peta = aktif;
    aktif.addImage("laporan", gambarIkon("laporan", TERANG), { pixelRatio: 2 });
    aktif.addSource("laporan", SUMBER_TITIK);
    aktif.addLayer({ id: "laporan", type: "symbol", source: "laporan", layout: { "icon-image": "laporan", "icon-allow-overlap": true, "text-field": ["get", "jenis"], "text-font": HURUF, "text-size": 13, "text-anchor": "top", "text-offset": [0, 1], "text-optional": true }, paint: { "text-color": TERANG, "text-halo-color": GELAP, "text-halo-width": 2 } });
    isiPeta();
  }
  aktif.setLayoutProperty("laporan", "visibility", tampil ? "visible" : "none");
}

export const letakLaporan = (id: string) => daftar?.find((l) => l.id === id)?.letak ?? null;
const status = (): StatusData => (!diambil ? "gagal" : gagal || Date.now() - diambil > SEGAR_MS ? "terlambat" : "terbaru");
const sumber = () => tautan("https://petabencana.id", "Buka PetaBencana.id");
const penjelasan = () => catatan("Ditulis warga lewat PetaBencana.id dan belum tentu diperiksa petugas. Tanpa laporan bukan berarti tidak ada kejadian.");

export function isiLaporan(waktu: Date): Node[] {
  requestAnimationFrame(() => void minta());
  const jamLain = Math.abs(waktu.getTime() - Date.now()) > 15 * 60_000;
  return [
    jamLain ? catatan("Laporan warga hanya ada untuk saat ini, jadi titiknya disembunyikan selama peta menampilkan jam lain.") : null,
    daftar?.length ? h("div", {}, ...daftar.map((l) => tombolBaris(`laporan-${l.id}`, { jenis: "laporan", id: l.id }, ikon("laporan", "ikon bahaya"), duaBaris(l.jenis, kapanWita(new Date(l.waktu)))))) : null,
    daftar && !daftar.length ? h("p", { class: "kosong" }, `Belum ada laporan warga di Lombok dalam ${HARI_DILIHAT} hari terakhir.`) : null,
    daftar ? null : h("p", { class: "kosong", role: "status" }, gagal ? "Laporan warga gagal diambil dari PetaBencana.id. Dicoba lagi otomatis." : "Mengambil laporan warga dari PetaBencana.id"),
    diambil ? h("dl", {}, baris("Status", h("span", {}, lencana(status()), `, diambil ${kapanWita(new Date(diambil))}`))) : null,
    penjelasan(),
    setelan.lapisan.laporan ? null : h("button", { type: "button", class: "tombol", "data-kunci": "nyala-laporan", click: () => aksi.nyalakan("laporan") }, "Tampilkan laporan di peta"),
    sumber(),
  ].filter((n) => n !== null);
}

export function kepalaLaporan(id: string) {
  const l = daftar?.find((d) => d.id === id);
  return { tempat: "Pulau Lombok", judul: "Laporan warga", bacaan: l?.jenis ?? "Belum ada data", keterangan: l ? kapanWita(new Date(l.waktu)) : "Laporan ini tidak ada lagi di daftar" };
}

export function isiLaporanSatu(id: string): Node[] {
  const l = daftar?.find((d) => d.id === id);
  return [
    bagian("Isi laporan", h("p", {}, l ? (l.teks ?? "Pelapor tidak menulis keterangan.") : "Laporan ini tidak ada lagi di daftar."), penjelasan()),
    bagian("Asal data", h("dl", {}, baris("Sumber", "PetaBencana.id, CC BY-NC 4.0"), baris("Letak", "Dipilih pelapor di peta, jadi bisa meleset")), sumber()),
    penafian(),
  ];
}
