import { KECAMATAN } from "../bersama/bmkg";
import type { Gempa, Kecamatan, Langkah, Peringatan } from "../bersama/tipe";
import { JARAK_DEKAT_KM, gempaDekat, keadaan, kunciGempa, langkahPada, lengkapiPrakiraan, peringatanPada, statusData, type Jenis } from "./data";
import { ambilEl, h } from "./dom";
import { ikon, ikonCuaca, kodeHujan } from "./ikon";
import { posisiMatahari } from "./matahari";
import { jamWita, kapanWita, sehariWita, tanggalWita } from "./waktu";

export type Pilihan =
  | { jenis: "ringkasan" | "cari" | "atur" }
  | { jenis: "kecamatan"; kode: string }
  | { jenis: "gempa"; kunci: string }
  | { jenis: "peringatan"; id: string };

const HALAMAN_PERINGATAN = "https://www.bmkg.go.id/peringatan-dini/curah-hujan/nowcasting/52";
const HALAMAN_GEMPA = "https://www.bmkg.go.id/gempabumi/gempabumi-dirasakan";
const KEPARAHAN: Record<string, string> = { Minor: "ringan", Moderate: "sedang", Severe: "berat", Extreme: "sangat berat" };
const ARAH: Record<string, string> = { N: "utara", NE: "timur laut", E: "timur", SE: "tenggara", S: "selatan", SW: "barat daya", W: "barat", NW: "barat laut" };
const NAMA_JENIS: Record<Jenis, string> = { prakiraan: "Prakiraan cuaca", peringatan: "Peringatan dini", gempa: "Gempa" };

export const cariKecamatan = (kode: string) => KECAMATAN.find((k) => k.kode === kode)!;
export const namaTingkat = (p: Peringatan) => KEPARAHAN[p.keparahan] ?? "tidak disebutkan";
const koma = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const malamPada = (ms: number) => posisiMatahari(new Date(ms)).ketinggian < -0.833;

const terbuka = new Set<string>();
let kirimPilihan: (p: Pilihan) => void = () => {};
export const saatMemilih = (aksi: (p: Pilihan) => void) => (kirimPilihan = aksi);

const bagian = (judul: string, ...isi: (Node | string | null | false)[]) => h("section", { class: "bagian" }, h("h3", {}, judul), ...isi);
const baris = (nama: string, nilai: Node | string) => h("div", { class: "baris" }, h("dt", {}, nama), h("dd", {}, nilai));
const tautan = (alamat: string, teks: string) => h("a", { href: alamat, target: "_blank", rel: "noopener", class: "tautan" }, teks);

function tombolBaris(kunci: string, pilihan: Pilihan, ...isi: (Node | string)[]): HTMLButtonElement {
  return h("button", { type: "button", class: "tombol-baris", "data-kunci": kunci, click: () => kirimPilihan(pilihan) }, ...isi);
}

export function lencanaStatus(jenis: Jenis): HTMLElement {
  const sedang = keadaan.sedang.has(jenis) && !keadaan[jenis];
  const status = statusData(jenis);
  if (sedang) return h("span", { class: "status" }, "sedang diambil");
  return h("span", { class: "status", "data-status": status }, ikon(status, "ikon kecil"), status);
}

function barisStatus(jenis: Jenis): HTMLElement {
  const hasil = keadaan[jenis];
  const kapan = hasil?.diambilPada ? `, diambil ${kapanWita(new Date(hasil.diambilPada))}` : "";
  return baris(NAMA_JENIS[jenis], h("span", {}, lencanaStatus(jenis), kapan));
}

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

function belumAda(jenis: Jenis, teksKosong: string): HTMLElement {
  if (keadaan.sedang.has(jenis) && !keadaan[jenis]) return h("p", { class: "kosong" }, `Mengambil data ${NAMA_JENIS[jenis].toLowerCase()} dari BMKG`);
  if (!keadaan[jenis]) return h("p", { class: "kosong" }, `Data ${NAMA_JENIS[jenis].toLowerCase()} gagal diambil. Dicoba lagi otomatis, atau buka situs BMKG lewat tautan di bawah.`);
  return h("p", { class: "kosong" }, teksKosong);
}

const dicek = (jenis: Jenis) => (keadaan[jenis]?.diambilPada ? ` Dicek ${kapanWita(new Date(keadaan[jenis]!.diambilPada!))}.` : "");

