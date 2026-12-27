import "maplibre-gl/dist/maplibre-gl.css";
import type { VectorTileSource } from "maplibre-gl";
import "./gaya.css";
import { aksi } from "./bagian";
import { aturCitra, perbaruiCitra, putarAwan, tulisCatatan } from "./citra";
import { awalHari, gempaDekat, hariArsip, keadaan, keadaanKini, kunciGempa, kunciPanas, langkahPada, lihatWaktu, mulaiData, panasPada, peringatanPada, slotDilihat } from "./data";
import { ambilEl, h } from "./dom";
import { PenjagaKelancaran } from "./fps";
import { GarisRinjani, type KejadianGaris } from "./garis";
import { gambarGerak, modulGerak, saatGerakBerubah } from "./gerak";
import { bedaHari, gambarHari, pasangHari } from "./hari";
import { ikon, kodeHujan } from "./ikon";
import { keadaanAwan } from "./keadaan-citra";
import { bacaPerangkat, setingkatDiBawah, tingkatAwal, type Tingkat } from "./kualitas";
import { gelombangGempa, isiLapisan, isiLingkungan, kecamatanDi, pasangLapisan, sorotKecamatan, tampilkanLapisan, type NamaLapisan } from "./lapisan";
import { aturPosisi, geserIsi, ruangTertutup } from "./lembar";
import { cahayaUntuk, namaArah, namaFase, posisiBulan, posisiMatahari } from "./matahari";
import { catatanLapisan, lapisanUntuk, type NamaMode } from "./mode";
import { NAMA_LAPISAN, NAMA_MODE } from "./nama";
import { cariKecamatan, gambarPanel, type Pilihan } from "./panel";
import { teksCitraAwan } from "./panel-lingkungan";
import { buatPeta, kameraPulau, terapkanCahaya, terapkanKualitas } from "./peta";
import { KAWAH_BARUJARI } from "./rinjani";
import { setelan, simpanSetelan } from "./setelan";
import { jagaUbin } from "./ubin";
import { adaUbin } from "./ubin-lombok";
import { MENIT_SEHARI, jamWita, masihSekarang, menitWita, padaMenitWita, sehariWita, tanggalWita } from "./waktu";
import { KECAMATAN } from "../bersama/bmkg";
import { TITIK_LAUT, TITIK_UDARA } from "../bersama/lingkungan";

const penggeser = ambilEl<HTMLInputElement>("penggeser");
const tombolSekarang = ambilEl<HTMLButtonElement>("sekarang");
const tombolMuatUlang = ambilEl<HTMLButtonElement>("muat-ulang");
const tombolPeringatan = ambilEl<HTMLButtonElement>("peringatan-aktif");
const tombolGempa = ambilEl<HTMLButtonElement>("gempa-baru");
const tombolKeSekarang = ambilEl<HTMLButtonElement>("ke-sekarang");
const pesan = ambilEl("pesan");
const gerakDikurangi = matchMedia("(prefers-reduced-motion: reduce)");
const garis = new GarisRinjani(ambilEl("garis"));

let waktu = new Date();
let mengikutiSekarang = true;
// Mode Malam yang dibuka siang hari memindahkan jam peta sendiri, dan keluar dari mode itu mengembalikannya.
let jamDipindah = false;
// Isi lembar dari yang pertama dibuka. Kosong berarti lembar tertutup dan peta terlihat penuh.
let tumpukan: Pilihan[] = [];
const terbuka = (): Pilihan | null => tumpukan.at(-1) ?? null;
let versiData = 0;
// Kabar pesawat datang tiap 30 detik dan tidak perlu menyusun ulang lapisan peta lain, jadi hitungannya dipisah.
let versiGerak = 0;
const versiIsi = () => `${versiData}.${versiGerak}`;
let peta: ReturnType<typeof buatPeta> | null = null;
let gayaSiap = false;
let siapDalamMs: number | null = null;
let sedangUkur = false;
let ubinGagal = false;
let tingkat: Tingkat = setelan.kualitas === "otomatis" ? tingkatAwal(bacaPerangkat()) : setelan.kualitas;
const penjaga = new PenjagaKelancaran();

const NAMA_SUMBER: Record<string, string> = {
  citra: "citra satelit",
  medan: "medan 3D",
  "medan-bayangan": "bayangan bukit",
  osm: "jalan dan nama tempat",
  kecamatan: "batas kecamatan",
};

function tampilkanPesan(teks: string, gagal: boolean): void {
  ambilEl("isi-pesan").textContent = teks;
  pesan.dataset.jenis = gagal ? "gagal" : "memuat";
  tombolMuatUlang.hidden = !gagal;
  pesan.hidden = false;
}

