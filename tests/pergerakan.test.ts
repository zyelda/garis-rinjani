import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Arsip, type Ambil } from "../worker/arsip";
import { JATAH_CITRA, JATAH_CITRA_HARI, JATAH_UBIN, Pergerakan } from "../worker/pergerakan";
import { basisData } from "./basis";
import { ubinContoh } from "./ubin-contoh";

const MENIT = 60_000;
beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-27T04:30:00Z") }));
afterEach(() => void vi.useRealTimers());

function buat() {
  const sql = basisData();
  const arsip = new Arsip(sql);
  return { sql, arsip, gerak: new Pergerakan(sql, arsip) };
}
const catatan = (jawab: (url: string) => Response) => {
  const diminta: string[] = [];
  const ambil: Ambil = async (url) => {
    diminta.push(url);
    return jawab(url);
  };
  return { ambil, diminta };
};

const rss = (judul: string, tautan: string) => new Response(`<rss><item><title>${judul}</title><link>${tautan}</link><pubDate>Sun, 27 Dec 2026 04:00:00 +0000</pubDate></item></rss>`);
const isiBerita = (arsip: Arsip) => JSON.parse(arsip.salinan("berita"));

it("tetap menyajikan berita saat sebagian media gagal, dan tidak meminta ulang sebelum waktunya", async () => {
  const { arsip, gerak } = buat();
  const { ambil, diminta } = catatan((url) => (url.includes("suarantb") ? rss("Banjir di Sekotong", "https://suarantb.com/a") : new Response("", { status: 403 })));
  expect(isiBerita(arsip)).toMatchObject({ status: "gagal", data: [] });
  await gerak.catat(ambil);
  expect(diminta).toHaveLength(8);
  expect(isiBerita(arsip)).toMatchObject({ status: "terbaru", data: [{ judul: "Banjir di Sekotong", lokasi: { nama: "Sekotong" } }] });
  await gerak.catat(ambil);
  expect(diminta).toHaveLength(8);
  vi.setSystemTime(Date.now() + 26 * MENIT);
  await gerak.catat(ambil);
  expect(diminta).toHaveLength(16);
  vi.setSystemTime(Date.now() + 4 * 24 * 60 * MENIT);
  await gerak.catat(async () => new Response("", { status: 500 }));
  expect(isiBerita(arsip)).toMatchObject({ status: "terlambat" });
});

it("mencabut pin untuk semua orang setelah tiga laporan, dan menolak tautan yang tidak dikenal", async () => {
  const { arsip, gerak } = buat();
  await gerak.catat(async (url) =>
    url.includes("suarantb") ? rss("Banjir besar rendam puluhan rumah warga Sekotong", "https://suarantb.com/a") : url.includes("insidelombok") ? rss("Puluhan rumah warga Sekotong terendam banjir besar", "https://insidelombok.id/b") : new Response("", { status: 500 }),
  );
  const [berita] = isiBerita(arsip).data;
  expect(berita.lain).toHaveLength(1);
  expect(gerak.lapor("https://suarantb.com/tidak-ada")).toBe(false);
  for (let i = 0; i < 2; i++) expect(gerak.lapor(berita.tautan)).toBe(true);
  expect(isiBerita(arsip).data[0].lokasi).not.toBeNull();
  gerak.lapor(berita.tautan);
  expect(isiBerita(arsip).data[0]).toMatchObject({ judul: berita.judul, lokasi: null });
  for (let i = 0; i < 40; i++) gerak.lapor(berita.tautan);
  expect(gerak.laporan()).toEqual([{ tautan: berita.tautan, jumlah: 30 }]);
});

const papan = (arrdep: "A" | "D", nomor: string, jadwal = "2026-12-27 14:00:00") => Response.json({ data: [{ arrdep, flightno: nomor, fromto: "CGK", fromtolocation: "Jakarta", schedule: jadwal, flightstat: "On Scheduled" }] });

it("mengambil papan bandara sekali untuk semua pengunjung, paling cepat lima menit sekali", async () => {
  const { gerak } = buat();
  const { ambil, diminta } = catatan((url) => (url.includes("international") ? new Response("", { status: 500 }) : url.includes("/arr/") ? papan("A", "GA-430") : papan("D", "GA-431", "2026-12-27 14:40:00")));
  const [satu, dua] = await Promise.all([gerak.penerbangan(ambil), gerak.penerbangan(ambil)]);
  expect(diminta).toHaveLength(4);
  expect(satu).toMatchObject({ status: "terbaru", data: [{ nomor: "GA-430", arah: "datang" }, { nomor: "GA-431", arah: "berangkat" }] });
  expect(dua.data).toHaveLength(2);
  vi.setSystemTime(Date.now() + 4 * MENIT);
  await gerak.penerbangan(ambil);
  expect(diminta).toHaveLength(4);
  vi.setSystemTime(Date.now() + 2 * MENIT);
  await gerak.penerbangan(ambil);
  expect(diminta).toHaveLength(8);
});

it("menahan permintaan ke bandara setelah gagal, tanpa mengarang jadwal", async () => {
  const { gerak } = buat();
  const { ambil, diminta } = catatan(() => new Response("", { status: 429 }));
  expect(await gerak.penerbangan(ambil)).toMatchObject({ status: "gagal", data: [] });
  await gerak.penerbangan(ambil);
  expect(diminta).toHaveLength(4);
  vi.setSystemTime(Date.now() + 3 * MENIT);
  await gerak.penerbangan(ambil);
  expect(diminta).toHaveLength(8);
});

