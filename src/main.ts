import "maplibre-gl/dist/maplibre-gl.css";
import "./gaya.css";
import { gempaDekat, keadaan, kunciGempa, langkahPada, mulaiData, peringatanPada } from "./data";
import { ambilEl } from "./dom";
import { PenjagaKelancaran } from "./fps";
import { GarisRinjani, type KejadianGaris } from "./garis";
import { ikon, kodeHujan } from "./ikon";
import { bacaPerangkat, setingkatDiBawah, tingkatAwal, type Tingkat } from "./kualitas";
import { gelombangGempa, isiLapisan, kecamatanDi, pasangLapisan, sorotKecamatan, tampilkanLapisan, type NamaLapisan } from "./lapisan";
import { aturPosisi, ruangTertutup, siapkanLembar } from "./lembar";
import { cahayaUntuk, namaArah, namaFase, posisiBulan, posisiMatahari } from "./matahari";
import { NAMA_LAPISAN } from "./nama";
import { cariKecamatan, gambarPanel, saatMemilih, type Pilihan } from "./panel";
import { buatPeta, kameraPulau, terapkanCahaya, terapkanKualitas } from "./peta";
import { setelan } from "./setelan";
import { jagaUbin } from "./ubin";
import { MENIT_SEHARI, jamWita, menitWita, padaMenitWita, sehariWita } from "./waktu";
import { KECAMATAN } from "../bersama/bmkg";

const penggeser = ambilEl<HTMLInputElement>("penggeser");
const tombolSekarang = ambilEl<HTMLButtonElement>("sekarang");
const tombolMuatUlang = ambilEl<HTMLButtonElement>("muat-ulang");
const tombolPeringatan = ambilEl<HTMLButtonElement>("peringatan-aktif");
const tombolKeSekarang = ambilEl<HTMLButtonElement>("ke-sekarang");
const pesan = ambilEl("pesan");
const gerakDikurangi = matchMedia("(prefers-reduced-motion: reduce)");
const garis = new GarisRinjani(ambilEl("garis"));

let waktu = new Date();
let mengikutiSekarang = true;
// Isi lembar dari yang pertama dibuka. Kosong berarti lembar tertutup dan peta terlihat penuh.
let tumpukan: Pilihan[] = [];
const terbuka = (): Pilihan | null => tumpukan.at(-1) ?? null;
let versiData = 0;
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
  const boleh = tingkat === "tinggi" && setelan.lapisan.cuaca && !gerakDikurangi.matches && siapDalamMs !== null && !sedangUkur;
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

function tampilkan(): void {
  const matahari = posisiMatahari(waktu);
  const bulan = posisiBulan(waktu);
  const siang = matahari.ketinggian > -0.833;
  const derajat = Math.round(matahari.ketinggian);
  const fase = namaFase(matahari);
  const letak = derajat >= 0 ? `matahari ${derajat}° di ${namaArah(matahari.azimut)}` : bulan.ketinggian > 0 ? `bulan ${Math.round(bulan.ketinggian)}°, terang ${Math.round(bulan.terang * 100)}%` : `matahari ${-derajat}° di bawah ufuk`;
  ambilEl("jam").textContent = jamWita(waktu);
  ambilEl("fase").textContent = `${fase}, ${letak}`;
  const menit = menitWita(waktu);
  const beda = menit - menitWita(new Date());
  penggeser.value = String(menit);
  penggeser.setAttribute("aria-valuetext", `${jamWita(waktu)}, ${fase}${Math.abs(beda) < 5 ? "" : beda > 0 ? ", bagian prakiraan" : ", sudah lewat"}`);
  tombolSekarang.disabled = mengikutiSekarang;
  tombolKeSekarang.hidden = mengikutiSekarang || tumpukan.length > 0;
  tombolKeSekarang.textContent = `Peta jam ${jamWita(waktu)}, kembali ke sekarang`;
  terapkanTema(siang);
  garis.gambar({ waktu, ketinggianMatahari: matahari.ketinggian, bulan, kejadian: kejadianHariIni(), slotTerekam: keadaan.arsip?.slotHariIni ?? null });
  const kini = terbuka();
  if (kini) gambarPanel(kini, waktu, versiData);
  if (peta && gayaSiap) terapkanCahaya(peta, matahari, cahayaUntuk(matahari.ketinggian, bulan));
  perbaruiLapisan(!siang);
  void perbaruiHujan();
}