function kejadianHariIni(): KejadianGaris[] {
  const awal = padaMenitWita(waktu, 0).getTime();
  const menit = (iso: string) => (Date.parse(iso) - awal) / 60_000;
  const jepit = (m: number) => Math.min(MENIT_SEHARI, Math.max(0, m));
  return [
    ...(keadaan.peringatan?.data ?? [])
      .filter((p) => p.kecamatan.length && menit(p.habis) > 0 && menit(p.berlaku) < MENIT_SEHARI)
      .map((p) => ({ jenis: "peringatan" as const, mulai: jepit(menit(p.berlaku)), selesai: jepit(menit(p.habis)) })),
    ...gempaDekat()
      .filter((g) => sehariWita(new Date(g.waktu), waktu))
      .map((g) => ({ jenis: "gempa" as const, mulai: menit(g.waktu), selesai: menit(g.waktu) })),
  ];
}

let tandaLapisan = "";
function perbaruiLapisan(malam: boolean): void {
  if (!peta || !gayaSiap) return;
  // Isi lapisan hanya berganti saat langkah prakiraan, peringatan, atau datanya berganti.
  const langkah = KECAMATAN.map((k) => langkahPada(k.kode, waktu)?.[0]).find((t) => t);
  const tanda = [versiData, langkah, malam, peringatanPada(waktu).map((p) => p.id), gempaDekat().filter((g) => Date.parse(g.waktu) <= waktu.getTime()).length].join("|");
  if (tanda === tandaLapisan) return;
  tandaLapisan = tanda;
  isiLapisan(peta, waktu, malam);
}

let tandaLingkungan = "";
function perbaruiLingkungan(): void {
  if (!peta || !gayaSiap) return;
  const tanda = [versiData, Math.round(waktu.getTime() / 3_600_000), panasPada(waktu).length].join("|");
  if (tanda === tandaLingkungan) return;
  tandaLingkungan = tanda;
  isiLingkungan(peta, waktu);
}

// Lembar yang terbuka ikut menyalakan lapisannya, supaya titik yang sedang dibaca tampak di peta.
function terapkanLapisan(): void {
  if (!peta || !gayaSiap) return;
  for (const nama of Object.keys(NAMA_LAPISAN) as NamaLapisan[]) tampilkanLapisan(peta, nama, menyala(nama));
  tandaiMode();
  // Citra NASA menunggu peta dasar selesai, supaya tidak berebut jaringan pada pembukaan pertama.
  if (siapDalamMs !== null) void aturCitra(peta, () => waktu, saatCitraBerubah).then(jadwalkan);
  perbaruiGerak();
  void perbaruiHujan();
}

function menyala(nama: NamaLapisan): boolean {
  const dibuka = terbuka()?.jenis;
  return setelan.lapisan[nama] || nama === (dibuka === "bandara" ? "pesawat" : dibuka);
}

function perbaruiGerak(): void {
  if (!peta || !gayaSiap || siapDalamMs === null) return;
  gambarGerak(peta, {
    waktu,
    sekarang: masihSekarang(waktu),
    bergerak: setelan.gerak && !gerakDikurangi.matches,
    nyala: { berita: menyala("berita"), lalin: menyala("lalin"), pesawat: menyala("pesawat"), genangan: menyala("genangan") },
  });
}

function saatCitraBerubah(hanyaPutaran: boolean): void {
  tulisCatatan();
  const jam = document.getElementById("jam-awan");
  if (jam) jam.textContent = teksCitraAwan(waktu);
  document.getElementById("putar-awan")?.setAttribute("aria-disabled", String(keadaanAwan.putar !== null || (keadaanAwan.tampil ?? keadaanAwan.terbaru) === null));
  if (!hanyaPutaran) jadwalkan();
}

const JAM_MALAM = 20 * 60;
const tombolMode = new Map<NamaMode, HTMLButtonElement>();

