import type { Map as PetaMapLibre } from "maplibre-gl";
import { ambilEl, h } from "./dom";
import { PencatatBingkai, ringkas } from "./fps";
import { ATURAN, type PilihanKualitas, type Tingkat } from "./kualitas";
import { bagianLuring } from "./luring";
import { catatanLapisan } from "./mode";
import { NAMA_LAPISAN } from "./nama";
import { kameraPulau } from "./peta";
import { setelan, simpanSetelan, type Tema } from "./setelan";
import type { NamaLapisan } from "./lapisan";

export type GerakPeta = "dekat" | "jauh" | "utara" | "pulau";
const GERAK: [GerakPeta, string][] = [
  ["dekat", "Perbesar peta"],
  ["jauh", "Perkecil peta"],
  ["utara", "Hadapkan ke utara"],
  ["pulau", "Seluruh pulau"],
];

export interface AksiAtur {
  peta: PetaMapLibre | null;
  tingkat: () => Tingkat;
  siapDalamMs: () => number | null;
  gantiTema: () => void;
  gantiKualitas: () => void;
  gantiLapisan: () => void;
  gerakkan: (ke: GerakPeta) => void;
  sebelumUkur: () => void;
  sesudahUkur: () => void;
}

function pilihanRadio<T extends string>(nama: string, judul: string, nilai: T, isi: [T, string][], ganti: (n: T) => void): HTMLElement {
  return h(
    "fieldset",
    { class: "bagian" },
    h("legend", {}, judul),
    ...isi.map(([kunci, teks]) => {
      const radio = h("input", { type: "radio", name: nama, value: kunci, change: () => ganti(kunci) });
      radio.checked = kunci === nilai;
      return h("label", { class: "pilihan" }, radio, h("span", {}, teks));
    }),
  );
}

function pilihanBangunan(ganti: () => void): HTMLElement {
  const kotak = h("input", {
    type: "checkbox",
    name: "bangunan",
    change: () => {
      setelan.bangunan = kotak.checked;
      simpanSetelan();
      ganti();
    },
  });
  kotak.checked = setelan.bangunan;
  return h(
    "fieldset",
    { class: "bagian" },
    h("legend", {}, "Bangunan"),
    h("label", { class: "pilihan" }, kotak, h("span", {}, "Bangunan 3D saat peta didekatkan")),
    h("p", { class: "meta catatan" }, "Denahnya dari OpenStreetMap. Tingginya perkiraan, karena hampir semuanya belum diukur. Tidak tampil pada kualitas ringan."),
  );
}

function pilihanGerak(ganti: () => void): HTMLElement {
  const dilarang = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kotak = h("input", {
    type: "checkbox",
    name: "gerak",
    change: (e) => {
      setelan.gerak = (e.target as HTMLInputElement).checked;
      simpanSetelan();
      ganti();
    },
  });
  kotak.checked = setelan.gerak && !dilarang;
  kotak.disabled = dilarang;
  return h(
    "fieldset",
    { class: "bagian" },
    h("legend", {}, "Gerak di peta"),
    h("label", { class: "pilihan" }, kotak, h("span", {}, "Hujan turun dan pesawat meluncur")),
    h("p", { class: "meta catatan" }, dilarang ? "Dimatikan karena perangkat ini meminta gerak dikurangi." : "Hujan hanya tampak pada kualitas tinggi, saat prakiraannya memang hujan."),
  );
}

function namaGpu(): string {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "tidak diketahui";
}

const RUTE = [
  { center: [116.12, -8.58] as [number, number], zoom: 11, bearing: 20 },
  { center: [116.42, -8.41] as [number, number], zoom: 11.5, bearing: -30 },
  { center: [116.29, -8.87] as [number, number], zoom: 11, bearing: 10 },
];
const TUNJUKAN = "Peta akan bergerak sendiri selama pengukuran, lalu hasilnya muncul di sini.";
let hasilTerakhir = "";

async function ukur(aksi: AksiAtur): Promise<string> {
  const peta = aksi.peta!;
  const pencatat = new PencatatBingkai();
  const catat = () => (peta.isMoving() ? pencatat.catat(performance.now()) : pencatat.putus());
  aksi.sebelumUkur();
  await new Promise((selesai) => setTimeout(selesai, 300));
  peta.on("render", catat);
  const mulai = performance.now();
  for (const tujuan of [...RUTE, kameraPulau(peta)]) {
    if (document.hidden) break;
    peta.easeTo({ ...tujuan, pitch: ATURAN[aksi.tingkat()].medan3d ? 55 : 0, duration: 3000, essential: true });
    await new Promise((selesai) => setTimeout(selesai, 3000));
  }
  peta.off("render", catat);
  aksi.sesudahUkur();
  const hasil = ringkas(pencatat.sejak(mulai));
  if (document.hidden || !hasil) return "";
  const kanvas = peta.getCanvas();
  const siap = aksi.siapDalamMs();
  return [
    `Median ${hasil.median} fps, 10% paling lambat ${hasil.lambat} fps (${hasil.bingkai} bingkai)`,
    `Kualitas ${ATURAN[aksi.tingkat()].nama.toLowerCase()}, kanvas ${kanvas.width}x${kanvas.height}`,
    `Peta siap dalam ${siap === null ? "belum tercatat" : `${(siap / 1000).toFixed(1).replace(".", ",")} detik`}`,
    `GPU: ${namaGpu()}`,
  ].join("\n");
}

