import type { SatRec } from "satellite.js";
import { SATELIT, alamatOrbit, uraiOrbit, type Orbit } from "../bersama/orbit";
import type { Hasil } from "../bersama/tipe";
import { bagian, baris, catatan, duaBaris, penafian, tautan, tombolBaris } from "./bagian";
import { h } from "./dom";
import { namaArah, posisiMatahari } from "./matahari";
import { jamWita, kapanWita, tanggalWita } from "./waktu";

type Pustaka = typeof import("./satelit-js");
export interface TitikLangit {
  waktu: number;
  tinggi: number;
  azimut: number;
}
export interface Lintasan {
  kunci: string;
  id: number;
  // Hanya bagian yang bisa terlihat: satelitnya masih kena matahari dan langit Lombok sudah gelap.
  titik: TitikLangit[];
  puncak: TitikLangit;
}

const PENGAMAT = { lon: 116.32, lat: -8.58, tinggiKm: 0.1 };
const TINGGI_MIN = 10;
const PUNCAK_MIN = 20;
const MATAHARI_MAKS = -6;
const HARI_DEPAN = 5;
const LANGKAH_MS = 60_000;
const LANGKAH_HALUS_MS = 10_000;
const RAD = Math.PI / 180;
// Unsur orbit yang lebih tua dari ini bisa meleset bermenit-menit, jadi lintasannya tidak ditampilkan.
const EPOK_MAKS_MS = 10 * 86_400_000;

function pengamat(p: Pustaka, satrec: SatRec) {
  const letak = { longitude: PENGAMAT.lon * RAD, latitude: PENGAMAT.lat * RAD, height: PENGAMAT.tinggiKm };
  return (waktu: number): (TitikLangit & { terang: boolean }) | null => {
    const saat = new Date(waktu);
    const posisi = p.propagate(satrec, saat)?.position;
    if (!posisi) return null;
    const arah = p.ecfToLookAngles(letak, p.eciToEcf(posisi, p.gstime(saat)));
    const tinggi = arah.elevation / RAD;
    return { waktu, tinggi, azimut: ((arah.azimuth / RAD) % 360 + 360) % 360, terang: tinggi > 0 && p.shadowFraction(p.sunPos(p.jday(saat)).rsun, posisi) < 0.5 };
  };
}

export function cariLintasan(p: Pustaka, orbit: Orbit, dari: number, sampai: number): Lintasan[] {
  const lihat = pengamat(p, p.twoline2satrec(...orbit.baris));
  const gelap = (t: number) => posisiMatahari(new Date(t)).ketinggian < MATAHARI_MAKS;
  const hasil: Lintasan[] = [];
  for (let t = dari; t < sampai; t += LANGKAH_MS) {
    if (!gelap(t) || (lihat(t)?.tinggi ?? -90) < TINGGI_MIN) continue;
    const titik: TitikLangit[] = [];
    let akhir = t;
    for (let s = t - LANGKAH_MS; ; s += LANGKAH_HALUS_MS) {
      const x = lihat(s);
      akhir = s;
      if (s > t && (!x || x.tinggi < TINGGI_MIN)) break;
      if (x && x.tinggi >= TINGGI_MIN && x.terang && gelap(s)) titik.push({ waktu: s, tinggi: x.tinggi, azimut: x.azimut });
    }
    t = akhir;
    if (titik.length < 3) continue;
    const puncak = titik.reduce((a, b) => (b.tinggi > a.tinggi ? b : a));
    if (puncak.tinggi >= PUNCAK_MIN) hasil.push({ kunci: `${orbit.id}-${Math.round(titik[0]!.waktu / 600_000)}`, id: orbit.id, titik, puncak });
  }
  return hasil;
}

let lintasan: Lintasan[] | null = null;
let epok = "";
let hinggaPada = 0;
let sibuk = false;
let gagal = false;
let dicoba = 0;
let kabari = () => {};

export function mulaiOrbit(saatBerubah: () => void): void {
  kabari = saatBerubah;
}