const ubin = () => new Response(ubinContoh([{ tingkat: 0.2 }, { tingkat: 1 }]), { headers: { expires: new Date(Date.now() + MENIT).toUTCString() } });

it("menahan ubin lalu lintas hanya sampai batas dari TomTom", async () => {
  const { gerak } = buat();
  const { ambil, diminta } = catatan(ubin);
  await Promise.all([gerak.ubinLalin(ambil, "K", 12, 3369, 2146), gerak.ubinLalin(ambil, "K", 12, 3369, 2146)]);
  expect(diminta).toHaveLength(1);
  expect(gerak.terpakai()).toBe(1);
  vi.setSystemTime(Date.now() + 61_000);
  await gerak.ubinLalin(ambil, "K", 12, 3369, 2146);
  expect(diminta).toHaveLength(2);
  expect(await gerak.ringkasanLalin(ambil, "K")).toMatchObject({ status: "terbaru", alasan: null, data: [{ kota: "Mataram", macet: 1, ruas: 2 }, { kota: "Praya" }, { kota: "Selong" }] });
});

it("berhenti sebelum jatah TomTom habis, dan mulai lagi bulan berikutnya", async () => {
  const { sql, gerak } = buat();
  const { ambil, diminta } = catatan(ubin);
  sql.exec("INSERT INTO jatah VALUES ('2026-12', ?)", JATAH_UBIN);
  expect(await gerak.ubinLalin(ambil, "K", 12, 3369, 2146)).toEqual({ alasan: "jatah" });
  expect(diminta).toHaveLength(0);
  expect(await gerak.ringkasanLalin(ambil, "K")).toMatchObject({ status: "gagal", alasan: "jatah", data: [] });
  vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
  expect(await gerak.ubinLalin(ambil, "K", 12, 3369, 2146)).toHaveProperty("isi");
});

it("menolak ubin di luar Lombok, tanpa key, dan saat TomTom gagal", async () => {
  const { gerak } = buat();
  const { ambil, diminta } = catatan(() => new Response("", { status: 403 }));
  expect(await gerak.ubinLalin(ambil, "K", 12, 3263, 2118)).toEqual({ alasan: "gagal" });
  expect(await gerak.ubinLalin(ambil, undefined, 12, 3369, 2146)).toEqual({ alasan: "gagal" });
  expect(diminta).toHaveLength(0);
  expect(await gerak.ubinLalin(ambil, "K", 12, 3369, 2146)).toEqual({ alasan: "gagal" });
  expect(await gerak.ubinLalin(async () => Promise.reject(new Error("putus")), "K", 12, 3369, 2146)).toEqual({ alasan: "gagal" });
});

it("mencatat lalu lintas hanya di jam sibuk WITA", async () => {
  const { gerak } = buat();
  const { ambil, diminta } = catatan(ubin);
  vi.setSystemTime(new Date("2026-12-27T06:30:00Z"));
  expect(await gerak.ujiJamSibuk(ambil, "K")).toEqual([]);
  expect(diminta).toHaveLength(0);
  vi.setSystemTime(new Date("2026-12-27T23:15:00Z"));
  expect(await gerak.ujiJamSibuk(ambil, "K")).toHaveLength(3);
});

it("citra dekat punya jatah harian dan bulanan sendiri, dan ikut berhenti saat jatah ubin habis", async () => {
  const { sql, gerak } = buat();
  const { ambil, diminta } = catatan(() => new Response(new Uint8Array([255, 216]), { headers: { "content-type": "image/jpeg", "cache-control": "max-age=600" } }));
  const minta = () => gerak.ubinCitra(ambil, "KUNCI-TES", 16, 53906, 34344);
  expect(await minta()).toMatchObject({ sampai: Date.now() + 600_000 });
  sql.exec("UPDATE jatah SET jumlah = ? WHERE bulan = 'citra 2026-12-27'", JATAH_CITRA_HARI);
  expect(await minta()).toEqual({ alasan: "jatah" });
  vi.setSystemTime(Date.now() + 24 * 60 * MENIT);
  expect(await minta()).toMatchObject({ isi: expect.anything() });
  sql.exec("UPDATE jatah SET jumlah = ? WHERE bulan = 'citra 2026-12'", JATAH_CITRA);
  expect(await minta()).toEqual({ alasan: "jatah" });
  vi.setSystemTime(new Date("2027-01-02T00:00:00Z"));
  sql.exec("INSERT INTO jatah VALUES ('2027-01', ?)", JATAH_UBIN);
  expect(await minta()).toEqual({ alasan: "jatah" });
  expect(diminta).toHaveLength(2);
});

it("citra dekat menolak luar Lombok, tanpa key, dan jawaban yang bukan gambar", async () => {
  const { gerak } = buat();
  const { ambil, diminta } = catatan(() => Response.json({ galat: "contoh" }));
  expect(await gerak.ubinCitra(ambil, "KUNCI-TES", 16, 1, 1)).toEqual({ alasan: "gagal" });
  expect(await gerak.ubinCitra(ambil, undefined, 16, 53906, 34344)).toEqual({ alasan: "gagal" });
  expect(diminta).toHaveLength(0);
  expect(await gerak.ubinCitra(ambil, "KUNCI-TES", 16, 53906, 34344)).toEqual({ alasan: "gagal" });
});
