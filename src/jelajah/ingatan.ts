import type { ExpressionSpecification, FilterSpecification } from "maplibre-gl";
import { bagian as seksi, baris, catatan, duaBaris, koma } from "../bagian";
import { h } from "../dom";
import { titik } from "../lapisan";
import { jamWita, padaMenitWita, tanggalIsoWita } from "../waktu";
import { asalData, kabarPetak, legendaDaftar, penggeserTahun, ribuan, tanggalPanjang } from "./komponen";
import { ambilDataset, ambilJson } from "./manifest";
import { sumberPetak, ulangPetak } from "./petak";
import type { Bagian, Kait, Kotak, Ruang } from "./tipe";

export const pengantar = {
  isi: "Bagian ini berisi catatan gempa 2018, yang merenggut banyak nyawa dan rumah di Lombok.",
  tombol: "Lihat catatannya",
};

type Catatan = [id: string, waktu: number, magnitudo: number, kedalaman: number, bujur: number, lintang: number];
interface IsiGempa {
  rangkaian: Catatan[];
  sejarah: Catatan[];
}

const HARI_MS = 86_400_000;
// Tepat 10 km adalah angka bawaan USGS saat kedalamannya tidak bisa ditentukan.
const TIDAK_PASTI = 10;
const KEDALAMAN = [
  { mulai: 0, warna: "#ff6b57", nama: "Kedalaman kurang dari 20 km" },
  { mulai: 20, warna: "#f58a3c", nama: "20 sampai 40 km" },
  { mulai: 40, warna: "#f2c14e", nama: "Lebih dari 40 km" },
];
const harianWita = (ms: number) => padaMenitWita(new Date(ms), 0).getTime();
const kapan = (ms: number) => `${tanggalPanjang(tanggalIsoWita(new Date(ms)))}, ${jamWita(new Date(ms))}`;
const dalam = (km: number) => (km === TIDAK_PASTI ? "kedalaman tidak pasti" : `kedalaman ${koma(km)} km`);
const awalKalimat = (teks: string) => teks.replace(/^./, (c) => c.toUpperCase());

interface PilihanGempa {
  id: string;
  daftar: Catatan[];
  kotak: Kotak;
  jumlah: number;
  awal: number;
  // Langkah penggeser untuk sebuah gempa, dan sebaliknya batas waktu sebuah langkah.
  langkah: (ms: number) => number;
  teks: (ke: number) => string;
  sumbu: [number, string][];
  label: string;
  artiBatang: string;
  langkahMs: number;
  tahunKe?: (ke: number) => number;
}

