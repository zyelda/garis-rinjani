import { TITIK_LAUT, TITIK_UDARA, kategoriOmbak, kategoriPm25, kotakUdara, rataPm25 } from "../bersama/lingkungan";
import { KECAMATAN } from "../bersama/bmkg";
import { jarakKm } from "../bersama/geo";
import type { Kecamatan, TitikPanas } from "../bersama/tipe";
import { aksi, bagian, baris, barisStatus, belumAda, catatan, dicek, duaBaris, koma, lencana, penafian, tautan, tombolBaris } from "./bagian";
import { keadaan, kunciPanas, lautPada, panasPada, type KeadaanLaut } from "./data";
import pesisir from "./data/pesisir.json";
import { h } from "./dom";
import { ikon } from "./ikon";
import { JARAK_CITRA_MAKS_MS, citraLama, keadaanAwan, keadaanCahaya, statusAwan } from "./keadaan-citra";
import { namaArah } from "./matahari";
import { RINJANI, levelRinjani, pendakianBerlaku, rinjaniBasi, tanggalIsi } from "./rinjani";
import { setelan } from "./setelan";
import { jamWita, kapanWita, tanggalWita } from "./waktu";

const MARITIM = "https://www.bmkg.go.id/cuaca/maritim";
const JAM_MS = 3_600_000;
const satu = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const titikLautUntuk = (kode: string) => TITIK_LAUT.find((t) => t.id === (pesisir as Record<string, string>)[kode]) ?? null;
export const bacaanOmbak = (l: KeadaanLaut | null) => (l?.ombak == null ? "Belum ada data" : `${satu(l.ombak)} m`);
export const kalimatAngin = (l: KeadaanLaut) => (l.angin === null ? "Angin belum ada data" : `Angin ${Math.round(l.angin)} km/jam${l.arahAngin === null ? "" : ` dari ${namaArah(l.arahAngin)}`}`);
const kategori = (ombak: number | null) => {
  const nama = ombak === null ? null : kategoriOmbak(ombak);
  return nama ? `, gelombang ${nama}` : "";
};

export function barisLaut(id: string, waktu: Date): HTMLElement {
  const t = TITIK_LAUT.find((d) => d.id === id)!;
  const l = lautPada(id, waktu);
  return tombolBaris(`laut-${id}`, { jenis: "laut", id }, duaBaris(t.nama, l ? `${kalimatAngin(l)}${kategori(l.ombak)}` : "Belum ada data untuk jam ini"), h("strong", { class: "angka" }, l?.ombak == null ? "" : `${satu(l.ombak)} m`));
}

export function barisUdara(id: string, waktu: Date): HTMLElement {
  const t = TITIK_UDARA.find((d) => d.id === id)!;
  const deret = keadaan.udara?.data[id];
  const nilai = deret ? rataPm25(deret, waktu) : null;
  return tombolBaris(`udara-${id}`, { jenis: "udara", id }, duaBaris(t.nama, nilai === null ? "Belum ada data untuk jam ini" : `PM2,5 rata-rata 24 jam, kategori ${kategoriPm25(nilai)}`), h("strong", { class: "angka" }, nilai === null ? "" : `${Math.round(nilai)} µg/m³`));
}

export const isiLautRingkas = (waktu: Date): Node[] => [
  keadaan.laut ? h("div", {}, ...TITIK_LAUT.map((t) => barisLaut(t.id, waktu))) : belumAda("laut", ""),
  catatan("Hitungan model Open-Meteo, bukan hasil alat ukur. Sebelum melaut, periksa prakiraan resmi."),
  tautan(MARITIM, "Lihat cuaca maritim di BMKG"),
];

export const isiUdaraRingkas = (waktu: Date): Node[] => [
  keadaan.udara ? h("div", {}, ...TITIK_UDARA.map((t) => barisUdara(t.id, waktu))) : belumAda("udara", ""),
  catatan("Hitungan model CAMS, bukan alat ukur. Satu angka mewakili kotak sekitar 45 km, jadi asap di satu desa tidak akan terlihat di sini."),
];

const dekatDengan = (p: TitikPanas) => [...KECAMATAN].sort((a, b) => jarakKm([a.lon, a.lat], [p.bujur, p.lintang]) - jarakKm([b.lon, b.lat], [p.bujur, p.lintang]))[0]!;