function barisLangkah(l: Langkah, acuan: Date): HTMLElement {
  const [t, suhu, kode, cuaca] = l;
  return h("li", { class: "langkah" }, h("span", { class: "angka" }, jamWita(new Date(t)).replace(" WITA", ""), sehariWita(new Date(t), acuan) ? null : h("span", { class: "meta" }, tanggalWita(new Date(t)))), ikon(ikonCuaca(kode, malamPada(t))), h("span", {}, cuaca || "Belum ada keterangan"), h("strong", { class: "angka" }, suhu === null ? "tidak ada" : `${suhu}°`));
}

const penafian = () =>
  h("p", { class: "meta penafian" }, "Garis Rinjani bukan layanan peringatan resmi. Untuk keputusan keselamatan, ikuti BMKG dan BPBD setempat. ", h("a", { href: "/sumber" }, "Sumber data dan lisensi"));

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
        ? h("dl", {}, baris("Kelembapan", l[4] === null ? "Belum ada data" : `${koma(l[4])}%`), baris("Angin", l[5] === null ? "Belum ada data" : `${koma(l[5])} km/jam${l[6] && ARAH[l[6]] ? `, dari ${ARAH[l[6]]}` : ""}`), baris("Tutupan awan", l[7] === null ? "Belum ada data" : `${koma(l[7])}%`))
        : belumAda("prakiraan", "Belum ada data prakiraan untuk jam ini."),
    ),
    ...(berikut.length ? [bagian("Prakiraan berikutnya", h("ul", { class: "daftar" }, ...berikut.map((b) => barisLangkah(b, waktu))))] : []),
    bagian("Gempa terakhir di sekitar Lombok", dekat ? barisGempa(dekat) : belumAda("gempa", `Belum ada data gempa dalam ${JARAK_DEKAT_KM} km pada daftar BMKG.${dicek("gempa")}`)),
    bagian(
      "Asal data",
      h("dl", {}, baris("Titik prakiraan", `${k.wakil?.nama ?? "Belum ada"}, mewakili kecamatan ini`), ...(p ? [baris("Dihitung BMKG", p.analisis ? kapanWita(new Date(p.analisis)) : "tidak disebutkan"), baris("Diambil", kapanWita(new Date(p.diambilPada)))] : []), barisStatus("prakiraan")),
      k.wakil && tautan(`https://www.bmkg.go.id/cuaca/prakiraan-cuaca/${k.wakil.desa}`, "Lihat prakiraan di BMKG"),
    ),
    penafian(),
  ];
}

