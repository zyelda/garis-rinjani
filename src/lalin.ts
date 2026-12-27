import { addProtocol, type ExpressionSpecification, type FilterSpecification, type Map as PetaMapLibre } from "maplibre-gl";
import { BATAS_LALIN, LAPISAN_UBIN, ZOOM_LALIN, ubinLombok } from "../bersama/lalin";
import type { Hasil, RingkasLalin, StatusData } from "../bersama/tipe";
import { aksi, baris, catatan, lencana, tautan } from "./bagian";
import { h } from "./dom";
import type { KeadaanGerak } from "./gerak";
import { GELAP, TERANG, WARNA_LALIN } from "./lapisan";
import { setelan } from "./setelan";
import { jamWita, kapanWita } from "./waktu";
import { BATAS_ZONA, ZONA } from "./zona";

const ULANG_MS = 2 * 60_000;
const SEGAR_MS = 6 * 60_000;
const LAPISAN = ["lalin-tepi", "lalin", "lalin-tutup"];
type Alasan = "jatah" | "gagal";

const ubin: { pada: number | null; alasan: Alasan | null } = { pada: null, alasan: null };
const ringkas: { hasil: Hasil<RingkasLalin[]> | null; alasan: Alasan | null; sibuk: boolean; diminta: number } = { hasil: null, alasan: null, sibuk: false, diminta: 0 };
let kabari = () => {};
let peta: PetaMapLibre | null = null;
let tampil = false;
let disegarkan = 0;

export function mulaiLalin(saatBerubah: () => void): void {
  kabari = saatBerubah;
  // Ubin yang gagal dijawab kosong. Petanya tetap utuh, dan sebabnya ditulis di Menu.
  addProtocol("lalin", async ({ url }, { signal }) => {
    const letak = url.slice("lalin://".length).split("/").map(Number) as [number, number, number];
    if (!ubinLombok(letak)) return { data: new ArrayBuffer(0) };
    const lama = ubin.alasan;
    try {
      const respons = await fetch(`/api/lalin/${letak.join("/")}`, { signal });
      if (!respons.ok) throw ((await respons.json().catch(() => null)) as { alasan?: Alasan } | null)?.alasan ?? "gagal";
      const data = await respons.arrayBuffer();
      ubin.pada = Date.now();
      ubin.alasan = null;
      if (lama) kabari();
      return { data };
    } catch (galat) {
      if (signal.aborted) throw galat;
      ubin.alasan = galat === "jatah" ? "jatah" : "gagal";
      if (lama !== ubin.alasan) kabari();
      return { data: new ArrayBuffer(0) };
    }
  });
  setInterval(segarkan, 15_000);
  document.addEventListener("visibilitychange", segarkan);
  document.addEventListener("toggle", mintaBilaTerbaca, true);
}

// Ringkasannya memakai jatah TomTom yang sama, jadi tidak diminta selama bagiannya terlipat.
function mintaBilaTerbaca(): void {
  if (!document.hidden && document.getElementById("isi-lalin")?.checkVisibility()) void mintaRingkas();
}

function segarkan(): void {
  mintaBilaTerbaca();
  if (document.hidden || !tampil || !peta || Date.now() - disegarkan < ULANG_MS) return;
  disegarkan = Date.now();
  peta.refreshTiles("lalin");
  void mintaRingkas();
}

async function mintaRingkas(): Promise<void> {
  if (ringkas.sibuk || Date.now() - ringkas.diminta < ULANG_MS / 2) return;
  ringkas.sibuk = true;
  ringkas.diminta = Date.now();
  try {
    const respons = await fetch("/api/lalin", { signal: AbortSignal.timeout(12_000) });
    const hasil = (await respons.json()) as Hasil<RingkasLalin[]> & { alasan: Alasan | null };
    ringkas.alasan = hasil.alasan;
    if (hasil.data.length) ringkas.hasil = hasil;
  } catch {
    ringkas.alasan = "gagal";
  }
  ringkas.sibuk = false;
  kabari();
}

const TINGKAT = ["get", "traffic_level"];
const menurutTingkat = (macet: unknown, padat: unknown, ramai: unknown, lancar: unknown) => ["step", TINGKAT, macet, BATAS_LALIN.macet, padat, BATAS_LALIN.padat, ramai, BATAS_LALIN.ramai, lancar];
const lebar = (tambah: number) =>
  ["interpolate", ["linear"], ["zoom"], 8, menurutTingkat(2.6 + tambah, 2.2 + tambah, 1.7 + tambah, 1.4 + tambah), 12, menurutTingkat(6 + tambah, 5 + tambah, 3.6 + tambah, 2.4 + tambah), 15, menurutTingkat(11 + tambah, 9 + tambah, 7 + tambah, 5 + tambah)] as unknown as ExpressionSpecification;
// Dua arah jalan digambar berdampingan. Kendaraan berjalan di kiri, jadi garisnya digeser ke kiri arah jalannya.
const geser = ["interpolate", ["linear"], ["zoom"], 9, 0, 12, ["case", ["==", ["get", "traffic_road_coverage"], "one_side"], -3, 0], 15, ["case", ["==", ["get", "traffic_road_coverage"], "one_side"], -7, 0]] as unknown as ExpressionSpecification;