async function ambilOrbit(): Promise<Orbit[]> {
  let dariServer: Orbit[] = [];
  try {
    const respons = await fetch("/api/orbit", { signal: AbortSignal.timeout(12_000) });
    if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
    const { data } = (await respons.json()) as Hasil<Orbit[]>;
    dariServer = data ?? [];
  } catch {
    // Yang belum didapat diambil langsung dari CelesTrak di bawah.
  }
  const hasil = await Promise.allSettled(
    SATELIT.filter(({ id }) => !dariServer.some((o) => o.id === id)).map(async ({ id }) => {
      const respons = await fetch(alamatOrbit(id), { signal: AbortSignal.timeout(12_000) });
      if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
      return uraiOrbit(await respons.text(), id);
    }),
  );
  return [...dariServer, ...hasil.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))];
}

async function siapkan(): Promise<void> {
  if (sibuk || Date.now() - dicoba < 60_000 || (lintasan && Date.now() < hinggaPada)) return;
  sibuk = true;
  dicoba = Date.now();
  try {
    const [pustaka, orbit] = await Promise.all([
      import("./satelit-js"),
      ambilOrbit(),
    ]);
    const segar = orbit.filter((o) => Date.now() - Date.parse(o.epok) < EPOK_MAKS_MS);
    if (!segar.length) throw new Error("orbit kosong atau terlalu tua");
    const kini = Date.now();
    const semua: Lintasan[] = [];
    for (const o of segar) {
      semua.push(...cariLintasan(pustaka, o, kini, kini + HARI_DEPAN * 86_400_000));
      // Memberi jeda antar satelit, supaya layar tetap menjawab sentuhan di HP lambat.
      await new Promise((lanjut) => setTimeout(lanjut));
    }
    lintasan = semua.sort((a, b) => a.titik[0]!.waktu - b.titik[0]!.waktu);
    epok = segar.map((o) => o.epok).sort()[0]!;
    hinggaPada = kini + 6 * 3_600_000;
    gagal = false;
  } catch {
    gagal = lintasan === null;
  }
  sibuk = false;
  kabari();
}

const namaSatelit = (id: number) => SATELIT.find((s) => s.id === id)!;
const besok = (l: Lintasan) => l.titik.at(-1)!.waktu > Date.now();
const lama = (l: Lintasan) => Math.max(1, Math.round((l.titik.at(-1)!.waktu - l.titik[0]!.waktu) / 60_000));

export function isiOrbit(): Node[] {
  requestAnimationFrame(() => void siapkan());
  const daftar = (lintasan ?? []).filter(besok);
  return [
    ...(daftar.length ? [h("div", {}, ...daftar.slice(0, 5).map((l) => tombolBaris(`orbit-${l.kunci}`, { jenis: "satelit", id: l.kunci }, duaBaris(namaSatelit(l.id).singkat, `${tanggalWita(new Date(l.titik[0]!.waktu))}, ${jamWita(new Date(l.titik[0]!.waktu))}, ${lama(l)} menit`), h("strong", { class: "angka" }, `${Math.round(l.puncak.tinggi)}°`))))] : []),
    ...(lintasan && !daftar.length ? [h("p", { class: "kosong" }, `Tidak ada lintasan yang bisa dilihat dari Lombok dalam ${HARI_DEPAN} hari ke depan.`)] : []),
    ...(lintasan ? [] : [h("p", { class: "kosong", role: "status" }, gagal ? "Data orbit gagal diambil dari CelesTrak. Dicoba lagi otomatis saat Menu dibuka." : "Menghitung lintasan satelit di atas Lombok")]),
    catatan("Terlihat seperti bintang terang yang bergerak pelan tanpa berkedip. Angkanya tinggi tertinggi di langit, 90° berarti tepat di atas kepala. Awan bisa menutupinya."),
  ];
}

