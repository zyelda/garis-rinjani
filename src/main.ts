import "maplibre-gl/dist/maplibre-gl.css";
import "./gaya.css";
import { PencatatBingkai, PenjagaKelancaran, ringkas } from "./fps";
import { ATURAN, bacaPerangkat, setingkatDiBawah, tingkatAwal, type PilihanKualitas, type Tingkat } from "./kualitas";
import { cahayaUntuk, namaArah, namaFase, posisiMatahari } from "./matahari";
import { buatPeta, kameraPulau, terapkanCahaya, terapkanKualitas } from "./peta";
import { jagaUbin } from "./ubin";
import { jamWita, menitWita, padaMenitWita } from "./waktu";

const ambil = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const penggeser = ambil<HTMLInputElement>("penggeser");
const tombolSekarang = ambil<HTMLButtonElement>("sekarang");
const tombolUkur = ambil<HTMLButtonElement>("mulai-ukur");
const tombolSalin = ambil<HTMLButtonElement>("salin");
const tombolMuatUlang = ambil<HTMLButtonElement>("muat-ulang");
const pesan = ambil("pesan");
const isiPesan = ambil("isi-pesan");
const teksHasil = ambil("hasil");
const teksFps = ambil("fps");
const gerakDikurangi = matchMedia("(prefers-reduced-motion: reduce)");

let waktu = new Date();
let mengikutiSekarang = true;
let peta: ReturnType<typeof buatPeta> | null = null;
let gayaSiap = false;
let sedangUkur = false;
let siapDalamMs: number | null = null;
let pilihan: PilihanKualitas = "otomatis";
let tingkat: Tingkat = tingkatAwal(bacaPerangkat());
const pencatat = new PencatatBingkai();
const penjaga = new PenjagaKelancaran();
let adaGagal = false;

const NAMA_SUMBER: Record<string, string> = {
  citra: "citra satelit",
  medan: "medan 3D",
  "medan-bayangan": "bayangan bukit",
  osm: "jalan dan nama tempat",
};

function tampilkanPesan(teks: string, gagal: boolean): void {
  isiPesan.textContent = teks;
  pesan.dataset.jenis = gagal ? "gagal" : "memuat";
  tombolMuatUlang.hidden = !gagal;
  pesan.hidden = false;
}

function tampilkanWaktu(): void {
  const posisi = posisiMatahari(waktu);
  const derajat = Math.round(posisi.ketinggian);
  const letak = derajat >= 0 ? `matahari ${derajat}° di ${namaArah(posisi.azimut)}` : `matahari ${-derajat}° di bawah ufuk`;
  const fase = namaFase(posisi);
  ambil("jam").textContent = jamWita(waktu);
  ambil("keadaan").textContent = `${fase}, ${letak}`;
  penggeser.value = String(menitWita(waktu));
  penggeser.setAttribute("aria-valuetext", `${jamWita(waktu)}, ${fase}`);
  tombolSekarang.disabled = mengikutiSekarang;

  const tema = posisi.ketinggian > -0.833 ? "siang" : "malam";
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tema === "siang" ? "#E9ECE7" : "#101B1A");
  if (peta && gayaSiap) terapkanCahaya(peta, posisi, cahayaUntuk(posisi.ketinggian));
}

let bingkaiWaktu = 0;
function jadwalkanWaktu(baru: Date): void {
  waktu = baru;
  cancelAnimationFrame(bingkaiWaktu);
  bingkaiWaktu = requestAnimationFrame(tampilkanWaktu);
}

function kembaliKeSekarang(): void {
  mengikutiSekarang = true;
  const awal = waktu.getTime();
  const tujuan = Date.now();
  if (gerakDikurangi.matches) return jadwalkanWaktu(new Date(tujuan));
  const mulai = performance.now();
  const langkah = (kini: number) => {
    if (!mengikutiSekarang) return;
    const t = Math.min(1, (kini - mulai) / 900);
    waktu = new Date(awal + (tujuan - awal) * t);
    tampilkanWaktu();
    if (t < 1) bingkaiWaktu = requestAnimationFrame(langkah);
  };
  cancelAnimationFrame(bingkaiWaktu);
  bingkaiWaktu = requestAnimationFrame(langkah);
}

function pakaiTingkat(baru: Tingkat): void {
  tingkat = baru;
  ambil("teks-otomatis").textContent = pilihan === "otomatis" ? `Otomatis, kini ${ATURAN[tingkat].nama.toLowerCase()}` : "Otomatis";
  if (peta && gayaSiap) terapkanKualitas(peta, tingkat);
}

function namaGpu(): string {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "tidak diketahui";
}

const RUTE = [
  { center: [116.12, -8.58] as [number, number], zoom: 11, bearing: 20 },
  { center: [116.42, -8.41] as [number, number], zoom: 11.5, bearing: -30 },
  { center: [116.29, -8.87] as [number, number], zoom: 11, bearing: 10 },
];

