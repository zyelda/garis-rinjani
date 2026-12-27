import { awalHari, hariArsip, keadaanKini, terekam, ulangiArsip } from "./data";
import { ambilEl, h } from "./dom";
import { jamWita, tanggalIsoWita, tanggalWita } from "./waktu";

const HARI_MS = 86_400_000;
// Prakiraan BMKG sampai lusa, dan arsip menyimpan 30 hari termasuk hari ini.
const TERDEPAN = 2;
const TERLAMA = -29;
const POTONGAN_SEJAM = 4;
const SEBUTAN: Record<number, string> = { 2: "Lusa", 1: "Besok", 0: "Hari ini", [-1]: "Kemarin" };

const pilihan = ambilEl<HTMLSelectElement>("hari");
const mundur = ambilEl<HTMLButtonElement>("hari-lalu");
const maju = ambilEl<HTMLButtonElement>("hari-depan");
const kabar = ambilEl("rekaman");
const ulangi = ambilEl<HTMLButtonElement>("ulang-hari");

export const bedaHari = (waktu: Date) => Math.round((awalHari(waktu) - awalHari(new Date())) / HARI_MS);

function namaHari(beda: number, hariIni: number, terpilih: boolean): string {
  const waktu = new Date(hariIni + beda * HARI_MS);
  const t = tanggalWita(waktu);
  const jumlah = keadaanKini.arsip?.terekam;
  // Untuk hari yang terpilih, keterangannya sudah ada di bawah, dan di HP teksnya terpotong.
  const kosong = !terpilih && beda < 0 && jumlah && !jumlah[tanggalIsoWita(waktu)];
  return `${SEBUTAN[beda] ? `${SEBUTAN[beda]}, ${t.split(", ")[1]}` : t}${kosong ? ", belum terekam" : ""}`;
}

function teksKabar(waktu: Date): string {
  if (!hariArsip) {
    if (bedaHari(waktu) > 0) return "Belum terjadi, jadi semua angkanya prakiraan atau model.";
    return terekam() ? "" : "Jam ini tidak terekam arsip, jadi peringatan dininya kosong.";
  }
  const t = tanggalWita(waktu);
  if (hariArsip.status === "memuat") return `Mengambil rekaman ${t}`;
  if (hariArsip.status === "gagal") return `Rekaman ${t} gagal diambil. Periksa koneksi, lalu coba lagi.`;
  const jam = (hariArsip.slot.length / POTONGAN_SEJAM).toLocaleString("id-ID");
  if (hariArsip.slot.length) return `Terekam ${jam} dari 24 jam. Jam yang tidak terekam dibiarkan kosong.`;
  const sejak = keadaanKini.arsip?.sejak;
  return `Belum ada rekaman untuk tanggal ini.${sejak ? ` Arsip mulai merekam ${tanggalWita(new Date(sejak))}, ${jamWita(new Date(sejak))}.` : ""}`;
}

pilihan.append(...Array.from({ length: TERDEPAN - TERLAMA + 1 }, (_, i) => h("option", { value: String(TERDEPAN - i) })));

let tanda = "";
export function gambarHari(waktu: Date): void {
  const hariIni = awalHari(new Date());
  const beda = bedaHari(waktu);
  const baru = `${hariIni} ${beda} ${Object.keys(keadaanKini.arsip?.terekam ?? {})}`;
  if (baru !== tanda) {
    tanda = baru;
    for (const o of pilihan.options) o.textContent = namaHari(Number(o.value), hariIni, Number(o.value) === beda);
  }
  pilihan.value = String(beda);
  mundur.disabled = beda <= TERLAMA;
  maju.disabled = beda >= TERDEPAN;
  const teks = teksKabar(waktu);
  if (kabar.textContent !== teks) kabar.textContent = teks;
  ulangi.hidden = hariArsip?.status !== "gagal";
}

export function pasangHari(waktu: () => Date, ganti: (baru: Date) => void): void {
  const geser = (hari: number) => ganti(new Date(waktu().getTime() + hari * HARI_MS));
  pilihan.addEventListener("change", () => geser(Number(pilihan.value) - bedaHari(waktu())));
  mundur.addEventListener("click", () => geser(-1));
  maju.addEventListener("click", () => geser(1));
  ulangi.addEventListener("click", ulangiArsip);
}
