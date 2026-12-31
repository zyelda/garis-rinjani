import { KECAMATAN } from "../bersama/bmkg";
import type { Gempa, Kecamatan, Langkah, Peringatan } from "../bersama/tipe";
import { bagian, baris, barisStatus, belumAda, catatan, dicek, duaBaris, koma, lencana, penafian, sebabKosong, tautan, tombolBaris, type Pilihan } from "./bagian";
import { JARAK_DEKAT_KM, gempaDekat, hariArsip, keadaan, keadaanKini, kunciGempa, kunciPanas, langkahPada, lautPada, lengkapiPrakiraan, panasPada, peringatanPada, terekam } from "./data";
import { CERITA, type IdCerita } from "./cerita";
import { ambilEl, h } from "./dom";
import { isiGerak, modulGerak } from "./gerak";
import { ikon, ikonCuaca, kodeHujan } from "./ikon";
import { keadaanAwan, keadaanCahaya, statusAwan } from "./keadaan-citra";
import type { NamaLapisan } from "./lapisan";
import { posisiMatahari } from "./matahari";
import { LAPISAN_MODE } from "./mode";
import {
  bacaanOmbak, barisLingkunganKecamatan, isiAwan, isiCahaya, isiLaut, isiLautRingkas, isiPanas, isiPanasRingkas, isiRinjani, isiRinjaniRingkas, isiUdara, isiUdaraRingkas,
  kalimatAngin, kepalaLaut, kepalaPanas, kepalaRinjani, kepalaUdara, titikLautUntuk,
} from "./panel-lingkungan";
import { setelan } from "./setelan";
import { TITIK_LAUT } from "../bersama/lingkungan";
import { jamWita, kapanWita, sehariWita, tanggalWita } from "./waktu";

export type { Pilihan } from "./bagian";

const HALAMAN_PERINGATAN = "https://www.bmkg.go.id/peringatan-dini/curah-hujan/nowcasting/52";
const HALAMAN_GEMPA = "https://www.bmkg.go.id/gempabumi/gempabumi-dirasakan";
const KEPARAHAN: Record<string, string> = { Minor: "ringan", Moderate: "sedang", Severe: "berat", Extreme: "sangat berat" };
const ARAH: Record<string, string> = { N: "utara", NE: "timur laut", E: "timur", SE: "tenggara", S: "selatan", SW: "barat daya", W: "barat", NW: "barat laut" };

export const cariKecamatan = (kode: string) => KECAMATAN.find((k) => k.kode === kode)!;
export const namaTingkat = (p: Peringatan) => KEPARAHAN[p.keparahan] ?? "tidak disebutkan";
const malamPada = (ms: number) => posisiMatahari(new Date(ms)).ketinggian < -0.833;

const terbuka = new Set<string>();

function kotakPeringatan(p: Peringatan): HTMLElement {
  return tombolBaris(
    `peringatan-${p.id}`,
    { jenis: "peringatan", id: p.id },
    ikon("peringatan", "ikon bahaya"),
    h("span", {}, h("strong", {}, p.kejadian), h("span", { class: "meta" }, `${p.kecamatan.length} kecamatan, sampai ${kapanWita(new Date(p.habis))}`)),
  );
}

function barisGempa(g: Gempa): HTMLElement {
  return tombolBaris(
    `gempa-${kunciGempa(g)}`,
    { jenis: "gempa", kunci: kunciGempa(g) },
    h("strong", { class: "angka" }, `M${koma(g.magnitudo)}`),
    h("span", {}, g.wilayah.replace(/^Pusat gempa berada /, "").replace(/^./, (c) => c.toUpperCase()), h("span", { class: "meta" }, `${kapanWita(new Date(g.waktu))}, ${g.jarakKm.toLocaleString("id-ID")} km dari Lombok`)),
  );
}

function barisLangkah(l: Langkah, acuan: Date): HTMLElement {
  const [t, suhu, kode, cuaca] = l;
  return h("li", { class: "langkah" }, h("span", { class: "angka" }, jamWita(new Date(t)).replace(" WITA", ""), sehariWita(new Date(t), acuan) ? null : h("span", { class: "meta" }, tanggalWita(new Date(t)))), ikon(ikonCuaca(kode, malamPada(t))), h("span", {}, cuaca || "Belum ada keterangan"), h("strong", { class: "angka" }, suhu === null ? "tidak ada" : `${suhu}°`));
}

