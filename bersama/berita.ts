import { cariLokasi, keKecamatan } from "./tempat";
import type { Berita } from "./tipe";

export interface Media {
  nama: string;
  domain: string;
  situs: string;
  rss: string[];
}

export const MEDIA: Media[] = [
  {
    nama: "ANTARA NTB",
    domain: "antaranews.com",
    situs: "https://mataram.antaranews.com/",
    rss: ["https://mataram.antaranews.com/rss/kabar-ntb.xml", "https://mataram.antaranews.com/rss/kabar-ntb-ntb.xml", "https://mataram.antaranews.com/rss/hukum-kriminal.xml"],
  },
  { nama: "Suara NTB", domain: "suarantb.com", situs: "https://suarantb.com/", rss: ["https://suarantb.com/feed/"] },
  { nama: "Radar Lombok", domain: "radarlombok.co.id", situs: "https://radarlombok.co.id/", rss: ["https://radarlombok.co.id/feed"] },
  { nama: "Inside Lombok", domain: "insidelombok.id", situs: "https://insidelombok.id/", rss: ["https://insidelombok.id/feed/"] },
  { nama: "NTB Satu", domain: "ntbsatu.com", situs: "https://ntbsatu.com/", rss: ["https://ntbsatu.com/feed/"] },
  { nama: "Talika News", domain: "talikanews.com", situs: "https://www.talikanews.com/", rss: ["https://www.talikanews.com/feed/"] },
];
export const ATRIBUSI_BERITA = MEDIA.map((m) => m.nama).join(", ");

const ENTITAS: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", amp: "&", ndash: "\u2013", mdash: "\u2014", lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d", hellip: "\u2026" };
const urai = (teks: string) =>
  teks.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (asli, desimal?: string, heksa?: string, nama?: string) => {
    if (nama) return ENTITAS[nama.toLowerCase()] ?? asli;
    const kode = desimal ? Number(desimal) : Number.parseInt(heksa!, 16);
    return kode > 31 && kode < 0x110000 ? String.fromCodePoint(kode) : " ";
  });
