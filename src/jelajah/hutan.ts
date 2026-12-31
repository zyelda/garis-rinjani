import type { ExpressionSpecification, FilterSpecification, ImageSource, GeoJSONSource } from "maplibre-gl";
import { baris, catatan } from "../bagian";
import { h } from "../dom";
import { sudutKotak } from "../gibs";
import type { Tingkat } from "../kualitas";
import { GELAP, HURUF, TERANG, titik } from "../lapisan";
import { asalData, kabarPetak, legendaDaftar, penggeserTahun, pilihDari, ribuan, tanggalPanjang } from "./komponen";
import { alamatBerkas, ambilDataset, type WilayahCitra } from "./manifest";
import { sumberPetak, ulangPetak } from "./petak";
import type { Bagian, Kait, Ruang } from "./tipe";

const TAHUN_AWAL = 2001;
// Mulai 2011 pengolahannya berbeda, jadi angkanya tidak bisa dibandingkan langsung.
const KE_CARA_BARU = 2011 - TAHUN_AWAL;
const TAHUN = ["get", "y"];

async function pohon({ papan, isi, signal, tahun, konteks }: Ruang): Promise<Kait> {
  const d = await ambilDataset("hutan", signal);
  const kabar = kabarPetak(() => ulangPetak(papan.peta, "hutan"));
  papan.tambahSumber("cerita-hutan", sumberPetak(d, kabar.gagal));
  const [baru, lama] = [TERANG, "#b3a98f"];
  papan.tambahLapisan({ id: "cerita-hutan", type: "fill", source: "cerita-hutan", "source-layer": "hutan", filter: ["<=", TAHUN, 0] as unknown as FilterSpecification, paint: { "fill-antialias": false, "fill-color": lama, "fill-opacity": 0.9 } }, "jalan");
  // Dari jauh satu bidang lebih kecil dari satu titik layar, jadi tepinya ditebalkan sampai peta didekatkan.
  papan.tambahLapisan({ id: "cerita-hutan-tepi", type: "line", source: "cerita-hutan", "source-layer": "hutan", maxzoom: 12, paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 7, 1.5, 10, 0.9, 12, 0] } }, "jalan");
  konteks.arahkan({ kotak: [116.0, -8.62, 116.72, -8.2] });

  const kabupaten = Object.keys(d.hektareKabupaten);
  const nilai = kabupaten.map(() => h("span", {}));
  const judulTabel = h("h3", {});
  const total = h("p", { class: "meta catatan" });
  const ganti = (ke: number) => {
    const t = TAHUN_AWAL + ke;
    const warna = ["case", ["==", TAHUN, ke + 1], baru, lama] as unknown as ExpressionSpecification;
    for (const id of ["cerita-hutan", "cerita-hutan-tepi"]) papan.peta.setFilter(id, ["<=", TAHUN, ke + 1] as unknown as FilterSpecification);
    papan.peta.setPaintProperty("cerita-hutan", "fill-color", warna);
    papan.peta.setPaintProperty("cerita-hutan-tepi", "line-color", warna);
    konteks.kepala(`${ribuan(d.hektare[ke]!)} ha`, `Tutupan pohon hilang tahun ${t}`);
    konteks.simpan("pohon", t);
    judulTabel.textContent = `Per kabupaten, ${t}`;
    kabupaten.forEach((k, i) => (nilai[i]!.textContent = `${ribuan(d.hektareKabupaten[k]![ke]!)} ha`));
    total.textContent = `Dijumlah sejak 2001: ${ribuan(d.hektare.slice(0, ke + 1).reduce((a, b) => a + b, 0))} ha, dari ${ribuan(d.tutupan2000)} ha tutupan pohon tahun 2000.`;
  };
  const geser = penggeserTahun({
    papan,
    label: "Tahun",
    jumlah: d.hektare.length,
    awal: tahun ? tahun - TAHUN_AWAL : d.hektare.length - 1,
    teks: (ke) => String(TAHUN_AWAL + ke),
    batang: d.hektare,
    artiBatang: "Tinggi batang adalah luas yang hilang tiap tahun.",
    sumbu: [[0, "2001"], [KE_CARA_BARU, "2011"], [d.hektare.length - 1, String(TAHUN_AWAL + d.hektare.length - 1)]],
    tanda: { ke: KE_CARA_BARU, teks: "Garis tegak menandai 2011, saat cara olah datanya berganti. Angka sebelum dan sesudahnya jangan dibandingkan langsung." },
    langkahMs: 700,
    ganti,
  });
  isi.append(
    geser.el,
    h("div", { class: "bagian" }, legendaDaftar([{ warna: baru, nama: "Hilang di tahun terpilih" }, { warna: lama, nama: "Hilang di tahun sebelumnya" }]), catatan("Dari jauh bidangnya ditebalkan supaya terlihat. Dekatkan peta untuk ukuran sebenarnya."), kabar.el),
    h("section", { class: "bagian" }, judulTabel, h("dl", {}, ...kabupaten.map((k, i) => baris(k, nilai[i]!))), total),
    asalData(d),
  );
  return { aturWaktu: (t) => geser.atur(t - TAHUN_AWAL) };
}