let bingkai = 0;
function jadwalkan(): void {
  cancelAnimationFrame(bingkai);
  bingkai = requestAnimationFrame(tampilkan);
}

function kembaliKeSekarang(): void {
  mengikutiSekarang = true;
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
    if (t < 1) bingkai = requestAnimationFrame(langkah);
  };
  cancelAnimationFrame(bingkai);
  bingkai = requestAnimationFrame(langkah);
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
  peta?.easeTo({ ...kameraSebelum, padding: ruangTertutup(), duration: lamaGerak() });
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
  if (!lama || baru.jenis === "ringkasan") tumpukan = [baru];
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

function bukaLembar(letak?: [number, number]): void {
  const kini = terbuka();
  for (const [id, jenis] of [["buka-menu", "ringkasan"], ["buka-cari", "cari"], ["buka-atur", "atur"]] as const) ambilEl(id).setAttribute("aria-expanded", String(kini?.jenis === jenis));
  ambilEl("tutup-lembar").textContent = tumpukan.length > 1 ? "Kembali" : "Tutup";
  ambilEl("waktu").hidden = kini?.jenis !== "ringkasan" && kini?.jenis !== "kecamatan";
  if (peta && gayaSiap) sorotKecamatan(peta, kini?.jenis === "kecamatan" ? kini.kode : "");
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
  if (!sehariWita(a, new Date())) return;
  mengikutiSekarang = false;
  waktu = a;
  tampilkan();
}

// Potongan kode lama hilang dari server setelah ada versi baru. Memuat ulang mengambil versi itu.
const muatUlangHalaman = () => {
  location.reload();
  return null;
};