function isiKecamatan(k: Kecamatan, waktu: Date): Node[] {
  const l = langkahPada(k.kode, waktu);
  const p = keadaan.prakiraan?.data[k.kode];
  if (!p) void lengkapiPrakiraan(k.kode);
  const kena = peringatanPada(waktu).filter((d) => d.kecamatan.includes(k.kode));
  const berikut = (p?.langkah ?? []).filter((d) => d[0] > (l?.[0] ?? waktu.getTime())).slice(0, 8);
  const dekat = gempaDekat()[0];
  return [
    bagian("Peringatan dini", kena.length ? h("div", {}, ...kena.map(kotakPeringatan)) : belumAda("peringatan", `Tidak tercantum pada daftar peringatan BMKG untuk ${kapanWita(waktu)}.${dicek("peringatan")}`)),
    bagian(
      "Rincian jam ini",
      l
        ? h("dl", {}, baris("Suhu", l[1] === null ? "Belum ada data" : `${l[1]}°`), baris("Cuaca", l[3] || "Belum ada data"), baris("Kelembapan", l[4] === null ? "Belum ada data" : `${koma(l[4])}%`), baris("Angin", l[5] === null ? "Belum ada data" : `${koma(l[5])} km/jam${l[6] && ARAH[l[6]] ? `, dari ${ARAH[l[6]]}` : ""}`), baris("Tutupan awan", l[7] === null ? "Belum ada data" : `${koma(l[7])}%`))
        : belumAda("prakiraan", "Belum ada data prakiraan untuk jam ini."),
    ),
    ...(berikut.length ? [bagian("Prakiraan berikutnya", h("ul", { class: "daftar" }, ...berikut.map((b) => barisLangkah(b, waktu))))] : []),
    ...(setelan.mode === "bencana" || setelan.lapisan.genangan ? [bagian(JUDUL_GENANGAN, ...isiGerak("potensi genangan", (m) => m.isiGenanganKecamatan(k.kode, waktu)))] : []),
    ...barisLingkunganKecamatan(k, waktu),
    bagian("Berita di kecamatan ini", ...isiGerak("berita", (m) => m.isiBeritaKecamatan(k.kode, waktu))),
    bagian("Gempa terakhir di sekitar Lombok", dekat ? barisGempa(dekat) : belumAda("gempa", `Belum ada data gempa dalam ${JARAK_DEKAT_KM} km pada daftar BMKG.${dicek("gempa")}`)),
    bagian(
      "Asal data",
      h("dl", {}, baris("Titik prakiraan", `${k.wakil?.nama ?? "Belum ada"}, mewakili kecamatan ini`), ...(p ? [baris("Dihitung BMKG", p.analisis ? kapanWita(new Date(p.analisis)) : "tidak disebutkan"), baris("Diambil", kapanWita(new Date(p.diambilPada)))] : []), barisStatus("prakiraan")),
      k.wakil && tautan(`https://www.bmkg.go.id/cuaca/prakiraan-cuaca/${k.wakil.desa}`, "Lihat prakiraan di BMKG"),
    ),
    penafian(),
  ];
}

// Isi berupa fungsi baru disusun saat lipatannya dibuka, supaya data yang tidak dibaca tidak ikut diunduh.
const lipatan = (kunci: string, judul: string, isi: Node[] | (() => Node[])) => {
  const el = h("details", { toggle: () => {
    if (!el.open) return void terbuka.delete(kunci);
    terbuka.add(kunci);
    if (typeof isi === "function" && el.childElementCount === 1) el.append(...isi());
  } }, h("summary", { "data-kunci": kunci }, judul));
  el.open = terbuka.has(kunci);
  if (typeof isi !== "function") el.append(...isi);
  else if (el.open) el.append(...isi());
  return el;
};

function isiGempaRingkas(): Node[] {
  const dekat = gempaDekat();
  const terbaru = keadaan.gempa?.data[0];
  return [
    dekat.length ? h("div", {}, ...dekat.slice(0, 5).map(barisGempa)) : belumAda("gempa", `Belum ada data gempa dalam ${JARAK_DEKAT_KM} km dari Lombok pada daftar BMKG.${dicek("gempa")}`),
    ...(terbaru && !hariArsip && !dekat.includes(terbaru) ? [h("div", {}, h("p", { class: "meta" }, "Gempa terbaru di Indonesia"), barisGempa(terbaru))] : []),
    tautan(HALAMAN_GEMPA, "Lihat daftar gempa di BMKG"),
  ];
}