async function pasangGempa({ papan, isi, konteks }: Ruang, p: PilihanGempa, asal: HTMLElement): Promise<Kait> {
  const lapisan = "cerita-gempa";
  papan.tambahSumber(lapisan, {
    type: "geojson",
    data: { type: "FeatureCollection", features: p.daftar.map(([id, waktu, m, km, x, y]) => titik({ id, m, km, ke: p.langkah(waktu) }, [x, y])) },
    maxzoom: 9,
  });
  const warna = ["step", ["get", "km"], KEDALAMAN[0]!.warna, ...KEDALAMAN.slice(1).flatMap((k) => [k.mulai, k.warna])] as unknown as ExpressionSpecification;
  papan.tambahLapisan({
    id: lapisan,
    type: "circle",
    source: lapisan,
    filter: ["<=", ["get", "ke"], -1],
    layout: { "circle-sort-key": ["-", 0, ["get", "m"]] },
    paint: { "circle-radius": ["interpolate", ["linear"], ["get", "m"], 4, 4, 5, 8, 6, 16, 7, 30], "circle-color": warna, "circle-stroke-color": warna, "circle-pitch-alignment": "map" },
  });
  papan.tambahLapisan({ id: `${lapisan}-pilih`, type: "circle", source: lapisan, filter: ["==", ["get", "id"], ""], paint: { "circle-radius": ["interpolate", ["linear"], ["get", "m"], 4, 8, 5, 12, 6, 20, 7, 34], "circle-color": "transparent", "circle-stroke-color": "#fffdf5", "circle-stroke-width": 2.5, "circle-pitch-alignment": "map" } });
  konteks.arahkan({ kotak: p.kotak });

  const rincian = h("p", { role: "status" }, "Ketuk sebuah lingkaran di peta, atau pilih dari daftar.");
  const pilih = (c: Catatan) => {
    geser.atur(Math.max(kini, p.langkah(c[1])));
    papan.peta.setFilter(`${lapisan}-pilih`, ["==", ["get", "id"], c[0]]);
    rincian.textContent = `M${koma(c[2])}, ${kapan(c[1])}, ${dalam(c[3])}.`;
  };
  const batang = Array.from({ length: p.jumlah }, () => 0);
  for (const c of p.daftar) batang[p.langkah(c[1])]!++;
  let kini = 0;
  const geser = penggeserTahun({
    papan,
    label: p.label,
    jumlah: p.jumlah,
    awal: p.awal,
    teks: p.teks,
    batang,
    artiBatang: p.artiBatang,
    sumbu: p.sumbu,
    langkahMs: p.langkahMs,
    ganti: (ke) => {
      kini = ke;
      const tampak = p.daftar.filter((c) => p.langkah(c[1]) <= ke);
      const kuat = tampak.reduce<Catatan | null>((a, b) => (!a || b[2] > a[2] ? b : a), null);
      const peta = papan.peta;
      const diHariIni = ["==", ["get", "ke"], ke];
      const pasti = ["!=", ["get", "km"], TIDAK_PASTI];
      peta.setFilter(lapisan, ["<=", ["get", "ke"], ke] as unknown as FilterSpecification);
      // Langkah yang sedang dilihat lebih tegas, yang sudah lewat tetap ada tetapi memudar.
      peta.setPaintProperty(lapisan, "circle-opacity", ["case", ["!", pasti], 0, diHariIni, 0.75, 0.28] as unknown as ExpressionSpecification);
      peta.setPaintProperty(lapisan, "circle-stroke-opacity", ["case", diHariIni, 1, 0.55] as unknown as ExpressionSpecification);
      peta.setPaintProperty(lapisan, "circle-stroke-width", ["case", diHariIni, 2.5, 1.25] as unknown as ExpressionSpecification);
      konteks.kepala(`${tampak.length} gempa`, kuat ? `Terkuat sejauh ini M${koma(kuat[2])}, ${tanggalPanjang(tanggalIsoWita(new Date(kuat[1])))}` : "Belum ada gempa sampai tanggal ini");
      konteks.simpan(p.id, p.tahunKe?.(ke));
    },
  });
  const terbesar = [...p.daftar].sort((a, b) => b[2] - a[2]).slice(0, 5);
  isi.append(
    geser.el,
    h("div", { class: "bagian" }, h("p", { class: "meta" }, "Makin besar lingkarannya, makin besar magnitudonya."), legendaDaftar([...KEDALAMAN, { warna: KEDALAMAN[0]!.warna, nama: "Lingkaran kosong: kedalaman tidak pasti", kosong: true }])),
    seksi("Gempa terpilih", rincian),
    seksi(
      "Lima yang terkuat",
      h("div", {}, ...terbesar.map((c) => h("button", { type: "button", class: "tombol-baris", click: () => pilih(c) }, h("strong", { class: "angka" }, `M${koma(c[2])}`), duaBaris(kapan(c[1]), awalKalimat(dalam(c[3])))))),
    ),
    asal,
  );
  return {
    aturWaktu: (tahun) => p.tahunKe && geser.atur(tahun - p.tahunKe(0)),
    ketuk: ({ x, y }) => {
      const kena = papan.peta.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: [lapisan] })[0];
      const c = kena && p.daftar.find((d) => d[0] === kena.properties.id);
      if (c) pilih(c);
    },
  };
}