function pasang(aktif: PetaMapLibre): void {
  peta = aktif;
  disegarkan = Date.now();
  aktif.addSource("lalin", { type: "vector", tiles: ["lalin://{z}/{x}/{y}"], minzoom: ZOOM_LALIN.min, maxzoom: ZOOM_LALIN.maks, bounds: BATAS_ZONA });
  const diLombok = ["within", { type: "Polygon", coordinates: [ZONA] }];
  const buka = ["all", ["!=", ["get", "road_closure"], true], ["has", "traffic_level"], diLombok] as unknown as FilterSpecification;
  const dasar = { type: "line" as const, source: "lalin", "source-layer": LAPISAN_UBIN };
  // Jalan yang paling tersendat digambar terakhir, supaya tidak tertutup garis lancar di arah sebaliknya.
  const tata = { "line-cap": "round" as const, "line-join": "round" as const, "line-sort-key": ["-", 1, TINGKAT] as unknown as ExpressionSpecification };
  aktif.addLayer({ ...dasar, id: "lalin-tepi", filter: buka, layout: tata, paint: { "line-color": GELAP, "line-opacity": 0.7, "line-width": lebar(2), "line-offset": geser } }, "tempat");
  aktif.addLayer({ ...dasar, id: "lalin", filter: buka, layout: tata, paint: { "line-color": menurutTingkat(WARNA_LALIN.macet, WARNA_LALIN.padat, WARNA_LALIN.ramai, WARNA_LALIN.lancar) as unknown as ExpressionSpecification, "line-width": lebar(0), "line-offset": geser } }, "tempat");
  aktif.addLayer({ ...dasar, id: "lalin-tutup", filter: ["all", ["==", ["get", "road_closure"], true], diLombok] as unknown as FilterSpecification, paint: { "line-color": TERANG, "line-width": 3, "line-dasharray": [1, 1.2] } }, "tempat");
}

export function gambarLalin(aktif: PetaMapLibre, { nyala, sekarang }: KeadaanGerak): void {
  tampil = nyala.lalin && sekarang;
  if (!aktif.getSource("lalin")) {
    if (!tampil) return;
    pasang(aktif);
  }
  for (const id of LAPISAN) aktif.setLayoutProperty(id, "visibility", tampil ? "visible" : "none");
  if (tampil) segarkan();
}

const statusRingkas = (): StatusData => (!ringkas.hasil?.diambilPada ? "gagal" : ringkas.alasan || Date.now() - Date.parse(ringkas.hasil.diambilPada) > SEGAR_MS ? "terlambat" : "terbaru");
export const barisStatusLalin = () => baris("Lalu lintas", h("span", {}, lencana(statusRingkas(), !ringkas.hasil && !ringkas.alasan), ringkas.hasil?.diambilPada ? `, diambil ${kapanWita(new Date(ringkas.hasil.diambilPada))}` : ""));

const SEBAB: Record<Alasan, string> = {
  jatah: "Jatah gratis TomTom bulan ini hampir habis, jadi lalu lintas dimatikan sampai awal bulan depan.",
  gagal: "Data lalu lintas TomTom gagal diambil. Dicoba lagi otomatis.",
};
const LEGENDA = [
  ["lancar", "Lancar"],
  ["ramai", "Ramai, kecepatan di bawah 80 persen"],
  ["padat", "Padat, di bawah 55 persen"],
  ["macet", "Macet, di bawah 35 persen"],
  ["tutup", "Jalan ditutup"],
] as const;

function kalimatKota(r: RingkasLalin): string {
  if (!r.ruas) return "Belum ada data";
  const lancar = r.ruas - r.ramai - r.padat - r.macet;
  const isi = [r.macet && `${r.macet} macet`, r.padat && `${r.padat} padat`, r.ramai && `${r.ramai} ramai`, lancar && `${lancar} lancar`, r.tutup && `${r.tutup} ditutup`].filter(Boolean);
  return `${r.ruas + r.tutup} ruas: ${isi.join(", ")}`;
}

export function isiLalin(waktu: Date): Node[] {
  requestAnimationFrame(mintaBilaTerbaca);
  const { hasil } = ringkas;
  const alasan = ubin.alasan === "jatah" ? "jatah" : ringkas.alasan;
  const jamLain = Math.abs(waktu.getTime() - Date.now()) > 15 * 60_000;
  return [
    jamLain ? catatan(`Lalu lintas hanya ada untuk saat ini. Peta sedang menampilkan ${jamWita(waktu)}, jadi garisnya disembunyikan.`) : null,
    alasan ? h("p", { class: "kosong", role: "status" }, SEBAB[alasan]) : null,
    hasil ? h("dl", { id: "isi-lalin" }, ...hasil.data.map((r) => baris(`Sekitar ${r.kota}`, kalimatKota(r)))) : h("p", { class: "kosong", id: "isi-lalin" }, alasan ? "Belum ada data" : "Mengambil data lalu lintas dari TomTom"),
    hasil?.diambilPada ? catatan(`Pengamatan TomTom, diambil ${kapanWita(new Date(hasil.diambilPada))}. Dari jauh hanya jalan utama yang tampak, dekatkan peta untuk jalan lain. Jalan tanpa warna belum ada datanya.`) : null,
    h("ul", { class: "legenda-lalin" }, ...LEGENDA.map(([tingkat, teks]) => h("li", {}, h("span", { class: "contoh-lalin", "data-tingkat": tingkat, "aria-hidden": "true" }), teks))),
    catatan("Persentasenya dibanding kecepatan di jalan yang sama saat lengang. Nama tingkatnya dibuat Garis Rinjani."),
    setelan.lapisan.lalin ? null : h("button", { type: "button", class: "tombol", "data-kunci": "nyala-lalin", click: () => aksi.nyalakan("lalin") }, "Tampilkan lalu lintas di peta"),
    tautan("https://www.tomtom.com/traffic-index/", "Tentang data lalu lintas TomTom"),
  ].filter((n) => n !== null);
}