const isiCuacaRingkas = (waktu: Date): Node[] =>
  [...new Set(KECAMATAN.map((k) => k.kabupaten))].map((nama) =>
    lipatan(
      `kab-${nama}`,
      nama,
      KECAMATAN.filter((k) => k.kabupaten === nama).map((k) => {
        const l = langkahPada(k.kode, waktu);
        return tombolBaris(`kec-${k.kode}`, { jenis: "kecamatan", kode: k.kode }, ikon(ikonCuaca(l?.[2] ?? null, malamPada(waktu.getTime())), l ? "ikon" : "ikon tak-ada"), duaBaris(k.nama, l?.[3] || "Belum ada data"), h("strong", { class: "angka" }, l?.[1] == null ? "" : `${l[1]}°`));
      }),
    ),
  );

const JUDUL_GENANGAN = "Potensi genangan (indikatif)";
const TOPIK: Partial<Record<NamaLapisan, [judul: string, isi: (waktu: Date) => Node[]]>> = {
  cuaca: ["Prakiraan per kecamatan", isiCuacaRingkas],
  awan: ["Awan dari satelit", isiAwan],
  laut: ["Ombak dan angin laut", isiLautRingkas],
  udara: ["Kualitas udara", isiUdaraRingkas],
  gempa: ["Gempa", isiGempaRingkas],
  panas: ["Titik panas", isiPanasRingkas],
  rinjani: ["Gunung Rinjani", isiRinjaniRingkas],
  genangan: [JUDUL_GENANGAN, (waktu) => isiGerak("potensi genangan", (m) => m.isiGenangan(waktu))],
  cahaya: ["Cahaya malam", isiCahaya],
  berita: ["Berita Lombok", (waktu) => isiGerak("berita", (m) => m.isiBeritaRingkas(waktu))],
  lalin: ["Lalu lintas", (waktu) => isiGerak("lalu lintas", (m) => m.isiLalin(waktu))],
  pesawat: ["Pesawat dan Bandara Lombok", (waktu) => isiGerak("pesawat", (m) => m.isiPesawatRingkas(waktu))],
  hujan: ["Hujan dari satelit", (waktu) => isiGerak("hujan satelit", (m) => m.isiHujanSatelit(waktu))],
  laporan: ["Laporan bencana dari warga", (waktu) => isiGerak("laporan warga", (m) => m.isiLaporan(waktu))],
  cctv: ["Kamera lalu lintas Mataram", () => isiGerak("kamera lalu lintas", (m) => m.isiCctv())],
};
const DITUNDA: NamaLapisan[] = ["hujan", "laporan", "cctv"];
const JUDUL_SATELIT = "Satelit yang melintas";
const isiSatelit = () => isiGerak("satelit melintas", (m) => m.isiOrbit());