export function bukaAtur(aksi: AksiAtur): void {
  const teks = h("p", { id: "hasil", class: "hasil", role: "status" }, hasilTerakhir || TUNJUKAN);
  const salin = h("button", { id: "salin", type: "button", class: "tombol" }, "Salin hasil");
  salin.hidden = !hasilTerakhir;
  const mulai = h("button", { id: "mulai-ukur", type: "button", class: "tombol utama" }, "Ukur kelancaran 12 detik");
  mulai.disabled = !aksi.peta;
  mulai.addEventListener("click", async () => {
    mulai.disabled = true;
    salin.hidden = true;
    teks.textContent = "Mengukur. Jangan sentuh layar dan biarkan tab ini terbuka.";
    hasilTerakhir = await ukur(aksi);
    mulai.disabled = false;
    teks.textContent = hasilTerakhir || "Pengukuran batal karena layar tertutup atau peta tidak bergerak. Coba sekali lagi.";
    salin.hidden = !hasilTerakhir;
    salin.textContent = "Salin hasil";
  });
  salin.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${hasilTerakhir}\n${navigator.userAgent}`);
      salin.textContent = "Hasil tersalin";
    } catch {
      salin.textContent = "Gagal menyalin, tahan teks hasil untuk memilihnya";
    }
  });

  const kualitas = (): [PilihanKualitas, string][] => [
    ["otomatis", `Otomatis, kini ${ATURAN[aksi.tingkat()].nama.toLowerCase()}`],
    ["tinggi", "Tinggi, 3D paling tajam dan hujan"],
    ["sedang", "Sedang, 3D"],
    ["ringan", "Ringan, 2D"],
  ];
  const padat = h("p", { class: "meta catatan", role: "status" }, catatanLapisan(setelan.lapisan));
  ambilEl("isi-lembar").replaceChildren(
    h(
      "fieldset",
      { class: "bagian" },
      h("legend", {}, "Lapisan peta"),
      ...(Object.keys(NAMA_LAPISAN) as NamaLapisan[]).map((nama) => {
        const kotak = h("input", {
          type: "checkbox",
          name: nama,
          change: (e) => {
            setelan.lapisan[nama] = (e.target as HTMLInputElement).checked;
            simpanSetelan();
            aksi.gantiLapisan();
            padat.textContent = catatanLapisan(setelan.lapisan);
          },
        });
        kotak.checked = setelan.lapisan[nama];
        return h("label", { class: "pilihan" }, kotak, h("span", {}, NAMA_LAPISAN[nama]));
      }),
      padat,
    ),
    pilihanRadio<Tema>("tema", "Tema", setelan.tema, [["otomatis", "Otomatis, mengikuti matahari di Lombok"], ["terang", "Terang"], ["gelap", "Gelap"]], (n) => {
      setelan.tema = n;
      simpanSetelan();
      aksi.gantiTema();
    }),
    pilihanRadio<PilihanKualitas>("kualitas", "Kualitas peta", setelan.kualitas, kualitas(), (n) => {
      setelan.kualitas = n;
      simpanSetelan();
      aksi.gantiKualitas();
      document.querySelector('input[name="kualitas"][value="otomatis"] + span')!.textContent = kualitas()[0]![1];
    }),
    pilihanBangunan(aksi.gantiLapisan),
    pilihanGerak(aksi.gantiLapisan),
    h(
      "section",
      { class: "bagian" },
      h("h3", {}, "Gerakkan peta"),
      h("p", { class: "meta" }, "Bisa juga dengan jari: cubit untuk memperbesar, putar dua jari untuk mengubah arah."),
      h(
        "div",
        { class: "dua-kolom" },
        ...GERAK.map(([ke, nama]) => {
          const tombol = h("button", { type: "button", class: "tombol", click: () => aksi.gerakkan(ke) }, nama);
          tombol.disabled = !aksi.peta;
          return tombol;
        }),
      ),
    ),
    bagianLuring(),
    h("section", { class: "bagian tumpuk" }, h("h3", {}, "Kelancaran di perangkat ini"), mulai, teks, salin),
  );
}
