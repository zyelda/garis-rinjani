import type { Feature } from "geojson";
import type { GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import type { Berita, LokasiBerita } from "../bersama/tipe";
import { bagian, baris, barisStatus, belumAda, catatan, dicek, duaBaris, tautan, tombolBaris } from "./bagian";
import { keadaan } from "./data";
import { h } from "./dom";
import type { KeadaanGerak } from "./gerak";
import { ikon } from "./ikon";
import { GELAP, HURUF, KOSONG, TERANG, gambarIkon, titik } from "./lapisan";
import { kapanWita } from "./waktu";

// Situs asal media yang RSS-nya dipakai, supaya pembaca tetap punya jalan saat daftarnya gagal dimuat.
const SITUS: [nama: string, alamat: string][] = [
  ["ANTARA NTB", "https://mataram.antaranews.com/"],
  ["Suara NTB", "https://suarantb.com/"],
  ["Radar Lombok", "https://radarlombok.co.id/"],
  ["Inside Lombok", "https://insidelombok.id/"],
  ["NTB Satu", "https://ntbsatu.com/"],
  ["Talika News", "https://www.talikanews.com/"],
];
const ASAL_LOKASI: Record<LokasiBerita["tingkat"], string> = { desa: "nama desa atau tempat", kecamatan: "nama kecamatan", kabupaten: "nama kabupaten atau kawasan" };
const TAMPIL_AWAL = 8;
const KUNCI_LAPOR = "garis-rinjani-lapor";

type StatusLapor = "mengirim" | "terkirim" | "gagal";
const lapor = new Map<string, StatusLapor>(bacaLapor());
function bacaLapor(): [string, StatusLapor][] {
  try {
    // Laporan yang terputus di tengah jalan dianggap gagal, supaya bisa dikirim ulang.
    return (JSON.parse(localStorage.getItem(KUNCI_LAPOR) ?? "[]") as [string, StatusLapor][]).map(([t, s]) => [t, s === "terkirim" ? s : "gagal"]);
  } catch {
    return [];
  }
}
function simpanLapor(): void {
  try {
    localStorage.setItem(KUNCI_LAPOR, JSON.stringify([...lapor].slice(-200)));
  } catch {
    // Mode privat bisa menolak penyimpanan. Pinnya tetap tersembunyi sampai halaman ditutup.
  }
}

const beritaPada = (waktu: Date): Berita[] => (keadaan.berita?.data ?? []).filter((b) => Date.parse(b.waktu) <= waktu.getTime());
const diLokasi = (id: string, waktu: Date) => beritaPada(waktu).filter((b) => b.lokasi?.id === id);
const lokasiDari = (id: string) => (keadaan.berita?.data ?? []).find((b) => b.lokasi?.id === id)?.lokasi ?? null;
export function letakBerita(id: string): { pusat: [number, number]; zoom: number; kode: string } | null {
  const l = lokasiDari(id);
  return l && { pusat: [l.lon, l.lat], zoom: l.tingkat === "kabupaten" ? 9.3 : 10.5, kode: l.kode ?? "" };
}

let tanda = "";
let perluGambar = 0;
let gambarUlang = () => {};
export function gambarBerita(peta: PetaMapLibre, kini: KeadaanGerak): void {
  const { waktu, nyala } = kini;
  gambarUlang = () => gambarBerita(peta, kini);
  if (!peta.getSource("berita")) {
    if (!nyala.berita) return;
    peta.addImage("berita", gambarIkon("berita", TERANG), { pixelRatio: 2 });
    peta.addSource("berita", { type: "geojson", data: KOSONG });
    // Ditempatkan setelah label cuaca. Berita yang tidak kebagian ruang muncul saat peta didekatkan, dan semuanya ada di Menu.
    peta.addLayer({
      id: "berita",
      type: "symbol",
      source: "berita",
      layout: {
        "icon-image": "berita",
        "icon-size": 0.85,
        // Digeser ke kiri atas, supaya tidak menimpa ikon cuaca yang berdiri di titik yang sama.
        "icon-anchor": "bottom-right",
        "icon-offset": [-21, -7],
        "text-field": ["get", "jumlah"],
        "text-font": HURUF,
        "text-size": 13,
        "text-anchor": "right",
        "text-offset": [-3.4, -1.3],
        "text-optional": true,
        "icon-padding": 1,
        "text-padding": 1,
      },
      paint: { "text-color": TERANG, "text-halo-color": GELAP, "text-halo-width": 2 },
    }, "cuaca");
    tanda = "";
  }
  peta.setLayoutProperty("berita", "visibility", nyala.berita ? "visible" : "none");
  const daftar = beritaPada(waktu).filter((b) => b.lokasi && !lapor.has(b.tautan));
  const baru = `${keadaan.berita?.diambilPada}|${daftar.length}|${perluGambar}`;
  if (baru === tanda) return;
  tanda = baru;
  const kelompok = new Map<string, { lokasi: LokasiBerita; jumlah: number }>();
  for (const { lokasi } of daftar) kelompok.set(lokasi!.id, { lokasi: lokasi!, jumlah: (kelompok.get(lokasi!.id)?.jumlah ?? 0) + 1 });
  const features = [...kelompok.values()].map(({ lokasi, jumlah }): Feature => titik({ id: lokasi.id, jumlah: jumlah > 1 ? String(jumlah) : "" }, [lokasi.lon, lokasi.lat]));
  peta.getSource<GeoJSONSource>("berita")!.setData({ type: "FeatureCollection", features });
}

async function kirimLaporan(b: Berita, tombol: HTMLButtonElement, kabar: HTMLElement): Promise<void> {
  if (lapor.get(b.tautan) === "mengirim") return;
  lapor.set(b.tautan, "mengirim");
  perluGambar++;
  gambarUlang();
  tombol.disabled = true;
  kabar.textContent = "Mengirim laporan";
  const respons = await fetch("/api/lapor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tautan: b.tautan }), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  lapor.set(b.tautan, respons?.ok ? "terkirim" : "gagal");
  simpanLapor();
  kabar.textContent = kalimatLapor(b.tautan);
  tombol.disabled = false;
  tombol.hidden = respons?.ok === true;
  tombol.textContent = "Kirim ulang laporan";
}

const kalimatLapor = (alamat: string) =>
  ({ mengirim: "Mengirim laporan", terkirim: "Lokasinya sudah dilaporkan. Pin berita ini disembunyikan di perangkat ini.", gagal: "Laporan belum terkirim. Pinnya tetap disembunyikan di perangkat ini." })[lapor.get(alamat)!] ?? "";

function tombolLapor(b: Berita): Node[] {
  const status = lapor.get(b.tautan);
  const kabar = h("p", { class: "meta", role: "status" }, kalimatLapor(b.tautan));
  const tombol: HTMLButtonElement = h("button", { type: "button", class: "tombol", "data-kunci": `lapor-${b.tautan}`, click: () => void kirimLaporan(b, tombol, kabar) }, status === "gagal" ? "Kirim ulang laporan" : "Laporkan lokasi salah");
  tombol.hidden = status === "terkirim";
  tombol.disabled = status === "mengirim";
  return [tombol, kabar];
}

function lokasiSingkat(b: Berita): string {
  if (b.dilindungi) return "lokasi tidak ditulis untuk melindungi korban";
  return b.lokasi ? `perkiraan lokasi ${b.lokasi.nama}` : "lokasi tidak diketahui";
}

const satuBerita = (b: Berita, keterangan: string, ...bawah: Node[]) =>
  h(
    "li",
    { class: "berita" },
    h("a", { href: b.tautan, target: "_blank", rel: "noopener", "data-kunci": `berita-${b.tautan}` }, b.judul),
    h("p", { class: "meta" }, `${b.media}, ${kapanWita(new Date(b.waktu))}${keterangan ? `, ${keterangan}` : ""}`),
    b.lain.length ? h("p", { class: "meta berita-lain" }, "Juga di ", ...b.lain.flatMap((l, i) => [i ? ", " : "", h("a", { href: l.tautan, target: "_blank", rel: "noopener" }, l.media)])) : null,
    ...bawah,
  );

const PENJELASAN = "Judul dan tautan dari RSS media. Isi beritanya dibaca di situs masing-masing.";
const daftarSitus = () => h("p", { class: "meta catatan berita-lain" }, "Buka situsnya: ", ...SITUS.flatMap(([nama, alamat], i) => [i ? ", " : "", h("a", { href: alamat, target: "_blank", rel: "noopener" }, nama)]));

let semua = false;
export function isiBeritaRingkas(waktu: Date): Node[] {
  const daftar = beritaPada(waktu);
  const sisa = daftar.length - TAMPIL_AWAL;
  const lanjutan = h("ul", { class: "daftar", id: "berita-lanjutan" }, ...daftar.slice(TAMPIL_AWAL).map((b) => satuBerita(b, lokasiSingkat(b))));
  lanjutan.hidden = !semua;
  const buka: HTMLButtonElement = h("button", {
    type: "button", class: "tombol", "data-kunci": "berita-semua", "aria-expanded": String(semua), "aria-controls": "berita-lanjutan",
    click: () => {
      semua = !semua;
      lanjutan.hidden = !semua;
      buka.setAttribute("aria-expanded", String(semua));
      buka.textContent = teksBuka();
    },
  });
  const teksBuka = () => (semua ? "Ringkas daftar berita" : `Tampilkan ${sisa} berita lain`);
  buka.textContent = teksBuka();
  return [
    daftar.length ? h("ul", { class: "daftar" }, ...daftar.slice(0, TAMPIL_AWAL).map((b) => satuBerita(b, lokasiSingkat(b)))) : belumAda("berita", `Belum ada berita Lombok dalam tiga hari terakhir pada RSS media.${dicek("berita")}`),
    ...(sisa > 0 ? [lanjutan, buka] : []),
    tombolBaris("video", { jenis: "video" }, ikon("video"), duaBaris("Video dari kanal resmi media", "Baru dimuat dari YouTube setelah dipilih")),
    catatan(PENJELASAN, " Di peta, sebagian pin baru tampak setelah didekatkan."),
    daftarSitus(),
  ];
}

export function isiBeritaKecamatan(kode: string, waktu: Date): Node[] {
  const daftar = beritaPada(waktu).filter((b) => b.lokasi?.kode === kode && !lapor.has(b.tautan)).slice(0, 5);
  return [
    daftar.length ? h("ul", { class: "daftar" }, ...daftar.map((b) => satuBerita(b, `perkiraan lokasi ${b.lokasi!.nama}`))) : belumAda("berita", "Belum ada berita tiga hari terakhir yang lokasinya cocok dengan kecamatan ini. Berita tingkat kabupaten ada di Menu."),
  ];
}

export function kepalaBerita(id: string, waktu: Date) {
  const l = lokasiDari(id);
  const jumlah = diLokasi(id, waktu).length;
  return {
    tempat: l?.nama ?? "Pulau Lombok",
    judul: "Berita di lokasi perkiraan",
    bacaan: jumlah ? `${jumlah} berita` : "Belum ada data",
    keterangan: l ? `Dicocokkan dari ${ASAL_LOKASI[l.tingkat]}` : "Lokasi ini tidak ada lagi di daftar berita",
  };
}

export const isiBeritaLokasi = (id: string, waktu: Date): Node[] => [
  bagian("Tiga hari terakhir", h("ul", { class: "daftar" }, ...diLokasi(id, waktu).map((b) => satuBerita(b, "", ...tombolLapor(b))))),
  bagian(
    "Asal data",
    h("dl", {}, baris("Lokasi", "Perkiraan. Dicocokkan otomatis dari nama tempat di judul dan ringkasan berita, jadi bisa meleset"), barisStatus("berita")),
    catatan(PENJELASAN),
    catatan("Laporan lokasi salah hanya mengirim alamat beritanya, tanpa data diri. Setelah tiga laporan, pinnya hilang untuk semua orang."),
  ),
];

// Kanal yang ditautkan dari situs resmi tiap media. RSS video YouTube tidak dipakai karena robots.txt melarangnya.
const KANAL: [nama: string, id: string][] = [
  ["NTB Satu", "VUDKddf3DM-Z9s3ICQnGXw"],
  ["ANTARA NTB", "J9l6pOu22jUnxuhtYGlB8Q"],
  ["Lombok Post", "iQz8EbFymKk0psRGELIQIA"],
  ["Radar Lombok", "J10tFZGxzBypNF-i6ZVkYg"],
  ["Inside Lombok", "cbkIKTS4yYgcDR8ls7u1rg"],
];

export const kepalaVideo = () => ({ tempat: "Pulau Lombok", judul: "Video berita", bacaan: "Kanal resmi", keterangan: "Unggahan terbaru" });

export function isiVideo(): Node[] {
  const layar = h("div", { class: "video" });
  layar.hidden = true;
  const tombol = KANAL.map(([nama, id]) =>
    h("button", {
      type: "button", class: "tombol-baris", "aria-pressed": "false",
      click: (e) => {
        for (const t of tombol) t.setAttribute("aria-pressed", String(t === e.currentTarget));
        layar.hidden = false;
        layar.replaceChildren(
          h("iframe", { src: `https://www.youtube-nocookie.com/embed/videoseries?list=UU${id}`, title: `Unggahan terbaru ${nama} di YouTube`, width: 320, height: 180, allow: "encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" }),
          tautan(`https://www.youtube.com/channel/UC${id}`, `Buka ${nama} di YouTube`),
        );
        layar.scrollIntoView({ block: "nearest" });
      },
    }, ikon("video"), h("span", {}, nama)),
  );
  return [bagian("Pilih media", h("div", {}, ...tombol), layar), catatan("Videonya diputar oleh YouTube, jadi berlaku aturan privasi YouTube. Tidak ada yang dimuat sebelum medianya dipilih. Video yang dibatasi YouTube hanya bisa dibuka di situsnya.")];
}