function isiRingkasan(waktu: Date): Node[] {
  const kena = peringatanPada(waktu);
  // Potensi genangan tidak menyala sendiri, tetapi di mode Bencana hasil dan tombolnya langsung terlihat.
  const utama = [...LAPISAN_MODE[setelan.mode], ...(setelan.mode === "bencana" ? (["genangan"] as const) : [])].filter((nama) => TOPIK[nama]);
  const lain = (Object.keys(TOPIK) as NamaLapisan[]).filter((nama) => !utama.includes(nama));
  return [
    bagian("Peringatan dini", kena.length ? h("div", {}, ...kena.map(kotakPeringatan)) : belumAda("peringatan", `Tidak ada peringatan untuk Lombok pada daftar BMKG untuk ${kapanWita(waktu)}.${dicek("peringatan")}`)),
    ...utama.map((nama) => bagian(TOPIK[nama]![0], ...TOPIK[nama]![1](waktu))),
    ...(setelan.mode === "malam" ? [bagian(JUDUL_SATELIT, ...isiSatelit())] : []),
    bagian("Jelajah Lombok", h("div", {}, ...(Object.keys(CERITA) as IdCerita[]).map((id) => tombolBaris(`cerita-${id}`, { jenis: "cerita", id }, duaBaris(CERITA[id].nama, CERITA[id].tentang))))),
    bagian(
      "Data lain",
      ...lain.map((nama) => lipatan(`topik-${nama}`, TOPIK[nama]![0], DITUNDA.includes(nama) ? () => TOPIK[nama]![1](waktu) : TOPIK[nama]![1](waktu))),
      ...(setelan.mode === "malam" ? [] : [lipatan("topik-satelit", JUDUL_SATELIT, isiSatelit)]),
      lipatan("topik-radio", "Radio Lombok", () => isiGerak("radio", (m) => m.isiRadio())),
    ),
    bagian(
      "Cara membaca Garis Rinjani",
      h("p", {}, "Bentuknya garis langit Lombok dari barat ke timur, dipakai sebagai sumbu 24 jam. Matahari atau bulan berdiri setinggi letaknya di langit."),
      h("dl", {}, baris("Terisi", "sudah lewat dan terekam arsip"), baris("Titik renggang", "sudah lewat, tanpa arsip"), baris("Garis putus", "prakiraan"), baris("Panah ke bawah", "gempa di sekitar Lombok"), baris("Balok di bawah garis", "masa berlaku peringatan")),
    ),
    bagian(
      "Status data",
      h(
        "dl",
        {},
        ...(["prakiraan", "peringatan", "gempa", "laut", "udara", "panas", "berita", "penerbangan"] as const).map(barisStatus),
        ...(modulGerak() && !hariArsip ? [modulGerak()!.barisStatusLalin(), modulGerak()!.barisStatusPesawat()] : []),
        ...(setelan.lapisan.awan && !hariArsip ? [baris("Awan", lencana(statusAwan(), keadaanAwan.terbaru === null && !keadaanAwan.gagal))] : []),
        ...(keadaanCahaya.tanggal ? [baris("Cahaya malam", `data malam ${tanggalWita(new Date(`${keadaanCahaya.tanggal}T00:00:00+08:00`))}`)] : []),
        baris("Arsip", keadaanKini.arsip?.sejak ? `merekam sejak ${tanggalWita(new Date(keadaanKini.arsip.sejak))}, ${jamWita(new Date(keadaanKini.arsip.sejak))}` : "Belum ada data"),
      ),
      catatan("Arsip menyimpan 30 hari. Posisi pesawat hanya direkam saat ada pengunjung, dan lalu lintas tidak direkam karena TomTom melarangnya."),
      tautan(HALAMAN_PERINGATAN, "Lihat peringatan dini di BMKG"),
    ),
    penafian(),
  ];
}

function isiGempa(g: Gempa): Node[] {
  return [
    bagian("Rincian", h("dl", {}, baris("Waktu", kapanWita(new Date(g.waktu))), baris("Kedalaman", g.kedalamanKm === null ? "Belum ada data" : `${koma(g.kedalamanKm)} km`), baris("Jarak", `${g.jarakKm.toLocaleString("id-ID")} km dari tengah Lombok`), baris("Dirasakan", g.dirasakan ? `${g.dirasakan} (skala MMI)` : "Belum ada laporan pada data ini"), ...(g.potensi ? [baris("Keterangan BMKG", g.potensi)] : []))),
    bagian("Asal data", h("dl", {}, barisStatus("gempa"), baris("Sumber", `BMKG, ${keadaan.gempa?.sumber ?? ""}`)), tautan(HALAMAN_GEMPA, "Lihat daftar gempa di BMKG")),
    penafian(),
  ];
}

function isiPeringatan(p: Peringatan): Node[] {
  return [
    bagian("Bunyi peringatan BMKG", h("p", {}, p.uraian)),
    bagian("Wilayah di Lombok", h("div", {}, ...p.kecamatan.map((kode) => tombolBaris(`kec-${kode}`, { jenis: "kecamatan", kode }, h("span", {}, cariKecamatan(kode).nama, h("span", { class: "meta" }, cariKecamatan(kode).kabupaten)))))),
    bagian("Masa berlaku", h("dl", {}, baris("Mulai", kapanWita(new Date(p.berlaku))), baris("Sampai", kapanWita(new Date(p.habis))), baris("Keparahan", namaTingkat(p)), barisStatus("peringatan")), tautan(HALAMAN_PERINGATAN, "Lihat peringatan resmi di BMKG")),
    penafian(),
  ];
}

interface Kepala {
  tempat: string;
  judul: string;
  bacaan: string;
  keterangan: string;
}