function isiRingkasan(waktu: Date): Node[] {
  const kena = peringatanPada(waktu);
  const dekat = gempaDekat();
  const terbaru = keadaan.gempa?.data[0];
  const kabupaten = [...new Set(KECAMATAN.map((k) => k.kabupaten))];
  return [
    bagian("Peringatan dini", kena.length ? h("div", {}, ...kena.map(kotakPeringatan)) : belumAda("peringatan", `Tidak ada peringatan untuk Lombok pada daftar BMKG untuk ${kapanWita(waktu)}.${dicek("peringatan")}`)),
    bagian(
      "Gempa",
      dekat.length ? h("div", {}, ...dekat.slice(0, 5).map(barisGempa)) : belumAda("gempa", `Belum ada data gempa dalam ${JARAK_DEKAT_KM} km dari Lombok pada daftar BMKG.${dicek("gempa")}`),
      terbaru && !dekat.includes(terbaru) ? h("div", {}, h("p", { class: "meta" }, "Gempa terbaru di Indonesia"), barisGempa(terbaru)) : null,
    ),
    bagian(
      "Prakiraan per kecamatan",
      ...kabupaten.map((nama) => {
        const isi = h(
          "details",
          { toggle: (e) => ((e.target as HTMLDetailsElement).open ? terbuka.add(nama) : terbuka.delete(nama)) },
          h("summary", { "data-kunci": `kab-${nama}` }, nama),
          ...KECAMATAN.filter((k) => k.kabupaten === nama).map((k) => {
            const l = langkahPada(k.kode, waktu);
            return tombolBaris(`kec-${k.kode}`, { jenis: "kecamatan", kode: k.kode }, ikon(ikonCuaca(l?.[2] ?? null, malamPada(waktu.getTime())), l ? "ikon" : "ikon tak-ada"), h("span", {}, k.nama, h("span", { class: "meta" }, l?.[3] || "Belum ada data")), h("strong", { class: "angka" }, l?.[1] == null ? "" : `${l[1]}°`));
          }),
        );
        isi.open = terbuka.has(nama);
        return isi;
      }),
    ),
    bagian(
      "Cara membaca Garis Rinjani",
      h("p", {}, "Bentuknya garis langit Lombok dari barat ke timur, dipakai sebagai sumbu 24 jam. Matahari atau bulan berdiri setinggi letaknya di langit."),
      h("dl", {}, baris("Terisi", "sudah lewat dan terekam arsip"), baris("Titik renggang", "sudah lewat, tanpa arsip"), baris("Garis putus", "prakiraan"), baris("Panah ke bawah", "gempa di sekitar Lombok"), baris("Balok di bawah garis", "masa berlaku peringatan")),
    ),
    bagian(
      "Status data",
      h("dl", {}, barisStatus("prakiraan"), barisStatus("peringatan"), barisStatus("gempa"), baris("Arsip", keadaan.arsip?.sejak ? `merekam sejak ${kapanWita(new Date(keadaan.arsip.sejak))}` : "Belum ada data")),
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
  if (keadaan.prakiraan) return `Tidak ada prakiraan untuk ${kapanWita(waktu)}`;
  return keadaan.sedang.has("prakiraan") ? "Mengambil prakiraan BMKG" : "Prakiraan BMKG gagal diambil, dicoba lagi otomatis";
}

function kepalaRingkasan(waktu: Date): Kepala {
  const langkah = KECAMATAN.map((k) => langkahPada(k.kode, waktu)).filter((l) => l !== null);
  const suhu = langkah.map((l) => l[1]).filter((s) => s !== null);
  const tempat = "Pulau Lombok";
  if (!suhu.length) return { tempat, judul: "Prakiraan cuaca", bacaan: "Belum ada data", keterangan: tanpaPrakiraan(waktu) };
  const hujan = langkah.filter((l) => kodeHujan(l[2])).length;
  const [min, maks] = [Math.min(...suhu), Math.max(...suhu)];
  return {
    tempat,
    judul: `Prakiraan sekitar ${kapanWita(waktu)}`,
    bacaan: min === maks ? `${min}°` : `${min}° sampai ${maks}°`,
    keterangan: hujan ? `Hujan di ${hujan} dari ${langkah.length} kecamatan` : `Tanpa hujan di ${langkah.length} kecamatan yang ada datanya`,
  };
}

function susun(pilihan: Pilihan, waktu: Date): { kepala: Kepala; isi: () => Node[] } {
  if (pilihan.jenis === "kecamatan") {
    const k = cariKecamatan(pilihan.kode);
    const l = langkahPada(k.kode, waktu);
    return {
      kepala: { tempat: `${k.nama}, ${k.kabupaten}`, judul: l ? `Prakiraan ${kapanWita(new Date(l[0]))}` : "Prakiraan cuaca", bacaan: l?.[1] == null ? "Belum ada data" : `${l[1]}°`, keterangan: l?.[3] || tanpaPrakiraan(waktu) },
      isi: () => isiKecamatan(k, waktu),
    };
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

export function gambarPanel(pilihan: Pilihan, waktu: Date, versiData: number): void {
  const gulung = ambilEl("gulung-lembar");
  if (gambarTerakhir === "ringkasan") gulirRingkasan = gulung.scrollTop;
  gambarTerakhir = pilihan.jenis;
  if (pilihan.jenis === "cari" || pilihan.jenis === "atur") {
    tandaTerakhir = pilihan.jenis;
    gulung.scrollTop = 0;
    return;
  }
  const { kepala, isi } = susun(pilihan, waktu);
  ambilEl("tempat").textContent = kepala.tempat;
  // Isi hanya disusun ulang bila ada yang berubah, supaya menggeser waktu tetap ringan.
  const tanda = JSON.stringify([pilihan, kepala, versiData, peringatanPada(waktu).map((p) => p.id), Math.floor(waktu.getTime() / 5_400_000)]);
  if (tanda === tandaTerakhir) return;
  const pilihanSama = tandaTerakhir.startsWith(`[${JSON.stringify(pilihan)}`);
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