export function isiPanasRingkas(waktu: Date): Node[] {
  const daftar = panasPada(waktu);
  return [
    daftar.length
      ? h("div", {}, ...daftar.slice(0, 12).map((p) => tombolBaris(`panas-${kunciPanas(p)}`, { jenis: "panas", kunci: kunciPanas(p) }, ikon("panas", "ikon bahaya"), duaBaris(`Dekat ${dekatDengan(p).nama}`, `${kapanWita(new Date(p.waktu))}, satelit ${p.satelit}, keyakinan ${p.keyakinan}`))))
      : belumAda("panas", `Tidak ada titik panas di Lombok pada data NASA FIRMS untuk 24 jam sebelum ${kapanWita(waktu)}.${dicek("panas")} Awan tebal bisa menutupi titik panas dari satelit.`),
    daftar.length > 12 ? catatan(`${daftar.length - 12} titik lain tampak di peta.`) : h("span", {}),
    catatan("Titik panas adalah permukaan yang jauh lebih panas dari sekitarnya. Belum tentu kebakaran."),
    tautan("https://firms.modaps.eosdis.nasa.gov/map/", "Lihat peta NASA FIRMS"),
  ];
}

const cekMagma = () => tautan(RINJANI.sumber, "Lihat di MAGMA Indonesia");
const barisPendakian = () =>
  pendakianBerlaku() ? [h("p", {}, RINJANI.pendakian.isi), catatan("Dicek ", tanggalWita(tanggalIsi(RINJANI.dicek)), ", lewat ", h("a", { href: RINJANI.pendakian.sumber, target: "_blank", rel: "noopener" }, RINJANI.pendakian.namaSumber))] : [h("p", { class: "kosong" }, "Belum ada data penutupan jalur yang masih berlaku.")];

export const isiRinjaniRingkas = (): Node[] => [
  tombolBaris("rinjani", { jenis: "rinjani" }, ikon("rinjani", "ikon bahaya"), duaBaris(rinjaniBasi() ? "Belum diperbarui, cek MAGMA Indonesia" : levelRinjani, `${rinjaniBasi() ? `Terakhir ${levelRinjani}, ` : ""}dicek ${tanggalWita(tanggalIsi(RINJANI.dicek))}`)),
  ...(pendakianBerlaku() ? [catatan(RINJANI.pendakian.isi)] : []),
];

export function teksCitraAwan(waktu: Date): string {
  const { tampil, terbaru, dicek, sibuk, gagal, putar } = keadaanAwan;
  if (putar) return tampil === null ? putar : `${jamWita(new Date(tampil))}. ${putar}`;
  if (tampil !== null) return `${kapanWita(new Date(tampil))}, pengamatan satelit`;
  if (terbaru !== null && waktu.getTime() > terbaru + JARAK_CITRA_MAKS_MS) return `Belum ada untuk jam ini. Citra terbaru ${kapanWita(new Date(terbaru))}`;
  if (gagal) return "Gagal diambil dari NASA. Dicoba lagi otomatis";
  return sibuk || dicek === null ? "Mengambil citra awan dari NASA" : "Belum ada data untuk jam ini";
}

const tombolNyala = (nama: "awan" | "cahaya", teks: string) => h("button", { type: "button", class: "tombol", "data-kunci": `nyala-${nama}`, click: () => aksi.nyalakan(nama) }, teks);

export function isiAwan(waktu: Date): Node[] {
  const penjelasan = catatan(
    keadaanAwan.tampil !== null && keadaanAwan.siang
      ? "Citra cahaya tampak satelit Himawari, sekitar 1 km. Setelah matahari rendah, yang dipakai citra inframerah sekitar 2,4 km."
      : "Citra inframerah satelit Himawari, sekitar 2,4 km. Makin dingin puncak awannya, makin putih. Awan rendah yang hangat bisa tidak tampak.",
  );
  if (!setelan.lapisan.awan) return [penjelasan, tombolNyala("awan", "Tampilkan awan di peta")];
  const akhir = keadaanAwan.tampil ?? keadaanAwan.terbaru;
  const lama = citraLama(waktu.getTime()) && !keadaanAwan.gagal;
  const putar = h("button", { type: "button", class: "tombol", "data-kunci": "putar-awan", id: "putar-awan", click: () => aksi.putarAwan() }, Date.now() - waktu.getTime() < JAM_MS ? "Putar awan 3 jam terakhir" : `Putar awan 3 jam sampai ${jamWita(new Date(akhir ?? waktu))}`);
  // Tetap bisa menerima fokus selama memutar, supaya pengguna keyboard tidak terlempar ke awal lembar.
  if (akhir === null || keadaanAwan.putar !== null) putar.setAttribute("aria-disabled", "true");
  return [
    h("dl", {}, baris("Citra di peta", h("span", { id: "jam-awan", role: "status" }, teksCitraAwan(waktu))), baris("Status", lama ? "dari arsip NASA" : lencana(statusAwan(), keadaanAwan.terbaru === null && !keadaanAwan.gagal))),
    penjelasan,
    matchMedia("(prefers-reduced-motion: reduce)").matches ? catatan("Putaran awan dimatikan karena perangkat ini meminta gerak dikurangi.") : putar,
  ];
}