// Garis penandanya bergeser dari mode lama, jadi mata mengikuti perpindahannya.
function geserPenanda(lama: HTMLElement, baru: HTMLElement): void {
  if (gerakDikurangi.matches || lama === baru || lama.offsetTop !== baru.offsetTop) return;
  baru.animate([{ transform: `translateX(${lama.offsetLeft - baru.offsetLeft}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.2, 0, 0, 1)", pseudoElement: "::after" });
}

function tandaiMode(): void {
  for (const [nama, tombol] of tombolMode) tombol.setAttribute("aria-pressed", String(nama === setelan.mode));
  const catatan = [jamDipindah && "Jam peta dipindah ke 20.00 WITA, karena cahaya malam baru tampak setelah matahari terbenam.", catatanLapisan(setelan.lapisan)].filter(Boolean).join(" ");
  const el = ambilEl("catatan-mode");
  if (el.textContent !== catatan) el.textContent = catatan;
}

function pindahKeMalam(): void {
  if (posisiMatahari(waktu).ketinggian < -0.833) return;
  jamDipindah = true;
  mengikutiSekarang = false;
  waktu = padaMenitWita(waktu, JAM_MALAM);
}

function pakaiMode(nama: NamaMode): void {
  const lama = setelan.mode;
  setelan.mode = nama;
  setelan.lapisan = lapisanUntuk(nama);
  simpanSetelan();
  if (nama === "malam") pindahKeMalam();
  else if (jamDipindah) kembaliKeSekarang();
  terapkanLapisan();
  geserPenanda(tombolMode.get(lama)!, tombolMode.get(nama)!);
  tampilkan();
}

let hujan: typeof import("./hujan") | null = null;
let kekuatanHujan = 0;
async function perbaruiHujan(): Promise<void> {
  const pusat = peta?.getCenter();
  const kini = terbuka();
  const kode =
    kini?.jenis === "kecamatan"
      ? kini.kode
      : pusat && [...KECAMATAN].sort((a, b) => Math.hypot(a.lon - pusat.lng, a.lat - pusat.lat) - Math.hypot(b.lon - pusat.lng, b.lat - pusat.lat))[0]!.kode;
  const cuaca = kode ? (langkahPada(kode, waktu)?.[2] ?? null) : null;
  const boleh = tingkat === "tinggi" && setelan.lapisan.cuaca && setelan.gerak && !gerakDikurangi.matches && siapDalamMs !== null && !sedangUkur;
  const baru = boleh && kodeHujan(cuaca) ? (cuaca! >= 95 || cuaca === 65 ? 1 : cuaca === 63 ? 0.75 : 0.45) : 0;
  if (baru === kekuatanHujan) return;
  kekuatanHujan = baru;
  if (!baru) return hujan?.hentikanHujan();
  hujan ??= await import("./hujan").catch(() => null);
  if (kekuatanHujan) hujan?.mulaiHujan(ambilEl("wadah-peta"), kekuatanHujan);
}

function terapkanTema(siang: boolean): void {
  const terang = setelan.tema === "otomatis" ? siang : setelan.tema === "terang";
  document.documentElement.dataset.tema = terang ? "siang" : "malam";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", terang ? "#E9ECE7" : "#101B1A");
}

let sumberTampil = keadaan;
let hariLain = false;
function tampilkan(): void {
  lihatWaktu(waktu);
  if (hariLain !== (bedaHari(waktu) !== 0)) {
    hariLain = !hariLain;
    perbaruiPeringatanAktif();
    perbaruiGempaBaru();
  }
  if (sumberTampil !== keadaan) {
    sumberTampil = keadaan;
    versiData++;
  }
  const matahari = posisiMatahari(waktu);
  const bulan = posisiBulan(waktu);
  const siang = matahari.ketinggian > -0.833;
  const derajat = Math.round(matahari.ketinggian);
  const fase = namaFase(matahari);
  const letak = derajat >= 0 ? `matahari ${derajat}° di ${namaArah(matahari.azimut)}` : bulan.ketinggian > 0 ? `bulan ${Math.round(bulan.ketinggian)}°, terang ${Math.round(bulan.terang * 100)}%` : `matahari ${-derajat}° di bawah ufuk`;
  ambilEl("jam").textContent = jamWita(waktu);
  ambilEl("fase").textContent = `${fase}, ${letak}`;
  const menit = menitWita(waktu);
  const beda = (waktu.getTime() - Date.now()) / 60_000;
  const hari = bedaHari(waktu);
  const kapan = `${hari ? `${tanggalWita(waktu)}, ` : ""}${jamWita(waktu)}`;
  penggeser.value = String(menit);
  penggeser.setAttribute("aria-valuetext", `${kapan}, ${fase}${Math.abs(beda) < 5 ? "" : beda > 0 ? ", bagian prakiraan" : ", sudah lewat"}`);
  gambarHari(waktu);
  tombolSekarang.disabled = mengikutiSekarang;
  tombolKeSekarang.hidden = mengikutiSekarang || tumpukan.length > 0;
  tombolKeSekarang.textContent = `Peta ${hari ? kapan : `jam ${kapan}`}, kembali ke sekarang`;
  terapkanTema(siang);
  garis.gambar({ waktu, ketinggianMatahari: matahari.ketinggian, bulan, kejadian: kejadianHariIni(), slotTerekam: slotDilihat(), batas: hari > 0 ? 0 : hari < 0 ? MENIT_SEHARI : menitWita(new Date()) });
  const kini = terbuka();
  if (kini) gambarPanel(kini, waktu, versiIsi());
  const cahaya = cahayaUntuk(matahari.ketinggian, bulan);
  if (peta && gayaSiap) terapkanCahaya(peta, matahari, cahaya);
  perbaruiLapisan(!siang);
  perbaruiLingkungan();
  perbaruiGerak();
  perbaruiCitra(waktu, matahari.ketinggian, cahaya.terangCitra);
  void perbaruiHujan();
}

let bingkai = 0;
function jadwalkan(): void {
  cancelAnimationFrame(bingkai);
  bingkai = requestAnimationFrame(tampilkan);
}

// Terpisah dari jadwalkan(), supaya data yang baru tiba tidak menghentikan gerak kembali di tengah jalan.
let gerakKembali = 0;
function kembaliKeSekarang(): void {
  mengikutiSekarang = true;
  jamDipindah = false;
  tandaiMode();
  // Tanggalnya berpindah seketika dan hanya jamnya yang bergerak, supaya siang dan malam tidak berkedip bergantian.
  if (bedaHari(waktu)) waktu = padaMenitWita(new Date(), menitWita(waktu));
  const awal = waktu.getTime();
  const tujuan = Date.now();
  if (gerakDikurangi.matches) {
    waktu = new Date(tujuan);
    return jadwalkan();
  }
  const mulai = performance.now();
  const langkah = (kini: number) => {
    if (!mengikutiSekarang) return;
    const t = Math.min(1, (kini - mulai) / 900);
    waktu = new Date(awal + (tujuan - awal) * t);
    tampilkan();
    if (t < 1) gerakKembali = requestAnimationFrame(langkah);
  };
  cancelAnimationFrame(gerakKembali);
  gerakKembali = requestAnimationFrame(langkah);
}

function pakaiTingkat(baru: Tingkat): void {
  tingkat = baru;
  if (peta && gayaSiap) terapkanKualitas(peta, tingkat);
  void perbaruiHujan();
}

const lamaGerak = () => (gerakDikurangi.matches ? 0 : 900);

type Kamera = Pick<ReturnType<typeof kameraPulau>, "zoom" | "bearing"> & { center: [number, number] };
let kameraSebelum: Kamera | null = null;

function arahkanKe(letak: [number, number], zoom: number): void {
  peta?.easeTo({ center: letak, zoom, padding: ruangTertutup(), duration: lamaGerak() });
}

// Pandangan semula dikembalikan, kecuali petanya sudah digeser sendiri selama lembar terbuka.
function pulihkanKamera(): void {
  if (!peta) return;
  const ruang = ruangTertutup();
  const kamera = kameraSebelum && { ...kameraSebelum };
  // Pandangan seluruh pulau dikecilkan secukupnya, supaya pulaunya tetap utuh di samping pop up.
  if (kamera && kamera.zoom <= kameraPulau(peta).zoom + 0.2) kamera.zoom = Math.min(kamera.zoom, kameraPulau(peta, ruang).zoom);
  peta.easeTo({ ...kamera, padding: ruang, duration: lamaGerak() });
}

let dalamRiwayat = 0;
let menungguRiwayat = false;

// Tiap tingkat lembar punya satu langkah riwayat, supaya tombol Kembali di HP menutup lembar dan bukan situsnya.
function samakanRiwayat(): void {
  if (menungguRiwayat) return;
  while (dalamRiwayat < tumpukan.length) history.pushState({ dalam: ++dalamRiwayat }, "");
  if (dalamRiwayat > tumpukan.length) {
    menungguRiwayat = true;
    history.go(tumpukan.length - dalamRiwayat);
  }
}

let fokusSebelum: HTMLElement | null = null;

function pilih(baru: Pilihan, letak?: [number, number]): void {
  const lama = terbuka();
  if (!lama) {
    fokusSebelum = document.activeElement as HTMLElement | null;
    const pusat = peta?.getCenter();
    kameraSebelum = peta && pusat ? { center: [pusat.lng, pusat.lat], zoom: peta.getZoom(), bearing: peta.getBearing() } : null;
  }
  if (!lama || JENIS_ALAT.includes(baru.jenis)) tumpukan = [baru];
  else if (lama.jenis === "ringkasan") tumpukan.push(baru);
  else tumpukan[tumpukan.length - 1] = baru;
  samakanRiwayat();
  bukaLembar(letak);
}

function mundur(): void {
  tumpukan.pop();
  samakanRiwayat();
  bukaLembar();
}

function tutupSemua(): void {
  tumpukan = [];
  samakanRiwayat();
  bukaLembar();
}

// Urutannya sama dengan ikon di layar. Ketiganya setara, jadi yang baru menggantikan yang lama.
const JENIS_ALAT: Pilihan["jenis"][] = ["ringkasan", "cari", "atur"];
let sebelumnya: { dalam: number; jenis: Pilihan["jenis"] } | null = null;

function arahGeser(kini: Pilihan): 1 | -1 {
  const [lama, baru] = [JENIS_ALAT.indexOf(sebelumnya!.jenis), JENIS_ALAT.indexOf(kini.jenis)];
  return tumpukan.length < sebelumnya!.dalam || (tumpukan.length === sebelumnya!.dalam && lama >= 0 && baru >= 0 && baru < lama) ? -1 : 1;
}

function bukaLembar(letak?: [number, number]): void {
  const kini = terbuka();
  if (kini && sebelumnya) geserIsi(arahGeser(kini));
  sebelumnya = kini && { dalam: tumpukan.length, jenis: kini.jenis };
  for (const [id, jenis] of [["buka-menu", "ringkasan"], ["buka-cari", "cari"], ["buka-atur", "atur"]] as const) ambilEl(id).setAttribute("aria-expanded", String(kini?.jenis === jenis));
  ambilEl("tutup-lembar").textContent = tumpukan.length > 1 ? "Kembali" : "Tutup";
  ambilEl("mode").hidden = kini?.jenis !== "ringkasan";
  ambilEl("waktu").hidden = !["ringkasan", "kecamatan", "laut", "udara", "bandara"].includes(kini?.jenis ?? "");
  const letakBerita = kini?.jenis === "berita" ? modulGerak()?.letakBerita(kini.id) : null;
  if (peta && gayaSiap) sorotKecamatan(peta, kini?.jenis === "kecamatan" ? kini.kode : (letakBerita?.kode ?? ""), !gerakDikurangi.matches);
  terapkanLapisan();
  if (!kini) {
    aturPosisi("tutup");
    tampilkan();
    if (fokusSebelum?.isConnected) fokusSebelum.focus({ preventScroll: true });
    fokusSebelum = null;
    pulihkanKamera();
    return;
  }
  if (kini.jenis === "cari" || kini.jenis === "atur") {
    void bukaAlat(kini.jenis);
    return;
  }
  tampilkan();
  aturPosisi("setengah");
  ambilEl("judul-lembar").focus({ preventScroll: true });
  if (kini.jenis === "ringkasan") pulihkanKamera();
  if (kini.jenis === "kecamatan") {
    const k = cariKecamatan(kini.kode);
    arahkanKe(letak ?? [k.lon, k.lat], letak ? 12 : 10.5);
  }
  if (kini.jenis === "peringatan") {
    const p = keadaan.peringatan?.data.find((d) => d.id === kini.id);
    if (p) {
      waktuTerlihat(p.berlaku, p.habis);
      const kena = p.kecamatan.map(cariKecamatan);
      const tengah = (nilai: number[]) => (Math.min(...nilai) + Math.max(...nilai)) / 2;
      if (kena.length) arahkanKe([tengah(kena.map((k) => k.lon)), tengah(kena.map((k) => k.lat))], 9);
    }
  }
  if (kini.jenis === "laut" || kini.jenis === "udara") {
    const t = (kini.jenis === "laut" ? TITIK_LAUT : TITIK_UDARA).find((d) => d.id === kini.id);
    if (t) arahkanKe([t.lon, t.lat], 9.5);
  }
  if (kini.jenis === "rinjani") arahkanKe(KAWAH_BARUJARI, 11);
  if (letakBerita) arahkanKe(letakBerita.pusat, letakBerita.zoom);
  if (kini.jenis === "bandara" || kini.jenis === "pesawat") {
    const tujuan = kini.jenis === "pesawat" ? modulGerak()?.letakPesawat(kini.hex) : modulGerak()?.LETAK_BANDARA;
    if (tujuan) arahkanKe(tujuan, 10.5);
  }
  if (kini.jenis === "panas") {
    const p = keadaan.panas?.data.find((d) => kunciPanas(d) === kini.kunci);
    if (p) arahkanKe([p.bujur, p.lintang], 11);
  }
  if (kini.jenis === "gempa") {
    const g = gempaDekat().find((d) => kunciGempa(d) === kini.kunci);
    if (g && peta && gayaSiap) {
      arahkanKe([g.bujur, g.lintang], 8);
      if (!gerakDikurangi.matches) gelombangGempa(peta, g);
    }
  }
}

// Peringatan yang sudah lewat hanya tampak di peta kalau jamnya ikut dipindah ke masa berlakunya.
function waktuTerlihat(mulai: string, habis: string): void {
  const [a, b] = [new Date(mulai), new Date(habis)];
  if (waktu >= a && waktu < b) return;
  const tampak = new Date(Math.max(a.getTime(), awalHari(waktu)));
  if (tampak >= b || !sehariWita(tampak, waktu)) return;
  mengikutiSekarang = false;
  waktu = tampak;
  tampilkan();
}

// Potongan kode lama hilang dari server setelah ada versi baru. Memuat ulang mengambil versi itu.
const muatUlangHalaman = () => {
  location.reload();
  return null;
};

async function bukaAlat(jenis: "cari" | "atur"): Promise<void> {
  gambarPanel({ jenis }, waktu, versiIsi());
  ambilEl("tempat").textContent = "";
  ambilEl("judul-lembar").textContent = jenis === "cari" ? "Cari tempat" : "Setelan";
  ambilEl("bacaan-lembar").textContent = "";
  ambilEl("ket-lembar").textContent = "";
  aturPosisi(jenis === "cari" ? "penuh" : "setengah");
  if (jenis === "cari") {
    const cari = await import("./cari").catch(muatUlangHalaman);
    if (cari && terbuka()?.jenis === "cari") cari.bukaCari(pilih);
    return;
  }
  const atur = await import("./atur").catch(muatUlangHalaman);
  if (!atur || terbuka()?.jenis !== "atur") return;
  atur.bukaAtur({
    peta,
    tingkat: () => tingkat,
    siapDalamMs: () => siapDalamMs,
    gantiTema: tampilkan,
    gantiKualitas: () => pakaiTingkat(setelan.kualitas === "otomatis" ? tingkatAwal(bacaPerangkat()) : setelan.kualitas),
    gantiLapisan: terapkanLapisan,
    gerakkan: (ke) => {
      if (!peta) return;
      kameraSebelum = null;
      const gerak = { duration: lamaGerak() / 3 };
      if (ke === "dekat") peta.zoomIn(gerak);
      else if (ke === "jauh") peta.zoomOut(gerak);
      else if (ke === "utara") peta.easeTo({ bearing: 0, ...gerak });
      else peta.easeTo({ ...kameraPulau(peta, ruangTertutup()), center: kameraPulau(peta).center, padding: ruangTertutup(), duration: lamaGerak() });
    },
    // Lembar yang terbuka menutupi peta dan membuat angka fps tidak mewakili pemakaian biasa.
    sebelumUkur: () => {
      sedangUkur = true;
      void perbaruiHujan();
      aturPosisi("tutup");
      peta?.setPadding(ruangTertutup());
    },
    sesudahUkur: () => {
      sedangUkur = false;
      void perbaruiHujan();
      if (terbuka()) aturPosisi("setengah");
      pulihkanKamera();
    },
  });
  // Setelah isinya masuk, karena tinggi pop up menentukan seberapa jauh pulaunya digeser.
  pulihkanKamera();
  ambilEl("judul-lembar").focus({ preventScroll: true });
}

// Tombol peringatan dan gempa di atas peta selalu tentang saat ini, walau petanya sedang di hari lain.
const saatIni = (teks: string) => (hariLain ? `Saat ini: ${teks}` : teks);
function pilihKini(p: Pilihan): void {
  if (bedaHari(waktu)) {
    mengikutiSekarang = true;
    waktu = new Date();
    tampilkan();
  }
  pilih(p);
}

function perbaruiPeringatanAktif(): void {
  const aktif = peringatanPada(new Date(), keadaanKini);
  tombolPeringatan.hidden = aktif.length === 0;
  if (!aktif.length) return;
  const p = aktif[0]!;
  const kecamatan = new Set(aktif.flatMap((d) => d.kecamatan)).size;
  const teks = document.createElement("span");
  teks.textContent = saatIni(`${p.kejadian} di ${kecamatan} kecamatan, sampai ${jamWita(new Date(p.habis))}`);
  tombolPeringatan.replaceChildren(ikon("peringatan", "ikon bahaya"), teks);
  tombolPeringatan.onclick = () => pilihKini({ jenis: "peringatan", id: p.id });
}

const GEMPA_BARU_MS = 60 * 60 * 1000;
const GEMPA_KUAT = 5;
const GEMPA_DEKAT_KM = 150;
// Lapisan gempa hanya menyala di mode Bencana, jadi gempa baru diberitahukan lewat tombol di semua mode.
function perbaruiGempaBaru(): void {
  const g = gempaDekat(keadaanKini).find((d) => Date.now() - Date.parse(d.waktu) < GEMPA_BARU_MS && (d.magnitudo >= GEMPA_KUAT || d.jarakKm <= GEMPA_DEKAT_KM));
  tombolGempa.hidden = !g;
  if (!g) return;
  const teks = document.createElement("span");
  teks.textContent = saatIni(`Gempa M${g.magnitudo.toLocaleString("id-ID")} pukul ${jamWita(new Date(g.waktu))}, ${g.jarakKm.toLocaleString("id-ID")} km dari Lombok`);
  tombolGempa.replaceChildren(ikon("gempa", "ikon bahaya"), teks);
  tombolGempa.onclick = () => pilihKini({ jenis: "gempa", kunci: kunciGempa(g) });
}

let gempaTerlihat: string | null = null;
function perhatikanGempaBaru(): void {
  const g = gempaDekat(keadaanKini)[0];
  if (!g || hariArsip || !peta || !gayaSiap || kunciGempa(g) === gempaTerlihat) return;
  gempaTerlihat = kunciGempa(g);
  if (Date.now() - Date.parse(g.waktu) < GEMPA_BARU_MS && !gerakDikurangi.matches && setelan.lapisan.gempa) gelombangGempa(peta, g);
}

function saatDataBerubah(): void {
  versiData++;
  perbaruiPeringatanAktif();
  perbaruiGempaBaru();
  jadwalkan();
  perhatikanGempaBaru();
}

// Pemasangannya mengunduh semua berkas situs, jadi menunggu peta supaya keduanya tidak berebut jaringan.
let luringDipasang = false;
function pasangLuring(): void {
  if (luringDipasang || !import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  luringDipasang = true;
  void navigator.serviceWorker.register("/sw.js").catch(() => {});
}

// Tanpa koneksi, bilah luring sudah menjelaskan keadaannya. Pesan peta hanya untuk peta yang sama sekali tidak tampil.
const cukupTersimpan = () => !navigator.onLine && adaUbin();

function mulaiPeta(): void {
  if (!document.createElement("canvas").getContext("webgl2")) {
    tampilkanPesan("Browser ini tidak bisa menampilkan peta 3D (WebGL2 tidak tersedia). Datanya tetap bisa dibaca di Menu. Untuk peta, coba Chrome atau Safari versi terbaru.", true);
    pilih({ jenis: "ringkasan" });
    return;
  }
  const aktif = buatPeta(ambilEl("peta"));
  peta = aktif;

  aktif.on("style.load", () => {
    pasangLapisan(aktif);
    gayaSiap = true;
    terapkanLapisan();
    pakaiTingkat(tingkat);
    tampilkan();
    perhatikanGempaBaru();
  });

  aktif.once("idle", () => {
    siapDalamMs = performance.now();
    if (!ubinGagal || cukupTersimpan()) pesan.hidden = true;
    terapkanLapisan();
    pasangLuring();
  });

  jagaUbin(aktif, (sumber) => {
    ubinGagal = sumber.length > 0;
    if (!ubinGagal) {
      pesan.hidden = siapDalamMs !== null;
      return;
    }
    if (cukupTersimpan()) return;
    const daftar = [...new Set(sumber.map((id) => NAMA_SUMBER[id] ?? "sebagian peta"))].join(", ");
    tampilkanPesan(navigator.onLine ? `Belum bisa mengambil ${daftar}. Periksa koneksi, lalu muat ulang.` : `Tidak ada koneksi, jadi ${daftar} belum tampil. Data terakhir tetap bisa dibaca di Menu.`, true);
  });

  let sebelumnya = 0;
  aktif.on("render", () => {
    const kini = performance.now();
    if (!aktif.isMoving()) {
      sebelumnya = 0;
      return;
    }
    if (sebelumnya && setelan.kualitas === "otomatis" && !sedangUkur && tingkat !== "ringan" && penjaga.perluTurun(kini - sebelumnya)) pakaiTingkat(setingkatDiBawah(tingkat));
    sebelumnya = kini;
  });

  aktif.on("click", (e) => {
    if (!gayaSiap) return;
    const { x, y } = e.point;
    // Dilebarkan 10px ke tiap sisi, supaya ikon 24px menjadi sasaran sentuh 44px.
    const sasaran = ["gempa", "gempa-nama", "panas", "pesawat", "bandara", "berita", "rinjani", "laut"].filter((id) => aktif.getLayer(id));
    const titik = aktif.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: sasaran })[0];
    if (titik) {
      const { kunci, id, hex } = titik.properties as { kunci: string; id: string; hex: string };
      if (titik.layer.id === "pesawat") return pilih({ jenis: "pesawat", hex });
      if (titik.layer.id === "bandara") return pilih({ jenis: "bandara" });
      if (titik.layer.id === "berita") return pilih({ jenis: "berita", id });
      if (titik.layer.id === "rinjani") return pilih({ jenis: "rinjani" });
      if (titik.layer.id === "laut") return pilih({ jenis: "laut", id });
      return pilih({ jenis: titik.layer.id === "panas" ? "panas" : "gempa", kunci });
    }
    const wilayah = aktif.queryRenderedFeatures(e.point, { layers: ["udara", "cuaca", "kecamatan-isi"] })[0];
    if (wilayah?.layer.id === "udara") return pilih({ jenis: "udara", id: String(wilayah.properties.id) });
    if (wilayah) return pilih({ jenis: "kecamatan", kode: String(wilayah.properties.kode) });
    void kecamatanDi([e.lngLat.lng, e.lngLat.lat]).then((kode) => {
      if (kode) pilih({ jenis: "kecamatan", kode });
      else if (tumpukan.length) tutupSemua();
    });
  });
  aktif.on("movestart", (e) => {
    if ("originalEvent" in e && e.originalEvent) kameraSebelum = null;
  });
  // MapLibre tidak menyertakan originalEvent untuk zoom lewat roda tetikus.
  aktif.on("wheel", () => (kameraSebelum = null));
  aktif.on("moveend", () => void perbaruiHujan());
}

let detak = 0;
function aturDetak(): void {
  clearInterval(detak);
  if (document.hidden) return;
  const perbarui = () => {
    if (mengikutiSekarang) waktu = new Date();
    perbaruiPeringatanAktif();
    perbaruiGempaBaru();
    jadwalkan();
  };
  perbarui();
  detak = window.setInterval(perbarui, 30_000);
}

penggeser.addEventListener("input", () => {
  mengikutiSekarang = false;
  jamDipindah = false;
  tandaiMode();
  waktu = padaMenitWita(waktu, Number(penggeser.value));
  jadwalkan();
});
pasangHari(() => waktu, (baru) => {
  mengikutiSekarang = false;
  jamDipindah = false;
  tandaiMode();
  waktu = baru;
  jadwalkan();
});
for (const tombol of [tombolSekarang, tombolKeSekarang]) tombol.addEventListener("click", kembaliKeSekarang);
tombolMuatUlang.addEventListener("click", () => location.reload());
for (const [id, jenis] of [["buka-menu", "ringkasan"], ["buka-cari", "cari"], ["buka-atur", "atur"]] as const) {
  ambilEl(id).addEventListener("click", () => (terbuka()?.jenis === jenis ? tutupSemua() : pilih({ jenis })));
}
ambilEl("tutup-lembar").addEventListener("click", mundur);
history.replaceState(null, "");
addEventListener("popstate", (e) => {
  dalamRiwayat = (e.state as { dalam?: number } | null)?.dalam ?? 0;
  // history.go() selesai belakangan, dan lembar bisa sudah dibuka lagi sebelum itu.
  const olehPengunjung = !menungguRiwayat;
  menungguRiwayat = false;
  if (olehPengunjung && dalamRiwayat < tumpukan.length) {
    tumpukan.length = dalamRiwayat;
    bukaLembar();
  } else samakanRiwayat();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && tumpukan.length) mundur();
});
document.addEventListener("visibilitychange", aturDetak);
const kabarkanKoneksi = () => {
  ambilEl("luring").hidden = navigator.onLine;
  if (!navigator.onLine && siapDalamMs === null) tampilkanPesan("Tidak ada koneksi, jadi peta belum bisa dimuat. Data terakhir tetap bisa dibaca di Menu.", true);
};
addEventListener("online", () => {
  kabarkanKoneksi();
  if (!peta || !gayaSiap || (siapDalamMs !== null && !ubinGagal)) return;
  // Daftar ubin jalan yang gagal dibaca saat luring tidak diminta lagi oleh MapLibre sendiri.
  const jalan = peta.getSource<VectorTileSource>("osm");
  if (jalan && !jalan.tiles) jalan.setUrl(jalan.url);
  for (const [id, sumber] of Object.entries(peta.getStyle().sources)) if (sumber.type !== "geojson" && sumber.type !== "image") peta.refreshTiles(id);
  if (siapDalamMs === null) tampilkanPesan("Koneksi kembali, mengambil citra satelit dan medan Lombok", false);
});
addEventListener("offline", kabarkanKoneksi);
new ResizeObserver(([atas]) => document.documentElement.style.setProperty("--dasar-atas", `${Math.ceil(atas!.target.getBoundingClientRect().bottom)}px`)).observe(ambilEl("atas"));

aksi.pilih = pilih;
saatGerakBerubah(() => {
  versiGerak++;
  jadwalkan();
});
aksi.putarAwan = putarAwan;
aksi.nyalakan = (nama, nyala = true) => {
  setelan.lapisan[nama] = nyala;
  simpanSetelan();
  terapkanLapisan();
  tampilkan();
};
for (const nama of Object.keys(NAMA_MODE) as NamaMode[]) tombolMode.set(nama, h("button", { type: "button", click: () => pakaiMode(nama) }, NAMA_MODE[nama]));
ambilEl("pilih-mode").append(...tombolMode.values());
if (setelan.mode === "malam") pindahKeMalam();
tandaiMode();
aturPosisi("tutup");
mulaiPeta();
kabarkanKoneksi();
mulaiData(saatDataBerubah);
aturDetak();
// Tanpa WebGL atau dengan sinyal buruk peta bisa tidak pernah selesai, jadi mode luring tidak menunggu selamanya.
setTimeout(pasangLuring, 30_000);