async function ukurKelancaran(): Promise<void> {
  if (!peta || sedangUkur) return;
  const target = peta;
  sedangUkur = true;
  tombolUkur.disabled = true;
  tombolSalin.hidden = true;
  teksHasil.textContent = "Mengukur. Jangan sentuh layar dan biarkan tab ini terbuka.";
  // Panel yang terbuka mengecilkan peta di HP dan membuat angka fps terlihat lebih bagus dari kenyataan.
  const panel = ambil<HTMLDetailsElement>("ukur");
  const panelMenutupiPeta = !matchMedia("(min-width: 960px)").matches;
  if (panelMenutupiPeta) panel.open = false;
  teksFps.textContent = "Mengukur kelancaran, jangan sentuh layar";
  await new Promise((selesai) => setTimeout(selesai, 300));
  const mulai = performance.now();
  pencatat.putus();
  for (const tujuan of [...RUTE, kameraPulau(target)]) {
    if (document.hidden) break;
    target.easeTo({ ...tujuan, pitch: ATURAN[tingkat].medan3d ? 55 : 0, duration: 3000, essential: true });
    await new Promise((selesai) => setTimeout(selesai, 3000));
  }
  sedangUkur = false;
  tombolUkur.disabled = false;
  const hasil = ringkas(pencatat.sejak(mulai));
  const kanvas = target.getCanvas();
  const ukuranKanvas = `${kanvas.width}x${kanvas.height}`;
  if (panelMenutupiPeta) panel.open = true;
  if (document.hidden || !hasil) {
    teksHasil.textContent = "Pengukuran batal karena layar tertutup atau peta tidak bergerak. Coba sekali lagi.";
    return;
  }
  teksHasil.textContent = [
    `Median ${hasil.median} fps, 10% paling lambat ${hasil.lambat} fps (${hasil.bingkai} bingkai)`,
    `Kualitas ${ATURAN[tingkat].nama.toLowerCase()}, kanvas ${ukuranKanvas}`,
    `Peta siap dalam ${siapDalamMs === null ? "belum tercatat" : `${(siapDalamMs / 1000).toFixed(1).replace(".", ",")} detik`}`,
    `GPU: ${namaGpu()}`,
  ].join("\n");
  tombolSalin.hidden = false;
}

async function salinHasil(): Promise<void> {
  try {
    await navigator.clipboard.writeText(`${teksHasil.textContent}\n${navigator.userAgent}`);
    tombolSalin.textContent = "Hasil tersalin";
  } catch {
    tombolSalin.textContent = "Gagal menyalin, tahan teks hasil untuk memilihnya";
  }
}

let detak = 0;
function aturDetak(): void {
  clearInterval(detak);
  if (document.hidden) return;
  if (mengikutiSekarang) jadwalkanWaktu(new Date());
  detak = window.setInterval(() => {
    if (mengikutiSekarang) jadwalkanWaktu(new Date());
  }, 30_000);
}

function mulaiPeta(): void {
  if (!document.createElement("canvas").getContext("webgl2")) {
    tampilkanPesan("Browser ini tidak bisa menampilkan peta 3D (WebGL2 tidak tersedia). Coba Chrome atau Safari versi terbaru.", true);
    return;
  }
  const aktif = buatPeta(ambil("peta"));
  peta = aktif;

  aktif.on("style.load", () => {
    gayaSiap = true;
    pakaiTingkat(tingkat);
    tampilkanWaktu();
  });

  aktif.once("idle", () => {
    siapDalamMs = performance.now();
    tombolUkur.disabled = false;
    if (!adaGagal) pesan.hidden = true;
  });

  jagaUbin(aktif, (sumber) => {
    adaGagal = sumber.length > 0;
    if (!adaGagal) {
      pesan.hidden = siapDalamMs !== null;
      return;
    }
    const daftar = [...new Set(sumber.map((id) => NAMA_SUMBER[id] ?? "sebagian peta"))].join(", ");
    tampilkanPesan(`Belum bisa mengambil ${daftar}. Periksa koneksi, lalu muat ulang.`, true);
  });

  let sebelumnya = 0;
  let tulisTerakhir = 0;
  aktif.on("render", () => {
    const kini = performance.now();
    if (!aktif.isMoving()) {
      pencatat.putus();
      sebelumnya = 0;
      return;
    }
    pencatat.catat(kini);
    if (sebelumnya && pilihan === "otomatis" && !sedangUkur && tingkat !== "ringan" && penjaga.perluTurun(kini - sebelumnya)) {
      pakaiTingkat(setingkatDiBawah(tingkat));
    }
    sebelumnya = kini;
    if (kini - tulisTerakhir > 500) {
      tulisTerakhir = kini;
      const hasil = ringkas(pencatat.sejak(kini - 3000));
      if (hasil) teksFps.textContent = `${hasil.median} fps saat digeser, kualitas ${ATURAN[tingkat].nama.toLowerCase()}`;
    }
  });
}

penggeser.addEventListener("input", () => {
  mengikutiSekarang = false;
  jadwalkanWaktu(padaMenitWita(waktu, Number(penggeser.value)));
});
tombolSekarang.addEventListener("click", kembaliKeSekarang);
tombolUkur.addEventListener("click", () => void ukurKelancaran());
tombolSalin.addEventListener("click", () => void salinHasil());
tombolMuatUlang.addEventListener("click", () => location.reload());
document.querySelectorAll<HTMLInputElement>('input[name="kualitas"]').forEach((radio) =>
  radio.addEventListener("change", () => {
    pilihan = radio.value as PilihanKualitas;
    pakaiTingkat(pilihan === "otomatis" ? tingkatAwal(bacaPerangkat()) : pilihan);
  }),
);
document.addEventListener("visibilitychange", aturDetak);
if (matchMedia("(min-width: 960px)").matches) ambil<HTMLDetailsElement>("ukur").open = true;

tampilkanWaktu();
pakaiTingkat(tingkat);
mulaiPeta();
aturDetak();