async function bukaAlat(jenis: "cari" | "atur"): Promise<void> {
  gambarPanel({ jenis }, waktu, versiData);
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
  pulihkanKamera();
  const atur = await import("./atur").catch(muatUlangHalaman);
  if (!atur || terbuka()?.jenis !== "atur") return;
  atur.bukaAtur({
    peta,
    tingkat: () => tingkat,
    siapDalamMs: () => siapDalamMs,
    gantiTema: tampilkan,
    gantiKualitas: () => pakaiTingkat(setelan.kualitas === "otomatis" ? tingkatAwal(bacaPerangkat()) : setelan.kualitas),
    gantiLapisan: () => {
      if (peta && gayaSiap) for (const nama of Object.keys(NAMA_LAPISAN) as NamaLapisan[]) tampilkanLapisan(peta, nama, setelan.lapisan[nama]);
      void perbaruiHujan();
    },
    gerakkan: (ke) => {
      if (!peta) return;
      kameraSebelum = null;
      const gerak = { duration: lamaGerak() / 3 };
      if (ke === "dekat") peta.zoomIn(gerak);
      else if (ke === "jauh") peta.zoomOut(gerak);
      else if (ke === "utara") peta.easeTo({ bearing: 0, ...gerak });
      else peta.easeTo({ ...kameraPulau(peta), padding: ruangTertutup(), duration: lamaGerak() });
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
  ambilEl("judul-lembar").focus({ preventScroll: true });
}

function perbaruiPeringatanAktif(): void {
  const aktif = peringatanPada(new Date());
  tombolPeringatan.hidden = aktif.length === 0;
  if (!aktif.length) return;
  const p = aktif[0]!;
  const kecamatan = new Set(aktif.flatMap((d) => d.kecamatan)).size;
  const teks = document.createElement("span");
  teks.textContent = `${p.kejadian} di ${kecamatan} kecamatan, sampai ${jamWita(new Date(p.habis))}`;
  tombolPeringatan.replaceChildren(ikon("peringatan", "ikon bahaya"), teks);
  tombolPeringatan.onclick = () => pilih({ jenis: "peringatan", id: p.id });
}

let gempaTerlihat: string | null = null;
const GEMPA_BARU_MS = 60 * 60 * 1000;
function perhatikanGempaBaru(): void {
  const g = gempaDekat()[0];
  if (!g || !peta || !gayaSiap || kunciGempa(g) === gempaTerlihat) return;
  gempaTerlihat = kunciGempa(g);
  if (Date.now() - Date.parse(g.waktu) < GEMPA_BARU_MS && !gerakDikurangi.matches && setelan.lapisan.gempa) gelombangGempa(peta, g);
}

function saatDataBerubah(): void {
  versiData++;
  perbaruiPeringatanAktif();
  jadwalkan();
  perhatikanGempaBaru();
}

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
    for (const nama of Object.keys(NAMA_LAPISAN) as NamaLapisan[]) tampilkanLapisan(aktif, nama, setelan.lapisan[nama]);
    gayaSiap = true;
    pakaiTingkat(tingkat);
    tampilkan();
    perhatikanGempaBaru();
  });

  aktif.once("idle", () => {
    siapDalamMs = performance.now();
    if (!ubinGagal) pesan.hidden = true;
    void perbaruiHujan();
  });

  jagaUbin(aktif, (sumber) => {
    ubinGagal = sumber.length > 0;
    if (!ubinGagal) {
      pesan.hidden = siapDalamMs !== null;
      return;
    }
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
    const kena = (lapisan: string[]) => aktif.queryRenderedFeatures(e.point, { layers: lapisan })[0]?.properties;
    const gempa = setelan.lapisan.gempa && kena(["gempa", "gempa-nama"]);
    if (gempa) return pilih({ jenis: "gempa", kunci: String(gempa.kunci) });
    const kecamatan = (setelan.lapisan.cuaca && kena(["cuaca"])) || kena(["kecamatan-isi"]);
    if (kecamatan) return pilih({ jenis: "kecamatan", kode: String(kecamatan.kode) });
    void kecamatanDi([e.lngLat.lng, e.lngLat.lat]).then((kode) => kode && pilih({ jenis: "kecamatan", kode }));
  });
  aktif.on("movestart", (e) => {
    if ("originalEvent" in e && e.originalEvent) kameraSebelum = null;
  });
  aktif.on("moveend", () => void perbaruiHujan());
}

let detak = 0;
function aturDetak(): void {
  clearInterval(detak);
  if (document.hidden) return;
  const perbarui = () => {
    if (mengikutiSekarang) waktu = new Date();
    perbaruiPeringatanAktif();
    jadwalkan();
  };
  perbarui();
  detak = window.setInterval(perbarui, 30_000);
}

penggeser.addEventListener("input", () => {
  mengikutiSekarang = false;
  waktu = padaMenitWita(waktu, Number(penggeser.value));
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
  for (const [id, sumber] of Object.entries(peta.getStyle().sources)) if (sumber.type !== "geojson") peta.refreshTiles(id);
  if (siapDalamMs === null) tampilkanPesan("Koneksi kembali, mengambil citra satelit dan medan Lombok", false);
});
addEventListener("offline", kabarkanKoneksi);
new ResizeObserver(([atas]) => document.documentElement.style.setProperty("--dasar-atas", `${Math.ceil(atas!.target.getBoundingClientRect().bottom)}px`)).observe(ambilEl("atas"));

saatMemilih(pilih);
siapkanLembar(tutupSemua);
aturPosisi("tutup");
mulaiPeta();
kabarkanKoneksi();
mulaiData(saatDataBerubah);
aturDetak();
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
