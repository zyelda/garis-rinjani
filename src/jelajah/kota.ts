import type { FeatureCollection } from "geojson";
import type { ExpressionSpecification } from "maplibre-gl";
import { bagian as seksi, baris, catatan, koma } from "../bagian";
import { h } from "../dom";
import type { Tingkat } from "../kualitas";
import { SEGARA, asalData, kabarPetak, legenda, legendaDaftar, penggeserTahun, ribuan } from "./komponen";
import { ambilDataset, ambilJson } from "./manifest";
import { sumberPetak, ulangPetak } from "./petak";
import type { Bagian, Kait, Kotak, Ruang } from "./tipe";

const PULAU: Kotak = [115.82, -8.96, 116.74, -8.21];
const PUSAT_MATARAM: [number, number] = [116.112, -8.586];

async function bangunan({ papan, isi, signal, tingkat, konteks }: Ruang): Promise<Kait> {
  const d = await ambilDataset("bangunan", signal);
  const kabar = kabarPetak(() => ulangPetak(papan.peta, "bangunan"));
  papan.tambahSumber("cerita-bangunan", sumberPetak(d, kabar.gagal));
  // Warnanya mengikuti bangunan di peta utama, yang meredup di malam hari.
  const atap = (papan.peta.getLayer("bangunan-3d") && (papan.peta.getPaintProperty("bangunan-3d", "fill-extrusion-color") as string | undefined)) || "#e2dac8";
  const dasar = { source: "cerita-bangunan", "source-layer": "bangunan" };
  const pasang = (t: Tingkat) => {
    papan.buangLapisan("cerita-bangunan");
    papan.buangLapisan("cerita-bangunan-denah");
    const datar = t === "ringan";
    papan.tambahLapisan({ ...dasar, id: "cerita-bangunan-denah", type: "fill", minzoom: 13, maxzoom: datar ? 24 : 14.2, paint: { "fill-color": atap, "fill-opacity": 0.85 } }, "tempat");
    if (!datar) papan.tambahLapisan({ ...dasar, id: "cerita-bangunan", type: "fill-extrusion", minzoom: 14, paint: { "fill-extrusion-color": atap, "fill-extrusion-height": ["get", "h"], "fill-extrusion-opacity": 0.92 } }, "tempat");
  };
  pasang(tingkat);
  konteks.arahkan({ pusat: PUSAT_MATARAM, zoom: 15.4, miring: 60 });
  konteks.kepala("Mataram", "Tinggi bangunan perkiraan");
  konteks.simpan("bangunan");
  isi.append(
    h("div", { class: "bagian" }, legendaDaftar([{ warna: atap, nama: "Bangunan, dengan tinggi perkiraan" }]), catatan("Hanya Kota Mataram dan sekitarnya. Dekatkan peta sampai jalannya jelas, lalu miringkan dengan dua jari."), kabar.el),
    seksi("Isi data", h("dl", {}, baris("Bangunan", ribuan(d.jumlah)), baris("Punya perkiraan tinggi", `${koma(d.berukur * 100)}%`), baris("Sisanya", "Digambar setinggi satu lantai, 3,5 m"))),
    asalData(d),
  );
  return { aturKualitas: pasang };
}

async function heksagon({ papan, signal }: Ruang) {
  const d = await ambilDataset("penduduk", signal);
  const data = await ambilJson<FeatureCollection>(d, "heksagon.json", signal);
  signal.throwIfAborted();
  papan.tambahSumber("cerita-penduduk", { type: "geojson", data, maxzoom: 12 });
  return d;
}

const BATAS_TUMBUH = [0.3, 1, 2, 4, 8];
const [TAHUN_MIN, TAHUN_MAKS] = [2016, 2023];
const TAHUN_BAWAAN = 2018;
const kolom = (tahun: number) => `b${tahun % 100}`;