export function isiCahaya(waktu: Date): Node[] {
  const { tanggal, sibuk, gagal, terlihat } = keadaanCahaya;
  const label = catatan("Ilustrasi dari data satelit, resolusi sekitar 500 m. Cahayanya dirapikan mengikuti jalan utama.");
  if (!setelan.lapisan.cahaya) return [label, tombolNyala("cahaya", "Tampilkan cahaya malam di peta")];
  const letak = terlihat ? "Tampak sekarang" : `Tampak setelah matahari terbenam. Jam peta kini ${jamWita(waktu)}`;
  return [
    h("dl", {}, baris("Data malam", tanggal ? tanggalWita(tanggalIsi(tanggal)) : sibuk ? "Mengambil cahaya malam dari NASA" : gagal ? "Gagal diambil dari NASA. Dicoba lagi otomatis" : "Belum ada data"), baris("Di peta", tanggal ? letak : "Belum tampak")),
    label,
  ];
}

export function kepalaLaut(id: string, waktu: Date) {
  const l = lautPada(id, waktu);
  return { tempat: TITIK_LAUT.find((t) => t.id === id)!.nama, judul: `Model ombak ${kapanWita(l?.waktu ?? waktu)}`, bacaan: bacaanOmbak(l), keterangan: l ? `${kalimatAngin(l)}${kategori(l.ombak)}` : "Belum ada data untuk jam ini" };
}

export function isiLaut(id: string, waktu: Date): Node[] {
  const l = lautPada(id, waktu);
  const angka = (n: number | null, satuan: string) => (n === null ? "Belum ada data" : `${koma(n)} ${satuan}`);
  const berikut = Array.from({ length: 8 }, (_, i) => lautPada(id, new Date((l?.waktu ?? waktu).getTime() + (i + 1) * 3 * JAM_MS))).filter((d) => d !== null);
  return [
    bagian(
      "Rincian jam ini",
      l
        ? h("dl", {}, baris("Tinggi ombak", angka(l.ombak, "m")), baris("Ombak datang dari", l.arahOmbak === null ? "Belum ada data" : namaArah(l.arahOmbak)), baris("Jarak antar ombak", angka(l.periode, "detik")), baris("Angin", angka(l.angin, "km/jam")), baris("Hembusan", angka(l.hembusan, "km/jam")))
        : belumAda("laut", "Belum ada data untuk jam ini."),
    ),
    ...(berikut.length
      ? [bagian("Jam berikutnya", h("ul", { class: "daftar" }, ...berikut.map((d) => h("li", { class: "langkah tanpa-ikon" }, h("span", { class: "angka" }, jamWita(d.waktu).replace(" WITA", ""), h("span", { class: "meta" }, tanggalWita(d.waktu))), h("span", {}, kalimatAngin(d)), h("strong", { class: "angka" }, d.ombak === null ? "tidak ada" : `${satu(d.ombak)} m`)))))]
      : []),
    bagian("Asal data", h("dl", {}, baris("Jenis", "Hitungan model, bukan hasil alat ukur"), baris("Tinggi ombak", "Rata-rata sepertiga ombak tertinggi. Ombak tunggal bisa lebih tinggi"), barisStatus("laut")), tautan(MARITIM, "Lihat cuaca maritim di BMKG")),
    penafian(),
  ];
}

export function kepalaUdara(id: string, waktu: Date) {
  const deret = keadaan.udara?.data[id];
  const nilai = deret ? rataPm25(deret, waktu) : null;
  return { tempat: TITIK_UDARA.find((t) => t.id === id)!.nama, judul: `Model PM2,5 rata-rata 24 jam sampai ${kapanWita(waktu)}`, bacaan: nilai === null ? "Belum ada data" : `${Math.round(nilai)} µg/m³`, keterangan: nilai === null ? "Data 24 jamnya belum lengkap" : `Kategori ${kategoriPm25(nilai)}` };
}