function tanpaPrakiraan(waktu: Date): string {
  return sebabKosong("prakiraan", `Tidak ada prakiraan untuk ${kapanWita(waktu)}`);
}

function kepalaPeringatan(tempat: string, waktu: Date, kena: Peringatan[]): Kepala {
  if (!keadaan.peringatan || (!kena.length && !terekam())) return { tempat, judul: `Peringatan dini untuk ${kapanWita(waktu)}`, bacaan: "Belum ada data", keterangan: sebabKosong("peringatan", "") };
  return { tempat, judul: `Peringatan dini untuk ${kapanWita(waktu)}`, bacaan: `${kena.length} peringatan`, keterangan: kena[0]?.kejadian ?? "Tidak tercantum pada daftar BMKG" };
}

function kepalaOmbakPulau(tempat: string, waktu: Date): Kepala {
  const data = TITIK_LAUT.map((t) => ({ nama: t.nama, ombak: lautPada(t.id, waktu)?.ombak ?? null })).filter((d): d is { nama: string; ombak: number } => d.ombak !== null);
  if (!data.length) return { tempat, judul: "Model ombak", bacaan: "Belum ada data", keterangan: sebabKosong("laut", "Belum ada data untuk jam ini") };
  const tertinggi = data.reduce((a, b) => (b.ombak > a.ombak ? b : a));
  const terendah = Math.min(...data.map((d) => d.ombak));
  return { tempat, judul: `Model ombak ${kapanWita(waktu)}`, bacaan: terendah === tertinggi.ombak ? `${koma(terendah)} m` : `${koma(terendah)} sampai ${koma(tertinggi.ombak)} m`, keterangan: `Tertinggi di ${tertinggi.nama.replace(/^./, (c) => c.toLowerCase())}` };
}

const persenAwan = (l: Langkah | null) => (l?.[7] == null ? null : Math.round(l[7]));

function kepalaRingkasan(waktu: Date): Kepala {
  const langkah = KECAMATAN.map((k) => ({ nama: k.nama, l: langkahPada(k.kode, waktu) })).filter((d): d is { nama: string; l: Langkah } => d.l !== null);
  const tempat = "Pulau Lombok";
  if (setelan.mode === "bencana") return kepalaPeringatan(tempat, waktu, peringatanPada(waktu));
  if (setelan.mode === "wisata") return kepalaOmbakPulau(tempat, waktu);
  const rentang = (nilai: number[], satuan: string) => {
    const [min, maks] = [Math.min(...nilai), Math.max(...nilai)];
    return min === maks ? `${min}${satuan}` : `${min}${satuan} sampai ${maks}${satuan}`;
  };
  if (setelan.mode === "malam") {
    const awan = langkah.flatMap((d) => (persenAwan(d.l) === null ? [] : [{ nama: d.nama, n: persenAwan(d.l)! }]));
    if (!awan.length) return { tempat, judul: "Prakiraan tutupan awan", bacaan: "Belum ada data", keterangan: tanpaPrakiraan(waktu) };
    return { tempat, judul: `Prakiraan tutupan awan ${kapanWita(waktu)}`, bacaan: rentang(awan.map((d) => d.n), "%"), keterangan: `Paling sedikit awan di ${awan.reduce((a, b) => (b.n < a.n ? b : a)).nama}` };
  }
  const suhu = langkah.map((d) => d.l[1]).filter((s) => s !== null);
  if (!suhu.length) return { tempat, judul: "Prakiraan cuaca", bacaan: "Belum ada data", keterangan: tanpaPrakiraan(waktu) };
  const hujan = langkah.filter((d) => kodeHujan(d.l[2])).length;
  return { tempat, judul: `Prakiraan sekitar ${kapanWita(waktu)}`, bacaan: rentang(suhu, "°"), keterangan: hujan ? `Hujan di ${hujan} dari ${langkah.length} kecamatan` : `Tanpa hujan di ${langkah.length} kecamatan yang ada datanya` };
}