const SISI: Record<Tingkat, number> = { tinggi: 1500, sedang: 1500, ringan: 1000 };
const TEBAL_BATAS = 4;

async function pembanding({ papan, isi, signal, tingkat, konteks }: Ruang): Promise<Kait> {
  const d = await ambilDataset("citra", signal);
  const kanvas = document.createElement("canvas");
  const c = kanvas.getContext("2d")!;
  let wilayah = d.wilayah.find((w) => w.id === "rinjani") ?? d.wilayah[0]!;
  let gambar: [ImageBitmap | null, ImageBitmap | null] = [null, null];
  let geser = 50;
  let sisi = SISI[tingkat];
  let bingkai = 0;
  let urutan = 0;
  papan.saatLepas(() => {
    cancelAnimationFrame(bingkai);
    for (const g of gambar) g?.close();
    gambar = [null, null];
    kanvas.width = kanvas.height = 0;
  });

  const kabar = h("p", { class: "meta catatan", role: "status" });
  const pilih = [0, 1].map((sebelah) => h("select", { id: `citra-${sebelah}`, change: () => void muat() })) as [HTMLSelectElement, HTMLSelectElement];
  const batas = h("input", { id: "batas-citra", type: "range", min: 0, max: 100, step: 1, value: 50, class: "geser-citra", input: () => {
    geser = Number(batas.value);
    tulisBatas();
    jadwalkan();
  } });
  const tulisBatas = () => batas.setAttribute("aria-valuetext", `${geser}% citra ${tanggalPanjang(pilih[0].value)}, sisanya ${tanggalPanjang(pilih[1].value)}`);

  function lukis(): void {
    const [a, b] = gambar;
    if (!a || !b) return;
    if (kanvas.width !== sisi) kanvas.width = kanvas.height = sisi;
    const x = Math.round((geser / 100) * sisi);
    c.drawImage(b, 0, 0, sisi, sisi);
    if (x > 0) c.drawImage(a, 0, 0, (x / sisi) * a.width, a.height, 0, 0, x, sisi);
    c.fillStyle = GELAP;
    c.fillRect(x - TEBAL_BATAS, 0, TEBAL_BATAS * 2, sisi);
    c.fillStyle = TERANG;
    c.fillRect(x - TEBAL_BATAS / 2, 0, TEBAL_BATAS, sisi);
    const [barat, , timur, utara] = wilayah.kotak;
    const bujur = barat + (timur - barat) * (geser / 100);
    // Tanggal menempel pada garis batas, jadi selalu jelas citra mana di sebelah mana.
    const tanggal = [
      geser > 0 && titik({ teks: tanggalPanjang(pilih[0].value), sisi: "kiri" }, [bujur, utara]),
      geser < 100 && titik({ teks: tanggalPanjang(pilih[1].value), sisi: "kanan" }, [bujur, utara]),
    ].filter((f) => f !== false);
    if (!papan.peta.getSource("cerita-citra")) {
      papan.tambahSumber("cerita-citra", { type: "image", coordinates: sudutKotak(wilayah.kotak) } as never);
      papan.tambahSumber("cerita-citra-tanggal", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      papan.tambahLapisan({ id: "cerita-citra", type: "raster", source: "cerita-citra", paint: { "raster-fade-duration": 0 } }, "jalan");
      papan.tambahLapisan({
        id: "cerita-citra-tanggal",
        type: "symbol",
        source: "cerita-citra-tanggal",
        layout: {
          "text-field": ["get", "teks"],
          "text-font": HURUF,
          "text-size": 14,
          "text-anchor": ["match", ["get", "sisi"], "kiri", "top-right", "top-left"],
          "text-offset": ["match", ["get", "sisi"], "kiri", ["literal", [-0.7, 0.6]], ["literal", [0.7, 0.6]]],
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: { "text-color": TERANG, "text-halo-color": GELAP, "text-halo-width": 2 },
      });
    }
    papan.peta.getSource<ImageSource>("cerita-citra")!.updateImage({ image: kanvas, coordinates: sudutKotak(wilayah.kotak) });
    papan.peta.getSource<GeoJSONSource>("cerita-citra-tanggal")!.setData({ type: "FeatureCollection", features: tanggal });
  }
  const jadwalkan = () => {
    cancelAnimationFrame(bingkai);
    bingkai = requestAnimationFrame(lukis);
  };

  const ambil = async (w: WilayahCitra, tanggal: string) => {
    const r = await fetch(alamatBerkas(d, `${w.id}-${tanggal}.webp`), { signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return createImageBitmap(await r.blob());
  };
  async function muat(): Promise<void> {
    const ini = ++urutan;
    const [w, a, b] = [wilayah, pilih[0].value, pilih[1].value];
    kabar.textContent = "Mengambil dua citra";
    const hasil = await Promise.allSettled([ambil(w, a), ambil(w, b)]);
    const siap = hasil.map((x) => (x.status === "fulfilled" ? x.value : null));
    if (signal.aborted || ini !== urutan || !siap[0] || !siap[1]) {
      for (const g of siap) g?.close();
      if (!signal.aborted && ini === urutan) kabar.replaceChildren("Citra gagal diambil, jadi peta masih menampilkan pilihan sebelumnya. ", h("button", { type: "button", class: "tombol", click: () => void muat() }, "Coba lagi"));
      return;
    }
    for (const g of gambar) g?.close();
    gambar = [siap[0], siap[1]];
    const awan = (t: string) => Math.round((w.tanggal.find((x) => x.tanggal === t)?.awan ?? 0) * 100);
    const berawan = [a, b].filter((t) => awan(t) >= 5).map((t) => `${tanggalPanjang(t)} tertutup awan ${awan(t)}%`);
    kabar.textContent = a === b ? "Kedua tanggalnya sama, jadi tidak ada bedanya. Pilih tanggal lain." : berawan.length ? `Citra ${berawan.join(" dan ")}.` : "";
    konteks.kepala(w.nama, `${tanggalPanjang(a)} dan ${tanggalPanjang(b)}`);
    tulisBatas();
    lukis();
  }
  function pakaiWilayah(id: string): void {
    wilayah = d.wilayah.find((w) => w.id === id)!;
    for (const [i, p] of pilih.entries()) {
      p.replaceChildren(...wilayah.tanggal.map((t) => h("option", { value: t.tanggal }, tanggalPanjang(t.tanggal))));
      p.value = wilayah.tanggal[i ? wilayah.tanggal.length - 1 : 0]!.tanggal;
    }
    konteks.arahkan({ kotak: wilayah.kotak });
    void muat();
  }

  isi.append(
    pilihDari("Wilayah", d.wilayah, wilayah.id, pakaiWilayah),
    h(
      "section",
      { class: "bagian" },
      h("label", { for: "batas-citra", class: "meta" }, "Geser garis batas"),
      batas,
      h("div", { class: "dua-tanggal" }, h("label", { for: "citra-0" }, "Kiri"), h("label", { for: "citra-1" }, "Kanan"), ...pilih),
      kabar,
    ),
    asalData(d),
  );
  pakaiWilayah(wilayah.id);
  return {
    aturKualitas: (t) => {
      sisi = SISI[t];
      jadwalkan();
    },
  };
}

export const bagian: Bagian[] = [
  { id: "pohon", nama: "Pohon hilang", pasang: pohon },
  { id: "citra", nama: "Sebelum dan sesudah", siang: true, pasang: pembanding },
];
