import daftarKecamatan from "./kecamatan.json";
import { diDalam, jarakKm } from "./geo";
import type { Gempa, Kecamatan, Langkah, Peringatan, Titik } from "./tipe";

export const KECAMATAN = daftarKecamatan as Kecamatan[];
export const ATRIBUSI_BMKG = "BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)";
export const ALAMAT = {
  gempa: "https://www.bmkg.go.id/publik/gempa",
  dirasakan: "https://www.bmkg.go.id/publik/gempa/dirasakan",
  peringatan: "https://www.bmkg.go.id/alerts/nowcast/id",
  cuaca: (desa: string) => `https://www.bmkg.go.id/publik/cuaca/${desa}`,
};
export const JEDA_BMKG_MS = 1300;

const TENGAH_LOMBOK: Titik = [116.32, -8.58];

const angka = (nilai: unknown): number | null => {
  const n = typeof nilai === "string" ? Number.parseFloat(nilai) : nilai;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const teks = (nilai: unknown): string | null => (typeof nilai === "string" && nilai.trim() ? nilai.trim() : null);

export function uraiGempa(isi: unknown): Gempa[] {
  const gempa = (isi as { Infogempa?: { gempa?: unknown } })?.Infogempa?.gempa;
  if (!gempa) throw new Error("bentuk data gempa BMKG berubah");
  return (Array.isArray(gempa) ? gempa : [gempa]).flatMap((g: Record<string, unknown>) => {
    const waktu = Date.parse(String(g.DateTime));
    const [lintang, bujur] = String(g.Coordinates).split(",").map(Number);
    const magnitudo = angka(g.Magnitude);
    if (Number.isNaN(waktu) || !Number.isFinite(lintang) || !Number.isFinite(bujur) || magnitudo === null) return [];
    return {
      waktu: new Date(waktu).toISOString(),
      bujur: bujur!,
      lintang: lintang!,
      magnitudo,
      kedalamanKm: angka(g.Kedalaman),
      wilayah: teks(g.Wilayah) ?? "Lokasi tidak disebutkan BMKG",
      dirasakan: teks(g.Dirasakan),
      potensi: teks(g.Potensi),
      jarakKm: Math.round(jarakKm(TENGAH_LOMBOK, [bujur!, lintang!])),
    };
  });
}

// Gempa terbaru sering juga ada di daftar dirasakan, dengan isian yang sedikit berbeda.
export function gabungGempa(...daftar: Gempa[][]): Gempa[] {
  const unik = new Map<string, Gempa>();
  for (const g of daftar.flat()) {
    const kunci = `${g.waktu} ${g.bujur} ${g.lintang}`;
    const lama = unik.get(kunci);
    unik.set(kunci, lama ? { ...lama, potensi: lama.potensi ?? g.potensi, dirasakan: lama.dirasakan ?? g.dirasakan } : g);
  }
  return [...unik.values()].sort((a, b) => b.waktu.localeCompare(a.waktu));
}

const ENTITAS: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
const bersih = (xml: string) =>
  xml
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")
    .replace(/&(lt|gt|quot|apos|amp);/g, (_, nama: string) => ENTITAS[nama]!)
    .trim();
// Worker tidak punya DOMParser, jadi elemen diambil dengan pola.
const elemen = (xml: string, nama: string) => {
  const cocok = xml.match(new RegExp(`<(?:cap:)?${nama}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:cap:)?${nama}>`));
  return cocok ? bersih(cocok[1]!) : "";
};

export function tautanPeringatanNtb(rss: string): string[] {
  if (!rss.includes("<rss") && !rss.includes("<channel")) throw new Error("bentuk RSS peringatan BMKG berubah");
  return rss
    .split("<item>")
    .slice(1)
    .filter((butir) => /Nusa Tenggara Barat/i.test(elemen(butir, "title")))
    .map((butir) => elemen(butir, "link"))
    .filter((tautan) => tautan.startsWith("https://www.bmkg.go.id/alerts/"));
}

const rapat = (nama: string) => nama.toLowerCase().replace(/[^a-z]/g, "");

function kecamatanDisebut(uraian: string, poligon: Titik[][]): string[] {
  const disebut = new Set(
    uraian
      .split(/[,.;\n]|\sdan\s/)
      .map((bagian) => rapat(bagian.replace(/^.*\b(?:di|ke|wilayah|kecamatan)\s+/i, ""))),
  );
  return KECAMATAN.filter((k) => disebut.has(rapat(k.nama)) || poligon.some((c) => diDalam([k.lon, k.lat], c))).map((k) => k.kode);
}

export function uraiPeringatan(xml: string, tautan: string): Peringatan | null {
  const id = elemen(xml, "identifier");
  const berlaku = Date.parse(elemen(xml, "effective") || elemen(xml, "sent"));
  const habis = Date.parse(elemen(xml, "expires"));
  if (!id || Number.isNaN(berlaku) || Number.isNaN(habis)) throw new Error("bentuk peringatan BMKG berubah");
  if (elemen(xml, "msgType") === "Cancel" || elemen(xml, "status") !== "Actual") return null;
  const poligon = [...xml.matchAll(/<(?:cap:)?polygon>([^<]+)</g)].map((m) =>
    m[1]!
      .trim()
      .split(/\s+/)
      .map((pasangan): Titik => {
        const [lat, lon] = pasangan.split(",").map(Number);
        return [lon!, lat!];
      })
      .filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat)),
  );
  const uraian = elemen(xml, "description");
  return {
    id,
    judul: elemen(xml, "headline"),
    kejadian: elemen(xml, "event"),
    keparahan: elemen(xml, "severity"),
    berlaku: new Date(berlaku).toISOString(),
    habis: new Date(habis).toISOString(),
    uraian,
    tautan,
    kecamatan: kecamatanDisebut(uraian, poligon),
    poligon: poligon.filter((c) => c.length >= 4),
  };
}

export function uraiPrakiraan(isi: unknown): { analisis: string | null; langkah: Langkah[] } {
  const cuaca = (isi as { data?: { cuaca?: unknown[][] }[] })?.data?.[0]?.cuaca;
  if (!Array.isArray(cuaca)) throw new Error("bentuk prakiraan BMKG berubah");
  const mentah = cuaca.flat() as Record<string, unknown>[];
  const langkah = mentah.flatMap((s): Langkah[] => {
    const waktu = Date.parse(String(s.datetime));
    if (Number.isNaN(waktu)) return [];
    return [[waktu, angka(s.t), angka(s.weather), teks(s.weather_desc) ?? "", angka(s.hu), angka(s.ws), teks(s.wd), angka(s.tcc)]];
  });
  const analisis = teks(mentah[0]?.analysis_date);
  return { analisis: analisis ? new Date(`${analisis.replace(/Z$/, "")}Z`).toISOString() : null, langkah: langkah.sort((a, b) => a[0] - b[0]) };
}