async function pertumbuhan(ruang: Ruang): Promise<Kait> {
  const { papan, isi, konteks, tahun } = ruang;
  const d = await heksagon(ruang);
  papan.tambahLapisan({ id: "cerita-pertumbuhan", type: "fill", source: "cerita-penduduk", paint: { "fill-opacity": 0.72 } }, "jalan");
  konteks.arahkan({ kotak: PULAU });
  const rata = (t: number) => d.rataRata[kolom(t)]!;
  const semua = Array.from({ length: TAHUN_MAKS - TAHUN_MIN + 1 }, (_, i) => TAHUN_MIN + i);
  let dari = TAHUN_BAWAAN;
  let sampai = Math.min(TAHUN_MAKS, Math.max(TAHUN_MIN, tahun ?? TAHUN_MAKS));
  const kabar = h("p", { class: "meta catatan", role: "status" });
  const lukis = () => {
    const [a, b] = dari <= sampai ? [dari, sampai] : [sampai, dari];
    const selisih = ["-", ["get", kolom(b)], ["get", kolom(a)]];
    papan.peta.setPaintProperty("cerita-pertumbuhan", "fill-color", ["step", selisih, "rgba(0,0,0,0)", ...BATAS_TUMBUH.flatMap((n, i) => [n, SEGARA[i]!])] as unknown as ExpressionSpecification);
    const [x, y] = [rata(a), rata(b)];
    konteks.kepala(a === b ? "Tahun sama" : `+${koma(y - x, 2)} poin`, a === b ? "Pilih dua tahun yang berbeda" : `Rata-rata Lombok, dari ${koma(x, 2)}% (${a}) menjadi ${koma(y, 2)}% (${b})`);
    konteks.simpan("pertumbuhan", sampai);
    kabar.textContent = a < 2018 && a !== b ? "Tahun 2016 dan 2017 kurang andal, karena citranya lebih sedikit. Sebagian perubahannya bisa berasal dari situ." : "";
  };
  const acuan = h("select", { id: "tahun-acuan", change: () => {
    dari = Number(acuan.value);
    lukis();
  } }, ...semua.map((t) => h("option", { value: t }, t < 2018 ? `${t}, kurang andal` : String(t))));
  acuan.value = String(dari);
  const geser = penggeserTahun({
    papan,
    label: "Sampai tahun",
    jumlah: semua.length,
    awal: sampai - TAHUN_MIN,
    teks: (ke) => String(TAHUN_MIN + ke),
    batang: semua.map(rata),
    artiBatang: "Tinggi batang adalah persen permukaan Lombok yang terbaca sebagai bangunan.",
    sumbu: [[0, "2016"], [2, "2018"], [semua.length - 1, "2023"]],
    langkahMs: 1000,
    ganti: (ke) => {
      sampai = TAHUN_MIN + ke;
      lukis();
    },
  });
  isi.append(
    h("div", { class: "bagian pilih-acuan" }, h("label", { for: "tahun-acuan" }, "Dibanding tahun"), acuan),
    geser.el,
    h("div", { class: "bagian" }, legenda("Tambahan bangunan, dalam poin persen luas permukaan", SEGARA, ["0,3", "8 ke atas"]), catatan("Tanpa warna berarti hampir tidak berubah. Satu segi enam mewakili sekitar 0,7 km persegi, bukan rumah satu per satu."), kabar),
    asalData(d),
  );
  return { aturWaktu: (t) => geser.atur(t - TAHUN_MIN) };
}

async function penduduk(ruang: Ruang): Promise<Kait> {
  const { papan, isi, konteks } = ruang;
  const d = await heksagon(ruang);
  papan.tambahLapisan({ id: "cerita-penduduk", type: "fill", source: "cerita-penduduk", filter: [">", ["get", "p"], 0], paint: { "fill-opacity": 0.72, "fill-color": ["step", ["get", "p"], SEGARA[0]!, 30, SEGARA[1]!, 55, SEGARA[2]!, 75, SEGARA[3]!, 92, SEGARA[4]!] as unknown as ExpressionSpecification } }, "jalan");
  konteks.arahkan({ kotak: PULAU });
  konteks.kepala("Jarang sampai padat", "Kepadatan penduduk, dibandingkan antar wilayah di Lombok");
  konteks.simpan("penduduk");
  isi.append(
    h("div", { class: "bagian" }, legenda("Kepadatan penduduk, dari yang paling jarang", SEGARA, ["Jarang", "Padat"]), catatan("Jumlah jiwanya tidak ditampilkan, karena untuk Lombok angkanya lebih rendah dari jumlah penduduk resmi. Urutan dari jarang ke padat tetap bisa dibaca. Tanpa warna berarti tidak ada data penduduk.")),
    asalData(d),
  );
  return {};
}

export const bagian: Bagian[] = [
  { id: "bangunan", nama: "Bangunan 3D", siang: true, pasang: bangunan },
  { id: "pertumbuhan", nama: "Pertumbuhan", pasang: pertumbuhan },
  { id: "penduduk", nama: "Penduduk", pasang: penduduk },
];
