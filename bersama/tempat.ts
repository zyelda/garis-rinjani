import daftarDesa from "../public/data/desa.json";
import { KECAMATAN } from "./bmkg";
import type { LokasiBerita, TingkatLokasi } from "./tipe";

type Desa = [nama: string, kecamatan: string, lon: number, lat: number];

const kecamatan = (nama: string) => KECAMATAN.find((k) => k.nama === nama)!;
const dariKecamatan = (nama: string): LokasiBerita => {
  const k = kecamatan(nama);
  return { id: k.kode, nama: k.nama, tingkat: "kecamatan", kode: k.kode, lon: k.lon, lat: k.lat };
};
const dariDesa = ([nama, kode, lon, lat]: Desa): LokasiBerita => ({ id: `${kode}-${nama}`, nama, tingkat: "desa", kode, lon, lat });
const desa = (nama: string, namaKecamatan: string) => dariDesa((daftarDesa as Desa[]).find((d) => d[0] === nama && d[1] === kecamatan(namaKecamatan).kode)!);

function dariKabupaten(nama: string): LokasiBerita {
  const anggota = KECAMATAN.filter((k) => k.kabupaten === nama);
  const rata = (nilai: number[]) => Number((nilai.reduce((a, b) => a + b, 0) / nilai.length).toFixed(4));
  return { id: nama, nama, tingkat: "kabupaten", kode: null, lon: rata(anggota.map((k) => k.lon)), lat: rata(anggota.map((k) => k.lat)) };
}

interface Kata {
  sebutan: string[];
  lokasi: LokasiBerita;
  // Nama yang juga kata biasa atau ada di tempat lain, jadi butuh kata pengantar seperti "Kecamatan" atau "di".
  perluPengantar?: boolean;
  // Harus ada di kalimat yang sama supaya nama ganda tidak salah pulau.
  perluKonteks?: RegExp;
}

const KABUPATEN: Kata[] = [
  { sebutan: ["Lombok Barat", "Lobar"], lokasi: dariKabupaten("Lombok Barat") },
  { sebutan: ["Lombok Tengah", "Loteng"], lokasi: dariKabupaten("Lombok Tengah") },
  { sebutan: ["Lombok Timur", "Lotim"], lokasi: dariKabupaten("Lombok Timur") },
  { sebutan: ["Lombok Utara", "KLU"], lokasi: dariKabupaten("Lombok Utara") },
  { sebutan: ["Kota Mataram", "Mataram"], lokasi: { ...dariKabupaten("Kota Mataram"), lon: kecamatan("Mataram").lon, lat: kecamatan("Mataram").lat } },
];

const EJAAN_LAIN: Record<string, string[]> = {
  "Batu Layar": ["Batulayar"],
  Gunungsari: ["Gunung Sari"],
  Suwela: ["Suela"],
  "Labuhan Haji": ["Labuan Haji"],
  Cakranegara: ["Cakra"],
};
const KATA_BIASA = ["Lembar", "Pemenang", "Tanjung", "Kediri", "Gangga", "Kuripan"];
const BANDARA: LokasiBerita = { id: "bandara", nama: "Bandara Lombok", tingkat: "desa", kode: kecamatan("Pujut").kode, lon: 116.2767, lat: -8.7573 };
const RINJANI: LokasiBerita = { id: "rinjani", nama: "Gunung Rinjani", tingkat: "kabupaten", kode: null, lon: 116.4575, lat: -8.4115 };
// Mandalika di berita hampir selalu kawasan wisata di Pujut, padahal Kota Mataram juga punya kelurahan bernama sama.
const MANDALIKA: LokasiBerita = { ...dariKecamatan("Pujut"), id: "mandalika", nama: "Mandalika, Pujut", lon: 116.303, lat: -8.893 };
const SEKITAR_KUTA = /Lombok|Loteng|Mandalika|Pujut|Praya|Selong Belanak/;
// "Rinjani" juga dipakai di nama operasi polisi dan semboyan daerah.
const SEKITAR_GUNUNG = /Gunung Rinjani|TNGR|pendaki|Segara Anak|Sembalun|Senaru|Torean|kawah|lereng/i;