async function gempa2018(ruang: Ruang): Promise<Kait> {
  const d = await ambilDataset("gempa", ruang.signal);
  const { rangkaian } = await ambilJson<IsiGempa>(d, "gempa.json", ruang.signal);
  ruang.signal.throwIfAborted();
  const mulai = harianWita(rangkaian[0]![1]);
  const langkah = (ms: number) => Math.round((harianWita(ms) - mulai) / HARI_MS);
  const jumlah = langkah(rangkaian.at(-1)![1]) + 1;
  const hari = (ke: number) => tanggalIsoWita(new Date(mulai + ke * HARI_MS));
  const ke = (iso: string) => langkah(Date.parse(`${iso}T00:00:00+08:00`));
  return pasangGempa(
    ruang,
    {
      id: "gempa",
      daftar: rangkaian,
      kotak: [116.0, -8.65, 116.8, -8.1],
      jumlah,
      awal: jumlah - 1,
      langkah,
      teks: (n) => tanggalPanjang(hari(n)),
      sumbu: [[ke("2018-08-05"), "5 Agu"], [ke("2018-10-01"), "1 Okt"], [jumlah - 1, tanggalPanjang(hari(jumlah - 1)).replace(" 2018", "")]],
      label: "Sampai tanggal",
      artiBatang: "Tinggi batang adalah jumlah gempa tiap hari, magnitudo 4 ke atas.",
      langkahMs: 220,
    },
    asalData(d, catatan("Jamnya sudah diubah ke WITA.")),
  );
}

async function sejarah(ruang: Ruang): Promise<Kait> {
  const d = await ambilDataset("gempa", ruang.signal);
  const { sejarah: daftar } = await ambilJson<IsiGempa>(d, "gempa.json", ruang.signal);
  ruang.signal.throwIfAborted();
  const tahun = (ms: number) => Number(tanggalIsoWita(new Date(ms)).slice(0, 4));
  const [awal, akhir] = [tahun(daftar[0]![1]), tahun(daftar.at(-1)![1])];
  return pasangGempa(
    ruang,
    {
      id: "sejarah",
      daftar,
      kotak: [115.6, -9.2, 117.0, -7.95],
      jumlah: akhir - awal + 1,
      awal: ruang.tahun ? ruang.tahun - awal : akhir - awal,
      langkah: (ms) => tahun(ms) - awal,
      teks: (n) => String(awal + n),
      sumbu: [[0, String(awal)], [2018 - awal, "2018"]],
      label: "Sampai tahun",
      artiBatang: "Tinggi batang adalah jumlah gempa tiap tahun, magnitudo 5 ke atas. Alat pencatat zaman dulu lebih sedikit, jadi banyak gempa lama tidak ada di sini.",
      langkahMs: 260,
      tahunKe: (n) => awal + n,
    },
    asalData(d),
  );
}

async function longsor({ papan, isi, signal, konteks }: Ruang): Promise<Kait> {
  const d = await ambilDataset("longsor", signal);
  const kabar = kabarPetak(() => ulangPetak(papan.peta, "longsor"));
  papan.tambahSumber("cerita-longsor", sumberPetak(d, kabar.gagal));
  papan.tambahLapisan({ id: "cerita-longsor", type: "fill", source: "cerita-longsor", "source-layer": "longsor", minzoom: 9, paint: { "fill-color": "#f58a3c", "fill-opacity": 0.8, "fill-antialias": false } }, "jalan");
  papan.tambahLapisan({ id: "cerita-longsor-tepi", type: "line", source: "cerita-longsor", "source-layer": "longsor", minzoom: 9, maxzoom: 12, paint: { "line-color": "#f58a3c", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.2, 12, 0] } }, "jalan");
  konteks.arahkan({ kotak: [116.2, -8.5, 116.6, -8.24] });
  konteks.kepala(`${ribuan(d.hektare)} ha`, "Longsor yang dipetakan setelah gempa Agustus 2018");
  konteks.simpan("longsor");
  isi.append(
    h("div", { class: "bagian" }, legendaDaftar([{ warna: "#f58a3c", nama: "Longsor yang dipetakan setelah gempa Agustus 2018" }]), catatan("Tampak setelah peta cukup dekat. Dari jauh bidangnya ditebalkan supaya terlihat."), kabar.el),
    seksi("Dua kali pemetaan", h("dl", {}, ...d.jumlah.map((n, i) => baris(["Pemetaan pertama", "Pemetaan kedua"][i] ?? "Pemetaan lain", `${ribuan(n)} bidang`)))),
    asalData(d),
  );
  return {};
}

export const bagian: Bagian[] = [
  { id: "gempa", nama: "Gempa 2018", pasang: gempa2018 },
  { id: "sejarah", nama: "Sejak 1900", pasang: sejarah },
  { id: "longsor", nama: "Longsor", pasang: longsor },
];