function kepalaKecamatan(k: Kecamatan, waktu: Date): Kepala {
  const tempat = `${k.nama}, ${k.kabupaten}`;
  if (setelan.mode === "bencana") return kepalaPeringatan(tempat, waktu, peringatanPada(waktu).filter((p) => p.kecamatan.includes(k.kode)));
  const laut = setelan.mode === "wisata" ? titikLautUntuk(k.kode) : null;
  if (laut) {
    const o = lautPada(laut.id, waktu);
    return { tempat, judul: `Model ombak, ${laut.nama}`, bacaan: bacaanOmbak(o), keterangan: o ? kalimatAngin(o) : "Belum ada data untuk jam ini" };
  }
  const l = langkahPada(k.kode, waktu);
  const judul = l ? `Prakiraan ${kapanWita(new Date(l[0]))}` : "Prakiraan cuaca";
  if (setelan.mode === "malam") return { tempat, judul, bacaan: persenAwan(l) === null ? "Belum ada data" : `Awan ${persenAwan(l)}%`, keterangan: l?.[3] || tanpaPrakiraan(waktu) };
  return { tempat, judul, bacaan: l?.[1] == null ? "Belum ada data" : `${l[1]}°`, keterangan: l?.[3] || tanpaPrakiraan(waktu) };
}

const NAMA_GERAK: Partial<Record<Pilihan["jenis"], string>> = { berita: "berita", bandara: "papan bandara", pesawat: "pesawat", video: "video", laporan: "laporan warga", cctv: "kamera lalu lintas", satelit: "satelit melintas" };

function susunGerak(pilihan: Pilihan, waktu: Date): { kepala: Kepala; isi: () => Node[] } | null {
  if (!Object.hasOwn(NAMA_GERAK, pilihan.jenis)) return null;
  const m = modulGerak();
  const nama = NAMA_GERAK[pilihan.jenis]!;
  if (!m) return { kepala: { tempat: "Pulau Lombok", judul: nama.replace(/^./, (c) => c.toUpperCase()), bacaan: "Belum ada data", keterangan: "Bagian ini belum selesai dimuat" }, isi: () => isiGerak(nama, () => []) };
  if (pilihan.jenis === "berita") return { kepala: m.kepalaBerita(pilihan.id, waktu), isi: () => m.isiBeritaLokasi(pilihan.id, waktu) };
  if (pilihan.jenis === "pesawat") return { kepala: m.kepalaPesawat(pilihan.hex, waktu), isi: () => m.isiPesawat(pilihan.hex, waktu) };
  if (pilihan.jenis === "video") return { kepala: m.kepalaVideo(), isi: m.isiVideo };
  if (pilihan.jenis === "laporan") return { kepala: m.kepalaLaporan(pilihan.id), isi: () => m.isiLaporanSatu(pilihan.id) };
  if (pilihan.jenis === "cctv") return { kepala: m.kepalaCctv(pilihan.id), isi: () => m.isiCctvSatu(pilihan.id) };
  if (pilihan.jenis === "satelit") return { kepala: m.kepalaOrbit(pilihan.id), isi: () => m.isiOrbitSatu(pilihan.id) };
  return { kepala: m.kepalaBandara(waktu), isi: () => m.isiBandara(waktu) };
}

function susun(pilihan: Pilihan, waktu: Date): { kepala: Kepala; isi: () => Node[] } {
  const gerak = susunGerak(pilihan, waktu);
  if (gerak) return gerak;
  if (pilihan.jenis === "kecamatan") {
    const k = cariKecamatan(pilihan.kode);
    return { kepala: kepalaKecamatan(k, waktu), isi: () => isiKecamatan(k, waktu) };
  }
  if (pilihan.jenis === "laut") return { kepala: kepalaLaut(pilihan.id, waktu), isi: () => isiLaut(pilihan.id, waktu) };
  if (pilihan.jenis === "udara") return { kepala: kepalaUdara(pilihan.id, waktu), isi: () => isiUdara(pilihan.id, waktu) };
  if (pilihan.jenis === "rinjani") return { kepala: kepalaRinjani(), isi: isiRinjani };
  if (pilihan.jenis === "panas") {
    const p = keadaan.panas?.data.find((d) => kunciPanas(d) === pilihan.kunci);
    if (p) return { kepala: kepalaPanas(p), isi: () => isiPanas(p) };
  }
  if (pilihan.jenis === "gempa") {
    const g = keadaan.gempa?.data.find((d) => kunciGempa(d) === pilihan.kunci);
    if (g) return { kepala: { tempat: "Pulau Lombok", judul: "Gempa", bacaan: `M${koma(g.magnitudo)}`, keterangan: g.wilayah }, isi: () => isiGempa(g) };
  }
  if (pilihan.jenis === "peringatan") {
    const p = keadaan.peringatan?.data.find((d) => d.id === pilihan.id);
    if (p) return { kepala: { tempat: "Pulau Lombok", judul: "Peringatan dini", bacaan: p.kejadian, keterangan: `${jamWita(new Date(p.berlaku))} sampai ${kapanWita(new Date(p.habis))}` }, isi: () => isiPeringatan(p) };
  }
  return { kepala: kepalaRingkasan(waktu), isi: () => isiRingkasan(waktu) };
}