const KAWASAN: Kata[] = [
  { sebutan: ["Mandalika"], lokasi: MANDALIKA },
  { sebutan: ["Kuta"], lokasi: desa("Kuta", "Pujut"), perluKonteks: SEKITAR_KUTA },
  { sebutan: ["Bizam", "BIZAM", "Bandara Lombok", "Bandara Internasional Lombok", "Bandara Internasional Zainuddin Abdul Madjid", "Bandara Zainuddin Abdul Madjid"], lokasi: BANDARA },
  { sebutan: ["Rinjani", "TNGR", "Segara Anak"], lokasi: RINJANI, perluKonteks: SEKITAR_GUNUNG },
  { sebutan: ["Pelabuhan Kayangan"], lokasi: desa("Labuhan Lombok", "Pringgabaya") },
  { sebutan: ["Pelabuhan Lembar"], lokasi: desa("Lembar", "Lembar") },
  { sebutan: ["Pelabuhan Gili Mas", "Gili Mas"], lokasi: desa("Labuan Tereng", "Lembar") },
  { sebutan: ["Gili Trawangan", "Gili Air", "Gili Meno", "Gili Indah", "Gili Tramena", "Tiga Gili"], lokasi: { ...desa("Gili Indah", "Pemenang"), nama: "Tiga Gili" } },
  { sebutan: ["Pelabuhan Bangsal"], lokasi: dariKecamatan("Pemenang") },
  { sebutan: ["Senggigi"], lokasi: desa("Senggigi", "Batu Layar") },
  { sebutan: ["Selong Belanak"], lokasi: desa("Selong Belanak", "Praya Barat") },
  { sebutan: ["Sembalun Lawang"], lokasi: desa("Sembalun Lawang", "Sembalun") },
  { sebutan: ["Senaru"], lokasi: desa("Senaru", "Bayan") },
  { sebutan: ["Tanjung Aan"], lokasi: dariKecamatan("Pujut") },
  { sebutan: ["Tanjung Ringgit", "Pantai Pink", "Ekas"], lokasi: dariKecamatan("Jerowaru") },
  { sebutan: ["Gili Gede", "Gili Nanggu"], lokasi: dariKecamatan("Sekotong") },
];

const DAFTAR: Kata[] = [
  ...KABUPATEN,
  ...KAWASAN,
  // Nama kecamatan Mataram sama dengan kotanya, jadi yang dipakai kotanya.
  ...KECAMATAN.filter((k) => k.nama !== "Mataram").map((k) => ({ sebutan: [k.nama, ...(EJAAN_LAIN[k.nama] ?? [])], lokasi: dariKecamatan(k.nama), perluPengantar: KATA_BIASA.includes(k.nama) })),
];

const kunci = (nama: string) => nama.replace(/\s+/g, " ");
const KAMUS = new Map(DAFTAR.flatMap((k) => k.sebutan.map((s) => [s, k] as const)));
const DESA = new Map<string, Desa[]>();
for (const d of daftarDesa as Desa[]) DESA.set(d[0], [...(DESA.get(d[0]) ?? []), d]);
const urutPanjang = (nama: Iterable<string>) => [...nama].sort((a, b) => b.length - a.length).map((n) => n.replaceAll(" ", "\\s+")).join("|");
// Nama terpanjang didahulukan, supaya "Selong Belanak" tidak terbaca sebagai Kecamatan Selong.
const SEMUA_NAMA = new RegExp(`(?<!\\p{L})(?:${urutPanjang(new Set([...KAMUS.keys(), ...DESA.keys()]))})(?!\\p{L})`, "gu");

const PENGANTAR = /(?:Kec(?:amatan|\.)|Camat|Polsek|Puskesmas|Pasar|RSUD|Pelabuhan|warga|di|ke|dari)\s+$/i;
const PENGANTAR_DESA = /(?:Desa|Kelurahan|Lurah|Kades|Pantai|Dusun)\s+$/i;
// Wilayah kerja lembaga ini seluruh NTB atau beberapa kabupaten, jadi "Mataram" di namanya bukan tempat kejadian.
const LEMBAGA_LUAS = /(?:Kejari|Kejaksaan Negeri|PN|Pengadilan(?:\s+(?:Negeri|Tipikor|Agama|Tinggi))?|PTUN|Imigrasi|SAR|Basarnas|BBPOM)\s+$/;
const LUAR_LOMBOK = /(?<!\p{L})(?:Sumbawa|Bima|Dompu|KSB|Taliwang|Bali|Denpasar|Badung|Jakarta|Surabaya|Banten|Kupang|NTT|Labuan Bajo|Golo Mori)(?!\p{L})/iu;
const TINGKAT: TingkatLokasi[] = ["desa", "kecamatan", "kabupaten"];

