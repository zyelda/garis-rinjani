import type { Feature } from "geojson";
import type { ExpressionSpecification } from "maplibre-gl";
import { ATRIBUSI_SUHU_LAUT, SISI_KOTAK, TINGKAT_KARANG, type KotakLaut, type SuhuLaut } from "../../bersama/suhu-laut";
import type { Hasil } from "../../bersama/tipe";
import { bagian as seksi, baris, catatan, koma, lencana, tautan } from "../bagian";
import { h } from "../dom";
import { kapanWita } from "../waktu";
import { SEGARA, asalData, legenda, legendaDaftar, tanggalPanjang } from "./komponen";
import { adaDataset, ambilDataset } from "./manifest";
import { sumberPetak } from "./petak";
import type { Bagian, Kait, Kotak, Ruang } from "./tipe";

const GILI: [number, number] = [116.05, -8.35];
// Dibatasi laut di sekitar Lombok, karena kotaknya berhenti di pantai dan akan memperlihatkan bentuk Bali dan Sumbawa.
const LAUT_LOMBOK: Kotak = [115.75, -9.15, 116.75, -8.05];
const TERLAMBAT_MS = 5 * 86_400_000;
const WARNA_TINGKAT = ["#469fa8", "#f2c14e", "#f58a3c", "#ff6b57", "#b3261e"];
// Warna karang memakai tinta dan pasir, bukan warna bahaya.
const WARNA_KARANG: Record<string, string> = { "Karang/alga": "#8bcdd1", Lamun: "#a9bb96", Pasir: "#efe6cf", "Pecahan karang": "#b3a98f", Batu: "#6b6a5c", "Lapisan mikroalga": "#469fa8" };

export const dekatGili = (kotak: KotakLaut[]) => kotak.reduce((a, b) => (Math.hypot(b[0] - GILI[0], b[1] - GILI[1]) < Math.hypot(a[0] - GILI[0], a[1] - GILI[1]) ? b : a));
export const lautSekitar = (kotak: KotakLaut[]) => kotak.filter(([x, y]) => x > LAUT_LOMBOK[0] && x < LAUT_LOMBOK[2] && y > LAUT_LOMBOK[1] && y < LAUT_LOMBOK[3]);

async function ambil(signal: AbortSignal): Promise<Hasil<SuhuLaut>> {
  const respons = await fetch("/api/suhu-laut", { signal });
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  const hasil = (await respons.json()) as Hasil<SuhuLaut>;
  if (!hasil.data?.kotak?.length) throw new Error("suhu laut kosong");
  return hasil;
}

const bidang = ([x, y, suhu, , , tingkat]: KotakLaut): Feature => {
  const s = SISI_KOTAK / 2;
  return { type: "Feature", properties: { suhu, tingkat: tingkat ?? -1 }, geometry: { type: "Polygon", coordinates: [[[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s], [x - s, y - s]]] } };
};

function asalLaut(hasil: Hasil<SuhuLaut>): HTMLElement {
  const lama = Date.now() - Date.parse(hasil.data.hari) > TERLAMBAT_MS;
  return seksi(
    "Asal data",
    h("dl", {}, baris("Sumber", `${ATRIBUSI_SUHU_LAUT}, data terbuka`), baris("Hari pengamatan", tanggalPanjang(hasil.data.hari)), baris("Status", h("span", {}, lencana(lama ? "terlambat" : "terbaru"), hasil.diambilPada ? `, diambil ${kapanWita(new Date(hasil.diambilPada))}` : ""))),
    catatan("Pengamatan satelit harian. Satu kotak mewakili sekitar 5 km, jadi beda suhu antar gili tidak terlihat."),
    tautan("https://coralreefwatch.noaa.gov/", "Tentang data NOAA Coral Reef Watch"),
  );
}
const karangBelumAda = async () => ((await adaDataset("karang").catch(() => false)) ? [] : [seksi("Peta karang", h("p", { class: "kosong" }, "Belum tersedia. Peta karang Tiga Gili akan muncul di sini setelah datanya diterima dari Allen Coral Atlas."))]);

async function pasangKotak(ruang: Ruang, warna: ExpressionSpecification, sudah?: Hasil<SuhuLaut>) {
  const hasil = sudah ?? (await ambil(ruang.signal));
  ruang.papan.tambahSumber("cerita-laut", { type: "geojson", data: { type: "FeatureCollection", features: lautSekitar(hasil.data.kotak).map(bidang) }, maxzoom: 9 });
  ruang.papan.tambahLapisan({ id: "cerita-laut", type: "fill", source: "cerita-laut", paint: { "fill-color": warna, "fill-opacity": 0.75, "fill-antialias": false } }, "jalan");
  ruang.konteks.arahkan({ kotak: LAUT_LOMBOK });
  return hasil;
}