export const isiUdara = (id: string, waktu: Date): Node[] => {
  const deret = keadaan.udara?.data[id];
  const berikut = deret ? [6, 12, 18, 24].map((jam) => new Date(waktu.getTime() + jam * JAM_MS)).map((t) => ({ t, nilai: rataPm25(deret, t) })).filter((d) => d.nilai !== null) : [];
  return [
    bagian("Arti angkanya", h("p", {}, "PM2,5 adalah debu halus yang bisa masuk sampai ke paru-paru. Kategorinya memakai batas BMKG untuk rata-rata 24 jam: baik sampai 15,5, sedang sampai 55,4, tidak sehat sampai 150,4.")),
    ...(berikut.length ? [bagian("Perkiraan berikutnya", h("dl", {}, ...berikut.map((d) => baris(kapanWita(d.t), `${Math.round(d.nilai!)} µg/m³, ${kategoriPm25(d.nilai!)}`))))] : []),
    bagian("Asal data", h("dl", {}, baris("Jenis", "Hitungan model CAMS, bukan hasil alat ukur"), baris("Ketelitian", "Satu angka untuk kotak sekitar 45 km"), barisStatus("udara")), tautan("https://www.bmkg.go.id/kualitas-udara/pm25", "Lihat alat ukur PM2,5 milik BMKG")),
    penafian(),
  ];
};

export const kepalaPanas = (p: TitikPanas) => ({ tempat: `Dekat ${dekatDengan(p).nama}, ${dekatDengan(p).kabupaten}`, judul: "Titik panas", bacaan: jamWita(new Date(p.waktu)), keterangan: `${tanggalWita(new Date(p.waktu))}, keyakinan ${p.keyakinan}` });

export const isiPanas = (p: TitikPanas): Node[] => [
  bagian("Rincian", h("dl", {}, baris("Terlihat", kapanWita(new Date(p.waktu))), baris("Satelit", p.satelit), baris("Keyakinan", p.keyakinan), baris("Daya pancar", p.dayaMw === null ? "Belum ada data" : `${koma(p.dayaMw)} MW`), baris("Letak", `${koma(-p.lintang, 3)}° LS, ${koma(p.bujur, 3)}° BT`))),
  bagian("Arti titik panas", h("p", {}, "Satelit melihat permukaan yang jauh lebih panas dari sekitarnya. Penyebabnya bisa pembakaran lahan, api, atau atap yang sangat panas, jadi belum tentu kebakaran. Letaknya bisa meleset beberapa ratus meter."), h("p", {}, "Kalau melihat api, hubungi pemadam kebakaran atau BPBD setempat.")),
  bagian("Asal data", h("dl", {}, baris("Jenis", "Pengamatan satelit"), barisStatus("panas")), tautan("https://firms.modaps.eosdis.nasa.gov/map/", "Lihat peta NASA FIRMS")),
  penafian(),
];

export const kepalaRinjani = () => ({ tempat: "Gunung Rinjani", judul: "Tingkat aktivitas gunung", bacaan: levelRinjani, keterangan: rinjaniBasi() ? "Belum diperbarui, cek MAGMA Indonesia" : `Dicek ${tanggalWita(tanggalIsi(RINJANI.dicek))}` });

export const isiRinjani = (): Node[] => [
  bagian("Anjuran PVMBG", h("p", {}, RINJANI.anjuran), catatan(`Dari laporan ${tanggalWita(tanggalIsi(RINJANI.laporan))}. Garis putus di peta menandai radius ${koma(RINJANI.radiusKm)} km dari kawah Barujari.`), cekMagma()),
  bagian("Pendakian", ...barisPendakian()),
  bagian("Asal data", h("dl", {}, baris("Jenis", "Dicatat manual dari situs resmi"), baris("Terakhir dicek", tanggalWita(tanggalIsi(RINJANI.dicek))), baris("Status", lencana(rinjaniBasi() ? "terlambat" : "terbaru")))),
  penafian(),
];

export const barisLingkunganKecamatan = (k: Kecamatan, waktu: Date): Node[] => {
  const t = titikLautUntuk(k.kode);
  return [
    ...(t ? [bagian("Ombak dan angin laut terdekat", keadaan.laut ? barisLaut(t.id, waktu) : belumAda("laut", ""))] : []),
    bagian("Kualitas udara", keadaan.udara ? barisUdara(kotakUdara(k.lon, k.lat), waktu) : belumAda("udara", "")),
  ];
};
