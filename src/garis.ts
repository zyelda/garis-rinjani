import punggungan from "./data/punggungan.json";
import { MENIT_SEHARI, menitWita, padaMenitWita } from "./waktu";
import type { PosisiBulan } from "./matahari";

const SVG = "http://www.w3.org/2000/svg";
const TINGGI = 96;
const DASAR = 70;
const TINGGI_PUNGGUNGAN = 46;
const TINGGI_LANGIT = 58;
const PUNCAK_M = 3726;
const SLOT_MENIT = 15;
const LEBAR_AMAN = 14;

export interface KejadianGaris {
  jenis: "gempa" | "peringatan";
  mulai: number;
  selesai: number;
}

export interface IsiGaris {
  waktu: Date;
  ketinggianMatahari: number;
  bulan: PosisiBulan;
  kejadian: KejadianGaris[];
  slotTerekam: number[] | null;
}

const buat = (nama: string, atribut: Record<string, string | number>) => {
  const el = document.createElementNS(SVG, nama);
  for (const [k, v] of Object.entries(atribut)) el.setAttribute(k, String(v));
  return el;
};

// Rata-rata bergerak menghaluskan puncak satu kolom tanpa menggeser letak gunung.
const HALUS = punggungan.map((_, i) => {
  const sekitar = punggungan.slice(Math.max(0, i - 1), i + 2);
  return sekitar.reduce((a, b) => a + b, 0) / sekitar.length;
});

function bentukBulan(x: number, y: number, r: number, fase: number): string {
  const terang = Math.cos(2 * Math.PI * fase);
  const menyurut = fase > 0.5;
  const rx = Math.abs(terang) * r;
  const luar = menyurut ? 0 : 1;
  const dalam = terang > 0 === menyurut ? 1 : 0;
  return `M${x} ${y - r}A${r} ${r} 0 0 ${luar} ${x} ${y + r}A${rx} ${r} 0 0 ${dalam} ${x} ${y - r}Z`;
}

export class GarisRinjani {
  private lebar = 0;
  private isi: IsiGaris | null = null;
  private readonly svg = buat("svg", { "aria-hidden": "true", class: "gambar-garis" });

  constructor(wadah: HTMLElement) {
    wadah.prepend(this.svg);
    new ResizeObserver(() => {
      this.lebar = wadah.clientWidth;
      if (this.isi) this.gambar(this.isi);
    }).observe(wadah);
    this.lebar = wadah.clientWidth;
  }

  private x(menit: number): number {
    return LEBAR_AMAN + (menit / MENIT_SEHARI) * (this.lebar - 2 * LEBAR_AMAN);
  }

  private jalur(dari: number, sampai: number): string {
    const titik: string[] = [];
    for (let menit = dari; ; menit = Math.min(sampai, menit + 6)) {
      const letak = (menit / MENIT_SEHARI) * (HALUS.length - 1);
      const i = Math.floor(letak);
      const m = HALUS[i]! + ((HALUS[i + 1] ?? HALUS[i]!) - HALUS[i]!) * (letak - i);
      titik.push(`${this.x(menit).toFixed(1)} ${(DASAR - (m / PUNCAK_M) * TINGGI_PUNGGUNGAN).toFixed(1)}`);
      if (menit >= sampai) break;
    }
    return `M${titik.join("L")}`;
  }

  gambar(isi: IsiGaris): void {
    this.isi = isi;
    if (this.lebar < 60) return;
    const kini = menitWita(new Date());
    const dipilih = menitWita(isi.waktu);
    const anak: Element[] = [];
    this.svg.setAttribute("viewBox", `0 0 ${this.lebar} ${TINGGI}`);

    const xPilih = this.x(dipilih);
    const benda = isi.ketinggianMatahari > -0.833 ? "matahari" : isi.bulan.ketinggian > 0 ? "bulan" : null;
    const tinggi = benda === "matahari" ? isi.ketinggianMatahari : isi.bulan.ketinggian;
    const y = benda ? DASAR - Math.max(0, Math.sin((tinggi * Math.PI) / 180)) * TINGGI_LANGIT : DASAR;

    anak.push(buat("path", { d: `M${xPilih} ${benda ? y : 8}V${DASAR + 6}`, class: "garis-pilih" }));
    if (benda === "matahari") anak.push(buat("circle", { cx: xPilih, cy: y, r: 8, class: "matahari" }));
    if (benda === "bulan") {
      anak.push(buat("circle", { cx: xPilih, cy: y, r: 8, class: "bulan-gelap" }));
      if (isi.bulan.terang > 0.02) anak.push(buat("path", { d: bentukBulan(xPilih, y, 8, isi.bulan.fase), class: "bulan-terang" }));
    }

    // Tiga keadaan: terekam, lewat tanpa arsip, dan prakiraan.
    const awalHari = padaMenitWita(isi.waktu, 0).getTime();
    const terekam = new Set((isi.slotTerekam ?? []).map((pada) => Math.round((pada - awalHari) / 60_000)));
    let mulai = 0;
    let jenis = terekam.has(0);
    for (let m = 0; m <= kini; m += SLOT_MENIT) {
      const ada = terekam.has(m);
      const habis = m + SLOT_MENIT > kini;
      if (ada === jenis && !habis) continue;
      const sampai = habis && ada === jenis ? kini : m;
      if (sampai > mulai) anak.push(...this.ruas(mulai, sampai, jenis));
      if (habis && ada !== jenis) anak.push(...this.ruas(m, kini, ada));
      mulai = m;
      jenis = ada;
    }
    if (kini < MENIT_SEHARI) anak.push(buat("path", { d: this.jalur(kini, MENIT_SEHARI), class: "punggungan prakiraan" }));
    anak.push(buat("path", { d: `M${this.x(0)} ${DASAR}H${this.x(MENIT_SEHARI)}`, class: "dasar" }));

    for (const k of isi.kejadian) {
      if (k.jenis === "peringatan") anak.push(buat("path", { d: `M${this.x(k.mulai)} ${DASAR + 5}H${Math.max(this.x(k.selesai), this.x(k.mulai) + 4)}`, class: "goresan peringatan" }));
      else anak.push(buat("path", { d: `M${this.x(k.mulai)} ${DASAR - 44}V${DASAR - 1}m-5 -8 5 8 5 -8`, class: "goresan gempa" }));
    }

    for (const jam of [0, 6, 12, 18, 24]) {
      const teks = buat("text", { x: this.x(jam * 60), y: TINGGI - 6, "text-anchor": jam === 0 ? "start" : jam === 24 ? "end" : "middle", ...(jam === 0 ? { dx: -8 } : jam === 24 ? { dx: 8 } : {}) });
      teks.textContent = `${String(jam).padStart(2, "0")}.00`;
      anak.push(teks);
    }
    if (!benda) anak.push(buat("rect", { x: xPilih - 7, y: DASAR - 7, width: 14, height: 14, rx: 3, class: "pegangan" }));
    this.svg.replaceChildren(...anak);
  }

  private ruas(dari: number, sampai: number, terekam: boolean): Element[] {
    const jalur = this.jalur(dari, sampai);
    if (!terekam) return [buat("path", { d: jalur, class: "punggungan kosong" })];
    return [buat("path", { d: `${jalur}V${DASAR}H${this.x(dari)}Z`, class: "isi-punggungan" }), buat("path", { d: jalur, class: "punggungan" })];
  }
}