// Sebagian judul disandikan dua kali oleh medianya.
const polos = (xml: string) =>
  urai(urai(xml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")))
    .replace(/<[^>]+>|[\u200b\u200e\u200f\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const isiTag = (item: string, tag: string) => item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1] ?? "";

// "Mataram (Suara NTB)" di awal berita adalah tempat menulis, bukan tempat kejadian.
const tanpaTempatTulis = (teks: string) => teks.replace(/^[\p{L}\s.,]{2,40}?(?:\([^)]{2,30}\))?\s*[-\u2013\u2014]\s*/u, "");

const SEKSUAL = /cabul|perkosa|rudapaksa|asusila|pelecehan|setubuh|sodomi|kekerasan seksual|pornografi/i;
const BUNUH_DIRI = /(?:bunuh|gantung) diri/i;
const ANAK = /(?<!\p{L})(?:anak|bocah|balita|bayi|siswa|siswi|pelajar|santri|santriwati|murid|remaja)(?!\p{L})/iu;
const KORBAN = /korban|tewas|meninggal|mayat|jasad|aniaya|rundung|bully|hilang|tenggelam|bunuh|kekerasan|culik|dibuang|hanyut|terseret|siksa|KDRT|luka/i;
const KEJAHATAN = /curi|curanmor|maling|rampok|begal|narkoba|narkotika|sabu|tangkap|bekuk|ringkus|bunuh|aniaya|tersangka|geledah/i;

export const perluDilindungi = (teks: string) => SEKSUAL.test(teks) || BUNUH_DIRI.test(teks) || (ANAK.test(teks) && KORBAN.test(teks));

const TERKAIT_LOMBOK = /(?<!\p{L})(?:Lombok|NTB|Nusa Tenggara Barat|Sasak)(?!\p{L})/u;
const JAM_MS = 3_600_000;

export function uraiRss(xml: string, media: Media, kini = Date.now()): Berita[] {
  const item = xml.match(/<item[\s>][\s\S]*?<\/item>/g);
  if (!item) throw new Error("tidak ada berita di RSS");
  return item.flatMap((isi) => {
    const judul = polos(isiTag(isi, "title"));
    const waktu = Date.parse(polos(isiTag(isi, "pubDate")));
    const alamat = URL.parse(polos(isiTag(isi, "link")));
    if (!judul || !alamat || alamat.protocol !== "https:" || !`.${alamat.hostname}`.endsWith(`.${media.domain}`) || Number.isNaN(waktu) || waktu > kini + JAM_MS) return [];
    const uraian = tanpaTempatTulis(polos(isiTag(isi, "description")));
    const kategori = [...isi.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map((k) => polos(k[1]!));
    const { lokasi, luar } = cariLokasi(judul, uraian, kategori);
    if (luar || (!lokasi && !TERKAIT_LOMBOK.test(judul))) return [];
    const teks = `${judul} ${uraian}`;
    const dilindungi = perluDilindungi(teks);
    return {
      judul,
      media: media.nama,
      waktu: new Date(waktu).toISOString(),
      tautan: alamat.href,
      lokasi: dilindungi || !lokasi ? null : KEJAHATAN.test(teks) ? keKecamatan(lokasi) : lokasi,
      dilindungi,
      lain: [],
    };
  });
}

const KATA_SAMBUNG = new Set(["yang", "untuk", "dari", "dengan", "pada", "dalam", "akan", "atau", "oleh", "saat", "jadi", "agar", "usai", "hingga", "sampai", "karena", "para", "bagi", "lombok"]);
const kataPenting = (judul: string) => new Set((judul.toLowerCase().match(/[\p{L}\d.,]+/gu) ?? []).map((k) => k.replace(/^[.,]+|[.,]+$/g, "")).filter((k) => (k.length > 3 || /\d/.test(k) || ["ntb", "pln"].includes(k)) && !KATA_SAMBUNG.has(k)));
const angka = (kata: Set<string>) => [...kata].filter((k) => /\d/.test(k) && !/^20\d\d$/.test(k));
const BATAS_MIRIP = 0.6;
const JARAK_MIRIP_MS = 48 * JAM_MS;

function mirip(a: Set<string>, b: Set<string>): boolean {
  const sama = [...a].filter((k) => b.has(k)).length;
  if (sama < 4 || sama / Math.min(a.size, b.size) < BATAS_MIRIP) return false;
  // Judul yang sama dengan angka berbeda biasanya kejadian berbeda, contohnya dua gempa.
  const [angkaA, angkaB] = [angka(a), angka(b)];
  return !angkaA.length || !angkaB.length || angkaA.some((k) => angkaB.includes(k));
}

// Berita paling awal menjadi yang utama, sisanya menjadi tautan tambahan.
export function gabungMirip(daftar: Berita[]): Berita[] {
  const hasil: { berita: Berita; kata: Set<string> }[] = [];
  for (const b of daftar.toSorted((x, y) => x.waktu.localeCompare(y.waktu))) {
    const kata = kataPenting(b.judul);
    const kembar = hasil.find((h) => Date.parse(b.waktu) - Date.parse(h.berita.waktu) < JARAK_MIRIP_MS && mirip(kata, h.kata));
    if (!kembar) {
      hasil.push({ berita: { ...b, lain: [...b.lain] }, kata });
      continue;
    }
    const utama = kembar.berita;
    if (utama.tautan !== b.tautan && utama.media !== b.media && !utama.lain.some((l) => l.media === b.media)) utama.lain.push({ media: b.media, tautan: b.tautan });
    utama.dilindungi ||= b.dilindungi;
    utama.lokasi = utama.dilindungi ? null : (utama.lokasi ?? b.lokasi);
  }
  return hasil.map((h) => h.berita).reverse();
}