async function suhu(ruang: Ruang): Promise<Kait> {
  const { isi, konteks, signal } = ruang;
  const hasil = await ambil(signal);
  const nilai = lautSekitar(hasil.data.kotak).map((k) => k[2]);
  const [min, maks] = [Math.min(...nilai), Math.max(...nilai)];
  const langkah = Math.max(0.01, (maks - min) / SEGARA.length);
  await pasangKotak(ruang, ["step", ["get", "suhu"], SEGARA[0]!, ...SEGARA.slice(1).flatMap((w, i) => [min + langkah * (i + 1), w])] as unknown as ExpressionSpecification, hasil);
  const gili = dekatGili(hasil.data.kotak);
  const beda = gili[3];
  konteks.kepala(`${koma(gili[2])}°C`, `Suhu permukaan laut dekat Tiga Gili, ${tanggalPanjang(hasil.data.hari)}`);
  konteks.simpan("suhu");
  isi.append(
    h("div", { class: "bagian" }, legenda("Suhu permukaan laut", SEGARA, [`${koma(min)}°C`, `${koma(maks)}°C`]), beda === null ? h("span", {}) : h("p", { class: "catatan" }, Math.abs(beda) < 0.05 ? "Suhunya sama dengan rata-rata tanggal ini." : `${koma(Math.abs(beda))}°C lebih ${beda > 0 ? "hangat" : "dingin"} dari rata-rata tanggal ini.`)),
    ...(await karangBelumAda()),
    asalLaut(hasil),
  );
  return {};
}

async function tekanan(ruang: Ruang): Promise<Kait> {
  const { isi, konteks } = ruang;
  const hasil = await pasangKotak(ruang, ["match", ["get", "tingkat"], ...WARNA_TINGKAT.flatMap((w, i) => [i, w]), "rgba(0,0,0,0)"] as unknown as ExpressionSpecification);
  const [, , , , panas, tingkat] = dekatGili(hasil.data.kotak);
  konteks.kepala(tingkat === null ? "Belum ada data" : TINGKAT_KARANG[tingkat]!, `Tekanan panas karang dekat Tiga Gili, ${tanggalPanjang(hasil.data.hari)}`);
  konteks.simpan("tekanan");
  isi.append(
    seksi("Tekanan panas pada karang", legendaDaftar(TINGKAT_KARANG.map((nama, i) => ({ nama, warna: WARNA_TINGKAT[i]! }))), h("dl", {}, baris("Panas terkumpul", panas === null ? "Belum ada data" : `${koma(panas)} °C-minggu`))),
    catatan("Panas terkumpul dihitung dari seberapa hangat laut dan berapa minggu berlangsung selama 12 minggu terakhir. Ini ukuran risiko, bukan pengamatan karangnya."),
    ...(await karangBelumAda()),
    asalLaut(hasil),
  );
  return {};
}

async function karang({ papan, isi, signal, konteks }: Ruang): Promise<Kait> {
  if (!(await adaDataset("karang"))) {
    konteks.kepala("", "Belum tersedia");
    isi.append(...(await karangBelumAda()));
    return {};
  }
  const d = await ambilDataset("karang", signal);
  papan.tambahSumber("cerita-karang", sumberPetak(d, () => {}));
  papan.tambahLapisan({ id: "cerita-karang", type: "fill", source: "cerita-karang", "source-layer": "karang", paint: { "fill-color": ["match", ["get", "kelas"], ...Object.entries(WARNA_KARANG).flat(), "rgba(0,0,0,0)"] as unknown as ExpressionSpecification, "fill-opacity": 0.8 } }, "jalan");
  konteks.arahkan({ kotak: d.bounds });
  konteks.kepala("Tiga Gili", "Dasar laut dangkal, bukan untuk navigasi");
  konteks.simpan("karang");
  isi.append(h("div", { class: "bagian" }, legendaDaftar(Object.keys(d.hektare).map((nama) => ({ nama: `${nama}, ${koma(d.hektare[nama]!)} ha`, warna: WARNA_KARANG[nama] ?? "#6b6a5c" })))), asalData(d));
  return {};
}

const semua: Bagian[] = [
  { id: "suhu", nama: "Suhu laut", pasang: suhu },
  { id: "tekanan", nama: "Tekanan panas", pasang: tekanan },
  { id: "karang", nama: "Karang", pasang: karang },
];
// Selama datanya belum ada, pilihannya tidak ditampilkan. Keterangannya ada di dua bagian lain.
export const daftarBagian = async () => ((await adaDataset("karang").catch(() => false)) ? semua : semua.filter((b) => b.id !== "karang"));