let tandaTerakhir = "";
let gulirRingkasan = 0;
let gambarTerakhir: Pilihan["jenis"] | null = null;

// Selama diputar, jam citranya diganti langsung di tempat tanpa menyusun ulang isi lembar.
const tandaAwan = () => (keadaanAwan.putar ? "putar" : [keadaanAwan.tampil, keadaanAwan.terbaru, keadaanAwan.sibuk, keadaanAwan.gagal, statusAwan()]);

// Isi yang diganti di tengah ketukan menghilangkan ketukannya, jadi penggantiannya menunggu jari diangkat.
const JEDA_KETUK_MS = 80;
let ditekan = false;
let jeda = 0;
let tertunda: (() => void) | null = null;
ambilEl("isi-lembar").addEventListener("pointerdown", () => {
  clearTimeout(jeda);
  ditekan = true;
});
const lepas = () => {
  if (!ditekan) return;
  jeda = window.setTimeout(() => {
    ditekan = false;
    tertunda?.();
  }, JEDA_KETUK_MS);
};
addEventListener("pointerup", lepas);
addEventListener("pointercancel", lepas);

export function gambarPanel(pilihan: Pilihan, waktu: Date, versiData: string): void {
  tertunda = null;
  const gulung = ambilEl("gulung-lembar");
  if (gambarTerakhir === "ringkasan") gulirRingkasan = gulung.scrollTop;
  gambarTerakhir = pilihan.jenis;
  // Isi ketiganya disusun modulnya sendiri. Letak gulirnya hanya dikembalikan saat baru dibuka.
  if (pilihan.jenis === "cari" || pilihan.jenis === "atur" || pilihan.jenis === "cerita") {
    const ini = pilihan.jenis === "cerita" ? `cerita-${pilihan.id}` : pilihan.jenis;
    if (tandaTerakhir !== ini) gulung.scrollTop = 0;
    tandaTerakhir = ini;
    return;
  }
  const { kepala, isi } = susun(pilihan, waktu);
  ambilEl("tempat").textContent = kepala.tempat;
  // Isi hanya disusun ulang bila ada yang berubah, supaya menggeser waktu tetap ringan.
  // Lembar video tidak disusun ulang saat data lain tiba, karena videonya akan mulai dari awal.
  const tanda = JSON.stringify(pilihan.jenis === "video" ? [pilihan, kepala] : [pilihan, kepala, versiData, setelan.mode, setelan.tampilan, setelan.lapisan, tandaAwan(), terekam(), keadaanCahaya, peringatanPada(waktu).map((p) => p.id), panasPada(waktu).length, Math.round(waktu.getTime() / (pilihan.jenis === "bandara" ? 300_000 : 3_600_000))]);
  if (tanda === tandaTerakhir) return;
  const pilihanSama = tandaTerakhir.startsWith(`[${JSON.stringify(pilihan)}`);
  if (ditekan && pilihanSama) {
    tertunda = () => gambarPanel(pilihan, waktu, versiData);
    return;
  }
  tandaTerakhir = tanda;
  ambilEl("judul-lembar").textContent = kepala.judul;
  ambilEl("bacaan-lembar").textContent = kepala.bacaan;
  ambilEl("ket-lembar").textContent = kepala.keterangan;
  const wadah = ambilEl("isi-lembar");
  const fokus = wadah.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.kunci : undefined;
  const gulir = pilihanSama ? gulung.scrollTop : pilihan.jenis === "ringkasan" ? gulirRingkasan : 0;
  wadah.replaceChildren(...isi());
  gulung.scrollTop = gulir;
  if (fokus) wadah.querySelector<HTMLElement>(`[data-kunci="${CSS.escape(fokus)}"]`)?.focus({ preventScroll: true });
}
