import type { Feature } from "geojson";
import type { GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import { HALAMAN_BANDARA, waktuTerbang } from "../bersama/penerbangan";
import type { Hasil, Penerbangan, Pesawat, StatusData } from "../bersama/tipe";
import { aksi, bagian, baris, barisStatus, belumAda, catatan, dicek, duaBaris, koma, lencana, penafian, tautan, tombolBaris } from "./bagian";
import { ambilRekaman, awalHari, keadaan } from "./data";
import { h } from "./dom";
import type { KeadaanGerak } from "./gerak";
import { ikon } from "./ikon";
import { GELAP, HURUF, SUMBER_TITIK, TERANG, gambarIkon, titik } from "./lapisan";
import { letakPada, lintasanBaru, posisiBasi, type Lintasan } from "./lintasan";
import { namaArah } from "./matahari";
import { setelan } from "./setelan";
import { jamWita, kapanWita, masihSekarang, sehariWita, tanggalWita } from "./waktu";

const MENIT = 60_000;
export const LETAK_BANDARA: [number, number] = [116.2767, -8.7573];
const ULANG_MS = 30_000;
const SEGAR_MS = 3 * MENIT;
const LANGKAH_MS = 500;

const posisi: { hasil: Hasil<Pesawat[]> | null; sibuk: boolean; gagal: boolean; diminta: number } = { hasil: null, sibuk: false, gagal: false, diminta: 0 };
let kabari = () => {};
let peta: PetaMapLibre | null = null;
let keadaanPeta: KeadaanGerak | null = null;
let detak = 0;

export function mulaiPesawat(saatBerubah: () => void): void {
  kabari = saatBerubah;
  document.addEventListener("visibilitychange", aturDetak);
}

const hidup = () => !document.hidden && keadaanPeta?.nyala.pesawat === true && keadaanPeta.sekarang;

function aturDetak(): void {
  if (!hidup()) {
    clearInterval(detak);
    detak = 0;
    return;
  }
  void minta();
  detak ||= window.setInterval(() => {
    void minta();
    if (posisi.hasil?.data.length) gambarPosisi();
  }, LANGKAH_MS);
}

// Yang digambar untuk jam yang sudah lewat hanya posisi yang benar tercatat, paling lama lima menit sebelumnya.
const JARAK_JEJAK_MS = 5 * MENIT;
const jejak: { awal: number; status: "memuat" | "siap" | "gagal"; data: Pesawat[]; diambil: number } = { awal: 0, status: "siap", data: [], diambil: 0 };
const sudahLewat = (waktu: Date) => !masihSekarang(waktu) && waktu.getTime() < Date.now();

async function bukaJejak(waktu: Date): Promise<void> {
  const awal = awalHari(waktu);
  const [umur, berubah] = [Date.now() - jejak.diambil, waktu.getTime() > jejak.diambil];
  if (jejak.awal === awal && (jejak.status === "memuat" || (jejak.status === "gagal" ? umur < ULANG_MS : !berubah))) return;
  Object.assign(jejak, { awal, status: "memuat", data: [], diambil: Date.now() });
  const isi = await ambilRekaman(awal).catch(() => null);
  if (jejak.awal !== awal) return;
  Object.assign(jejak, { status: isi ? "siap" : "gagal", data: isi?.jejak ?? [] });
  gambarPosisi();
  kabari();
}

function jejakPada(waktu: Date): Pesawat[] {
  const t = waktu.getTime();
  const terakhir = new Map<string, Pesawat>();
  for (const p of jejak.data) {
    const pada = Date.parse(p.posisiPada);
    if (pada <= t && pada > t - JARAK_JEJAK_MS && p.posisiPada > (terakhir.get(p.hex)?.posisiPada ?? "")) terakhir.set(p.hex, p);
  }
  return [...terakhir.values()];
}
const tampil = (waktu: Date) => (masihSekarang(waktu) ? (posisi.hasil?.data ?? []) : sudahLewat(waktu) ? jejakPada(waktu) : []);

const lintasan = new Map<string, Lintasan>();

async function minta(): Promise<void> {
  if (posisi.sibuk || Date.now() - posisi.diminta < ULANG_MS) return;
  posisi.sibuk = true;
  posisi.diminta = Date.now();
  try {
    const respons = await fetch("/api/pesawat", { signal: AbortSignal.timeout(12_000) });
    if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
    const hasil = (await respons.json()) as Hasil<Pesawat[]>;
    posisi.gagal = hasil.status === "gagal";
    if (!posisi.gagal) terima(hasil);
  } catch {
    posisi.gagal = true;
  }
  posisi.sibuk = false;
  gambarPosisi();
  kabari();
}

function terima(hasil: Hasil<Pesawat[]>): void {
  const lama = new Map((posisi.hasil?.data ?? []).map((p) => [p.hex, p]));
  for (const hex of lintasan.keys()) if (!hasil.data.some((p) => p.hex === hex)) lintasan.delete(hex);
  for (const p of hasil.data) {
    const sebelum = lama.get(p.hex);
    const baru = sebelum && lintasanBaru(letakKini(sebelum), sebelum, p, Date.now());
    if (baru) lintasan.set(p.hex, baru);
  }
  posisi.hasil = hasil;
}

const letakKini = (p: Pesawat) => letakPada(p, keadaanPeta?.bergerak && keadaanPeta.sekarang ? lintasan.get(p.hex) : undefined, Date.now());
const basi = (p: Pesawat) => posisiBasi(p, Date.now());
const namaPesawat = (p: Pesawat) => p.panggilan ?? p.hex.toUpperCase();
const cariPesawat = (hex: string, waktu: Date) => tampil(waktu).find((p) => p.hex === hex) ?? null;
export const letakPesawat = (hex: string): [number, number] | null => {
  const p = cariPesawat(hex, keadaanPeta?.waktu ?? new Date());
  return p && letakKini(p);
};

let tandaPosisi = "";
function gambarPosisi(): void {
  const sumber = peta?.getSource<GeoJSONSource>("pesawat");
  if (!sumber) return;
  const features = tampil(keadaanPeta?.waktu ?? new Date()).map((p): Feature => titik({ hex: p.hex, putar: p.arah ?? 0, basi: basi(p), nama: basi(p) ? `${namaPesawat(p)}\nposisi terakhir ${jamWita(new Date(p.posisiPada))}` : namaPesawat(p) }, letakKini(p)));
  const tanda = JSON.stringify(features);
  if (tanda === tandaPosisi) return;
  tandaPosisi = tanda;
  sumber.setData({ type: "FeatureCollection", features });
}

const TIDAK_JALAN = /tidak beroperasi|dibatalkan/;
const terbangSetelah = (arah: Penerbangan["arah"], waktu: Date, sebelumMs = 0): Penerbangan[] =>
  (keadaan.penerbangan?.data ?? []).filter((p) => p.arah === arah && Date.parse(waktuTerbang(p)) >= waktu.getTime() - sebelumMs).sort((a, b) => waktuTerbang(a).localeCompare(waktuTerbang(b)));

function labelBandara(waktu: Date): string {
  const p = terbangSetelah("datang", waktu).find((d) => !d.nyata && !TIDAK_JALAN.test(d.status) && sehariWita(new Date(waktuTerbang(d)), waktu));
  return `Bandara Lombok${p ? `\nTiba berikutnya ${jamWita(new Date(waktuTerbang(p))).replace(" WITA", "")}` : ""}`;
}

function pasang(aktif: PetaMapLibre): void {
  peta = aktif;
  aktif.addImage("bandara", gambarIkon("bandara", TERANG), { pixelRatio: 2 });
  aktif.addImage("pesawat", gambarIkon("pesawat", TERANG), { pixelRatio: 2 });
  aktif.addSource("bandara", SUMBER_TITIK);
  aktif.addSource("pesawat", SUMBER_TITIK);
  const huruf = { "text-color": TERANG, "text-halo-color": GELAP, "text-halo-width": 2 };
  aktif.addLayer({ id: "bandara", type: "symbol", source: "bandara", layout: { "icon-image": "bandara", "icon-anchor": "bottom", "icon-allow-overlap": true, "text-field": ["get", "nama"], "text-font": HURUF, "text-size": 13, "text-anchor": "top", "text-line-height": 1.15, "text-optional": true }, paint: huruf });
  aktif.addLayer({
    id: "pesawat",
    type: "symbol",
    source: "pesawat",
    layout: { "icon-image": "pesawat", "icon-rotate": ["get", "putar"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "text-field": ["get", "nama"], "text-font": HURUF, "text-size": 13, "text-anchor": "top", "text-offset": [0, 1.2], "text-line-height": 1.15, "text-optional": true },
    paint: { ...huruf, "icon-opacity": ["case", ["get", "basi"], 0.55, 1] },
  });
  tandaBandara = tandaPosisi = "";
}

let tandaBandara = "";
export function gambarPesawat(aktif: PetaMapLibre, kini: KeadaanGerak): void {
  keadaanPeta = kini;
  if (!aktif.getSource("bandara")) {
    if (!kini.nyala.pesawat) return;
    pasang(aktif);
  }
  for (const id of ["bandara", "pesawat"]) aktif.setLayoutProperty(id, "visibility", kini.nyala.pesawat ? "visible" : "none");
  const nama = labelBandara(kini.waktu);
  if (nama !== tandaBandara) {
    tandaBandara = nama;
    aktif.getSource<GeoJSONSource>("bandara")!.setData(titik({ nama }, LETAK_BANDARA));
  }
  if (kini.nyala.pesawat && sudahLewat(kini.waktu)) void bukaJejak(kini.waktu);
  aturDetak();
  gambarPosisi();
}

const statusPosisi = (): StatusData => (!posisi.hasil?.diambilPada ? "gagal" : posisi.gagal || Date.now() - Date.parse(posisi.hasil.diambilPada) > SEGAR_MS ? "terlambat" : "terbaru");
export const barisStatusPesawat = () => baris("Posisi pesawat", posisi.hasil || posisi.gagal ? h("span", {}, lencana(statusPosisi()), posisi.hasil?.diambilPada ? `, diambil ${kapanWita(new Date(posisi.hasil.diambilPada))}` : "") : "Diambil saat lapisan pesawat menyala");

function barisTerbang(p: Penerbangan): HTMLElement {
  const kapan = new Date(waktuTerbang(p));
  const geser = kapan.getTime() !== Date.parse(p.jadwal) ? `, jadwal ${jamWita(new Date(p.jadwal)).replace(" WITA", "")}` : "";
  return h(
    "li",
    { class: "langkah terbang" },
    h("span", { class: "angka" }, jamWita(kapan).replace(" WITA", ""), sehariWita(kapan, new Date()) ? null : h("span", { class: "meta" }, tanggalWita(kapan))),
    h("span", {}, p.kota, h("span", { class: "meta" }, `${p.nomor}${p.maskapai ? ` ${p.maskapai}` : ""}, ${p.status}${geser}`)),
  );
}

const SEBELUM_MS = 60 * MENIT;
function papan(arah: Penerbangan["arah"], waktu: Date, jumlah: number, sebelumMs: number): HTMLElement {
  const daftar = terbangSetelah(arah, waktu, sebelumMs).slice(0, jumlah);
  return daftar.length ? h("ul", { class: "daftar" }, ...daftar.map(barisTerbang)) : belumAda("penerbangan", `Belum ada jadwal ${arah === "datang" ? "kedatangan" : "keberangkatan"} lagi untuk jam ini di papan bandara.${dicek("penerbangan")}`);
}

const TAUTAN_ADSB = () => h("p", { class: "meta catatan berita-lain" }, "Sumber posisi: ", h("a", { href: "https://adsb.fi", target: "_blank", rel: "noopener" }, "adsb.fi"), ", ", h("a", { href: "https://adsb.lol", target: "_blank", rel: "noopener" }, "adsb.lol"), ", ", h("a", { href: "https://opensky-network.org", target: "_blank", rel: "noopener" }, "OpenSky Network"), ".");

function tanpaJejak(waktu: Date): string {
  if (waktu.getTime() > Date.now()) return "Posisi pesawat untuk waktu yang belum terjadi tidak bisa ditampilkan.";
  if (jejak.status === "memuat") return "Mengambil rekaman posisi pesawat";
  if (jejak.status === "gagal") return "Rekaman posisi pesawat gagal diambil. Dicoba lagi otomatis.";
  return `Belum ada posisi pesawat yang terekam dalam 5 menit sebelum ${kapanWita(waktu)}.`;
}

function isiPosisi(waktu: Date): Node[] {
  const jamLain = !masihSekarang(waktu);
  if (sudahLewat(waktu)) void bukaJejak(waktu);
  const daftar = tampil(waktu);
  const sumber = posisi.hasil?.sumber ?? "";
  const isi = jamLain && !daftar.length
    ? h("p", { class: "kosong" }, tanpaJejak(waktu))
    : daftar.length
      ? h("div", {}, ...daftar.map((p) => tombolBaris(`pesawat-${p.hex}`, { jenis: "pesawat", hex: p.hex }, ikon("pesawat"), duaBaris(namaPesawat(p), `${basi(p) ? "Posisi terakhir" : "Posisi"} ${jamWita(new Date(p.posisiPada))}`))))
      : posisi.hasil
        ? h("p", { class: "kosong" }, `Belum ada posisi pesawat di sekitar Lombok pada data ${sumber}, dicek ${kapanWita(new Date(posisi.hasil.diambilPada!))}.`)
        : posisi.gagal
          ? h("p", { class: "kosong" }, "Posisi pesawat gagal diambil dari adsb.fi, adsb.lol, dan OpenSky. Dicoba lagi otomatis.")
          : h("p", { class: "kosong" }, posisi.sibuk ? "Mengambil posisi pesawat" : "Posisinya diambil setelah lapisan pesawat menyala.");
  return [isi, catatan("Posisi berasal dari penerima sinyal milik relawan. Belum ada penerima yang menjangkau langit Lombok, jadi daftar ini sering kosong walau ada pesawat lewat. Arsipnya tidak lengkap, karena posisi hanya direkam saat ada pengunjung."), TAUTAN_ADSB()];
}

const papanGagal = (): Node[] => [belumAda("penerbangan", ""), tautan(HALAMAN_BANDARA, "Lihat papan di situs bandara")];

export const isiPesawatRingkas = (waktu: Date): Node[] => [
  ...(keadaan.penerbangan
    ? [h("p", { class: "meta" }, "Kedatangan"), papan("datang", waktu, 3, 0), h("p", { class: "meta catatan" }, "Keberangkatan"), papan("berangkat", waktu, 3, 0)]
    : papanGagal()),
  tombolBaris("bandara", { jenis: "bandara" }, ikon("bandara"), duaBaris("Papan Bandara Lombok", "Semua kedatangan, keberangkatan, dan posisi pesawat")),
  ...(setelan.lapisan.pesawat ? [] : [h("button", { type: "button", class: "tombol", "data-kunci": "nyala-pesawat", click: () => aksi.nyalakan("pesawat") }, "Tampilkan pesawat dan bandara di peta")]),
];

export function kepalaBandara(waktu: Date) {
  const berikut = (["datang", "berangkat"] as const).map((arah) => terbangSetelah(arah, waktu).find((p) => !p.nyata && !TIDAK_JALAN.test(p.status))).filter((p) => p !== undefined).sort((a, b) => waktuTerbang(a).localeCompare(waktuTerbang(b)))[0];
  if (!berikut) return { tempat: "Bandara Lombok", judul: "Penerbangan berikutnya", bacaan: "Belum ada data", keterangan: keadaan.penerbangan ? "Tidak ada jadwal lagi di papan bandara" : "Papan bandara belum terbaca" };
  return { tempat: "Bandara Lombok", judul: "Penerbangan berikutnya", bacaan: kapanWita(new Date(waktuTerbang(berikut))), keterangan: `${berikut.nomor} ${berikut.arah === "datang" ? "dari" : "ke"} ${berikut.kota}` };
}

const SEMUA = 40;
export const isiBandara = (waktu: Date): Node[] => [
  ...(keadaan.penerbangan
    ? [bagian("Kedatangan", papan("datang", waktu, SEMUA, SEBELUM_MS)), bagian("Keberangkatan", papan("berangkat", waktu, SEMUA, SEBELUM_MS))]
    : [bagian("Papan penerbangan", ...papanGagal())]),
  bagian("Posisi pesawat", ...isiPosisi(waktu)),
  bagian(
    "Asal data",
    h("dl", {}, baris("Jadwal", "Papan informasi resmi Bandara Internasional Lombok. Statusnya yang terakhir tercatat"), barisStatus("penerbangan"), barisStatusPesawat(), baris("Arsip", "Tidak lengkap, karena hanya direkam saat ada pengunjung")),
    tautan(HALAMAN_BANDARA, "Lihat papan di situs bandara"),
  ),
  catatan("Untuk perjalanan, pastikan lagi ke maskapai atau bandara."),
];

export function kepalaPesawat(hex: string, waktu: Date) {
  const p = cariPesawat(hex, waktu);
  if (!p) return { tempat: "Pulau Lombok", judul: "Pesawat", bacaan: "Belum ada data", keterangan: "Pesawat ini tidak ada lagi di data terbaru" };
  return { tempat: "Pulau Lombok", judul: `${basi(p) ? "Posisi terakhir" : "Posisi"} ${kapanWita(new Date(p.posisiPada))}`, bacaan: namaPesawat(p), keterangan: p.ketinggianKaki === null ? "Ketinggian belum ada data" : `Ketinggian ${koma(Math.round(p.ketinggianKaki * 0.3048), 0)} m` };
}

export function isiPesawat(hex: string, waktu: Date): Node[] {
  const p = cariPesawat(hex, waktu);
  if (!p) return [h("p", { class: "kosong" }, "Sinyalnya tidak diterima lagi. Pesawatnya bisa sudah mendarat atau keluar jangkauan penerima."), penafian()];
  return [
    bagian("Rincian", h("dl", {}, baris("Tipe", p.tipe ?? "Belum ada data"), baris("Kecepatan", p.kecepatanKnot === null ? "Belum ada data" : `${koma(p.kecepatanKnot * 1.852, 0)} km/jam`), baris("Mengarah ke", p.arah === null ? "Belum ada data" : namaArah(p.arah)), baris("Kode pesawat", p.hex.toUpperCase()))),
    bagian("Asal data", h("dl", {}, baris("Jenis", `Pengamatan sinyal ADS-B, ${masihSekarang(waktu) ? posisi.hasil!.sumber : "dari arsip"}`), barisStatusPesawat()), TAUTAN_ADSB()),
    penafian(),
  ];
}