const kabupatenDari = (l: LokasiBerita) => (l.kode ? KECAMATAN.find((k) => k.kode === l.kode)!.kabupaten : l.tingkat === "kabupaten" && l.id !== "rinjani" ? l.id : null);

function pilihDesa(nama: string, konteks: string): LokasiBerita | null {
  const calon = DESA.get(nama) ?? [];
  if (calon.length < 2) return calon[0] && !LUAR_LOMBOK.test(konteks) ? dariDesa(calon[0]) : null;
  // Beberapa desa bernama sama. Dipakai hanya kalau kecamatan atau kabupatennya ikut disebut.
  const cocok = calon.filter((d) => {
    const k = KECAMATAN.find((c) => c.kode === d[1])!;
    return konteks.includes(k.kabupaten) || konteks.includes(`Kecamatan ${k.nama}`);
  });
  return cocok.length === 1 ? dariDesa(cocok[0]!) : null;
}

function temukan(teks: string, konteks: string): LokasiBerita[] {
  return [...teks.matchAll(SEMUA_NAMA)].flatMap((cocok) => {
    const nama = kunci(cocok[0]);
    const awalan = teks.slice(0, cocok.index);
    const akhiran = teks.slice(cocok.index + cocok[0].length);
    const kata = KAMUS.get(nama);
    if (kata?.perluKonteks && !kata.perluKonteks.test(konteks)) return [];
    if (PENGANTAR_DESA.test(awalan) && DESA.has(nama)) return pilihDesa(nama, konteks) ?? [];
    if (!kata) return [];
    // "di Tanjung Karang" adalah nama lain, bukan Kecamatan Tanjung.
    if (kata.perluPengantar && (!PENGANTAR.test(awalan) || /^\s+\p{Lu}/u.test(akhiran))) return [];
    if (nama === "Mataram" && LEMBAGA_LUAS.test(awalan)) return [];
    return kata.lokasi;
  });
}

function pilih(daftar: LokasiBerita[]): LokasiBerita | null {
  const teliti = TINGKAT.map((t) => daftar.filter((l) => l.tingkat === t)).find((d) => d.length);
  // Dua kabupaten sekaligus berarti tidak ada satu tempat yang bisa ditunjuk.
  if (!teliti || new Set(teliti.map(kabupatenDari)).size > 1) return null;
  return teliti[0]!;
}

const KATEGORI = new Map(["Lombok Barat", "Lombok Tengah", "Lombok Timur", "Lombok Utara"].map((n) => [n.toLowerCase(), n]));

export interface HasilLokasi {
  lokasi: LokasiBerita | null;
  // Berita tentang tempat di luar Lombok.
  luar: boolean;
}

export function cariLokasi(judul: string, uraian: string, kategori: string[] = []): HasilLokasi {
  const dariKategori = [...new Set(kategori.flatMap((k) => KATEGORI.get(k.toLowerCase()) ?? []))];
  const konteks = [judul, uraian, ...dariKategori].join(" ");
  const diJudul = temukan(judul, konteks);
  const utama = pilih(diJudul);
  const luarJudul = LUAR_LOMBOK.test([judul, ...kategori].join(" "));
  if (!diJudul.length && !dariKategori.length && (luarJudul || (LUAR_LOMBOK.test(uraian) && !/Lombok/.test(judul)))) return { lokasi: null, luar: true };
  if (luarJudul || (utama && utama.tingkat !== "kabupaten") || (diJudul.length && !utama)) return { lokasi: luarJudul ? null : utama, luar: false };
  const diUraian = pilih(temukan(uraian, konteks));
  const searah = diUraian && (!utama || kabupatenDari(diUraian) === kabupatenDari(utama)) ? diUraian : null;
  // Berita tentang seluruh NTB sering menyebut Mataram hanya sebagai kota kantornya.
  if (!utama && /(?<!\p{L})(?:NTB|Nusa Tenggara Barat)(?!\p{L})/u.test(judul) && searah?.tingkat === "kabupaten") return { lokasi: null, luar: false };
  const kabupaten = dariKategori.length === 1 ? KABUPATEN.find((k) => k.lokasi.id === dariKategori[0])!.lokasi : null;
  return { lokasi: (searah?.tingkat !== "kabupaten" ? searah : null) ?? utama ?? kabupaten ?? searah, luar: false };
}

export const keKecamatan = (l: LokasiBerita): LokasiBerita => (l.tingkat === "desa" && l.kode && l.id !== "bandara" ? dariKecamatan(KECAMATAN.find((k) => k.kode === l.kode)!.nama) : l);