export const kepalaOrbit = (kunci: string) => {
  const l = lintasan?.find((d) => d.kunci === kunci);
  return { tempat: l ? namaSatelit(l.id).nama : "Satelit melintas", judul: l ? tanggalWita(new Date(l.titik[0]!.waktu)) : "Lintasan di langit Lombok", bacaan: l ? jamWita(new Date(l.titik[0]!.waktu)) : "Belum ada data", keterangan: l ? `Muncul di ${namaArah(l.titik[0]!.azimut)}, hilang di ${namaArah(l.titik.at(-1)!.azimut)}` : "Lintasan ini tidak ada lagi di daftar" };
};

const RUANG = "http://www.w3.org/2000/svg";
function svg(nama: string, atribut: Record<string, string | number>, isi = ""): SVGElement {
  const el = document.createElementNS(RUANG, nama);
  for (const [k, v] of Object.entries(atribut)) el.setAttribute(k, String(v));
  el.textContent = isi;
  return el;
}

// Kubah langit dilihat dari bawah: tepinya ufuk, tengahnya tepat di atas kepala, jadi timur berada di kiri.
function kubah(l: Lintasan): SVGElement {
  const letak = ({ tinggi, azimut }: { tinggi: number; azimut: number }) => {
    const r = 100 * (1 - tinggi / 90);
    return [130 - r * Math.sin(azimut * RAD), 130 - r * Math.cos(azimut * RAD)] as const;
  };
  const gambar = svg("svg", { viewBox: "-20 0 300 260", class: "kubah", role: "img", "aria-label": `Jalur dari ${namaArah(l.titik[0]!.azimut)} ke ${namaArah(l.titik.at(-1)!.azimut)}, setinggi ${Math.round(l.puncak.tinggi)} derajat` });
  gambar.append(svg("circle", { cx: 130, cy: 130, r: 100, class: "ufuk" }), svg("circle", { cx: 130, cy: 130, r: 50, class: "separuh" }));
  for (const [teks, x, y] of [["Utara", 130, 18], ["Selatan", 130, 250], ["Timur", 6, 134], ["Barat", 254, 134]] as const) gambar.append(svg("text", { x, y, "text-anchor": "middle" }, teks));
  gambar.append(svg("path", { class: "jalur", d: l.titik.map((t, i) => `${i ? "L" : "M"}${letak(t).map((n) => n.toFixed(1)).join(" ")}`).join("") }));
  const [x, y] = letak(l.titik.at(-1)!);
  const [x0, y0] = letak(l.titik.at(-4) ?? l.titik[0]!);
  // Panah menunjuk arah geraknya, karena garis saja tidak memberi tahu mana awal dan mana akhir.
  gambar.append(svg("path", { class: "panah-jalur", d: "M-7 -5 L3 0 L-7 5Z", transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((Math.atan2(y - y0, x - x0) * 180) / Math.PI).toFixed(0)})` }));
  return gambar;
}

export function isiOrbitSatu(kunci: string): Node[] {
  const l = lintasan?.find((d) => d.kunci === kunci);
  if (!l) return [h("p", { class: "kosong" }, "Lintasannya sudah lewat atau hitungannya sudah diperbarui."), penafian()];
  const [awal, akhir] = [l.titik[0]!, l.titik.at(-1)!];
  const saat = (t: TitikLangit) => `${jamWita(new Date(t.waktu))}, ${Math.round(t.tinggi)}° di ${namaArah(t.azimut)}`;
  return [
    bagian("Jalur di langit", kubah(l), catatan("Pegang di atas kepala, lalu hadapkan tulisan Utara ke utara.")),
    bagian("Rincian", h("dl", {}, baris("Mulai terlihat", saat(awal)), baris("Tertinggi", saat(l.puncak)), baris("Hilang", saat(akhir)))),
    bagian("Asal data", h("dl", {}, baris("Jenis", "Hitungan dari data orbit, bukan pengamatan"), baris("Data orbit", kapanWita(new Date(epok))), baris("Dihitung untuk", "Lombok Tengah. Di ujung pulau bedanya beberapa detik")), tautan("https://celestrak.org", "Tentang data CelesTrak")),
    penafian(),
  ];
}
