import { expect, test, type Locator, type Page } from "@playwright/test";
import { buka, bukaMenu, kontrolKecil, lebar, petaDiam, pikselWarna, pilihMode, potret, tanpaGalat, tanpaGalatKode, tanpaLuberan, tungguDiam } from "./alat";
import { KINI, KOSONG, LENGKAP, berita, pasangContoh, pesawat } from "./contoh";

test.use({ serviceWorkers: "block" });

const isiLembar = (halaman: Page) => halaman.locator("#isi-lembar");
const MACET: [number, number, number] = [255, 107, 87];
const PADAT: [number, number, number] = [242, 193, 78];
const kemudian = (detik: number) => new Date(KINI.getTime() + detik * 1000);

async function tutupMenu(halaman: Page): Promise<void> {
  await halaman.locator("#buka-menu").click();
  await expect(halaman.locator("#lembar")).toBeHidden();
  await tungguDiam(halaman, 800);
}

// Peta digeser sedikit supaya pandangannya tetap di titik itu setelah lembar ditutup, lalu tengah peta diketuk.
async function ketukTengah(halaman: Page, geser: [number, number] = [0, 0]): Promise<void> {
  const peta = (await halaman.locator("#wadah-peta").boundingBox())!;
  const lembar = (await halaman.locator("#lembar").boundingBox())!;
  if (lebar()) await halaman.mouse.move(lembar.x / 2, peta.height / 2);
  else await halaman.mouse.move(peta.width / 2, (lembar.y + lembar.height + peta.height) / 2);
  await halaman.mouse.wheel(0, -40);
  await tungguDiam(halaman, 700);
  await halaman.keyboard.press("Escape");
  await halaman.keyboard.press("Escape");
  await expect(halaman.locator("#lembar")).toBeHidden();
  await tungguDiam(halaman);
  await halaman.mouse.click(peta.width / 2 + geser[0], peta.height / 2 + geser[1]);
}

// Isi Menu disusun ulang tiap data tiba, jadi elemennya bisa berganti di tengah guliran.
async function gulirKe(sasaran: Locator): Promise<void> {
  await expect(async () => {
    await sasaran.scrollIntoViewIfNeeded({ timeout: 1000 });
    await expect(sasaran).toBeInViewport({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
}

test("lalu lintas tergambar untuk saat ini, diringkas per kota, dan disembunyikan di jam lain", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ubin: string[] = [];
  page.on("request", (r) => /\/api\/lalin\/\d/.test(r.url()) && ubin.push(r.url()));
  await buka(page);
  await expect.poll(() => pikselWarna(page, MACET), { timeout: 15_000 }).toBeGreaterThan(20);
  // Garis padat lebih tipis, jadi piksel berwarna penuhnya sedikit. Tanpa lapisan ini jumlahnya nol.
  expect(await pikselWarna(page, PADAT)).toBeGreaterThan(5);
  await bukaMenu(page);
  const isi = isiLembar(page);
  const kota = isi.locator("#isi-lalin");
  await expect(kota).toContainText("17 ruas: 1 macet, 2 padat, 3 ramai, 10 lancar, 1 ditutup");
  await expect(kota).toContainText("7 ruas: 7 lancar");
  await expect(kota).toContainText("Belum ada data");
  await expect(isi).toContainText("Pengamatan TomTom, diambil 12.28 WITA");
  await expect(isi.locator(".legenda-lalin li")).toHaveCount(5);
  await kota.scrollIntoViewIfNeeded();
  await potret(page, "lalin-menu");

  await page.locator("#penggeser").fill("540");
  await expect(isi).toContainText("Lalu lintas hanya ada untuk saat ini. Peta sedang menampilkan 09.00 WITA");
  await tutupMenu(page);
  expect(await pikselWarna(page, MACET)).toBe(0);
  expect(await pikselWarna(page, PADAT)).toBe(0);
  await page.locator("#ke-sekarang").click();
  await expect.poll(() => pikselWarna(page, MACET)).toBeGreaterThan(20);

  // Setelah dimatikan, tidak ada ubin yang diminta lagi walau petanya digeser.
  await page.locator("#buka-atur").click();
  await page.getByLabel("Lalu lintas").uncheck();
  await tungguDiam(page, 800);
  const sebelum = ubin.length;
  expect(sebelum).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Perbesar peta" }).click();
  await tungguDiam(page);
  expect(ubin.length).toBe(sebelum);
  await page.locator("#buka-menu").click();
  await isi.getByRole("button", { name: "Tampilkan lalu lintas di peta" }).click();
  await expect.poll(() => ubin.length).toBeGreaterThan(sebelum);
  tanpaGalat(page);
});

test("jatah TomTom habis atau gagal dijelaskan, dan petanya tetap utuh", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  await buka(page, { ...LENGKAP, lalin: { sumber: "", status: "gagal", diambilPada: null, berlakuPada: null, atribusi: "", data: [], alasan: "jatah" } });
  let alasan = "jatah";
  await page.route("**/api/lalin/*/*/*", (rute) => rute.fulfill({ status: 503, json: { alasan } }));
  await page.reload();
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await bukaMenu(page);
  const isi = isiLembar(page);
  await expect(isi).toContainText("Jatah gratis TomTom bulan ini hampir habis");
  await expect(page.locator("#pesan")).toBeHidden();
  await gulirKe(isi.getByText("Jatah gratis TomTom bulan ini hampir habis"));
  await potret(page, "lalin-jatah");

  alasan = "gagal";
  await page.route("**/api/lalin", (rute) => rute.abort());
  await page.reload();
  await bukaMenu(page);
  await expect(isi).toContainText("Data lalu lintas TomTom gagal diambil. Dicoba lagi otomatis", { timeout: 15_000 });
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  tanpaGalatKode(page);
});

test("daftar berita menyebut media, waktu, dan seberapa yakin lokasinya", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  const isi = isiLembar(page);
  const judul = (n: number) => isi.getByRole("link", { name: `Contoh berita ${n} untuk tes`, exact: true });
  await expect(judul(1)).toHaveAttribute("href", "https://contoh.test/berita-1");
  await expect(judul(1)).toHaveAttribute("rel", "noopener");
  await expect(isi).toContainText("ANTARA NTB, 12.20 WITA, perkiraan lokasi Kopang");
  await expect(isi.getByRole("link", { name: "Radar Lombok" }).first()).toHaveAttribute("href", "https://contoh.test/radar-1");
  await expect(isi).toContainText("lokasi tidak diketahui");
  await expect(isi).toContainText("lokasi tidak ditulis untuk melindungi korban");
  await expect(isi).toContainText("Isi beritanya dibaca di situs masing-masing");

  await expect(judul(9)).toBeHidden();
  const lainnya = isi.getByRole("button", { name: "Tampilkan 2 berita lain" });
  await expect(lainnya).toHaveAttribute("aria-expanded", "false");
  await lainnya.click();
  await expect(judul(9)).toBeVisible();
  await expect(isi.getByRole("button", { name: "Ringkas daftar berita" })).toHaveAttribute("aria-expanded", "true");
  await isi.getByRole("button", { name: "Ringkas daftar berita" }).click();
  await expect(judul(9)).toBeHidden();
  expect(await kontrolKecil(page)).toEqual([]);
  await tanpaLuberan(page);
  await judul(1).scrollIntoViewIfNeeded();
  await potret(page, "berita-menu");

  // Berita yang belum terbit pada jam peta tidak ikut tampil.
  await page.locator("#penggeser").fill("660");
  await expect(judul(1)).toBeHidden();
  await expect(judul(3)).toBeVisible();
  tanpaGalat(page);
});

test("pin berita membuka lokasi perkiraan, dan laporan salah lokasi terkirim", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.getItem("garis-rinjani") ?? localStorage.setItem("garis-rinjani", JSON.stringify({ mode: "harian", lapisan: { cuaca: false, awan: false, lalin: false, berita: true } })));
  await buka(page, { ...LENGKAP, berita: { ...(LENGKAP.berita as object), data: berita.slice(0, 2) } });
  const kiriman: unknown[] = [];
  let status = 500;
  await page.route("**/api/lapor", (rute) => {
    kiriman.push(rute.request().postDataJSON());
    return rute.fulfill({ status, json: { diterima: status === 200 } });
  });
  const isi = isiLembar(page);
  const tempat = page.locator("#tempat");
  // Kopang didekati lewat kartu kecamatannya, supaya pinnya ada di tengah peta.
  await page.locator("#buka-cari").click();
  await page.locator("#kata-cari").fill("Kopang");
  await page.keyboard.press("Enter");
  await expect(tempat).toHaveText("Kopang, Lombok Tengah");
  await expect(isi).toContainText("Berita di kecamatan ini");
  await expect(isi).toContainText("Contoh berita 2 untuk tes");
  await tungguDiam(page, 600);
  const semula = await petaDiam(page);
  await ketukTengah(page, [-30, -18]);
  await expect(page.locator("#judul-lembar")).toHaveText("Berita di lokasi perkiraan");
  await expect(tempat).toHaveText("Kopang");
  await expect(page.locator("#bacaan-lembar")).toHaveText("2 berita");
  await expect(page.locator("#ket-lembar")).toHaveText("Dicocokkan dari nama kecamatan");
  await expect(isi).toContainText("Dicocokkan otomatis dari nama tempat");
  expect(await kontrolKecil(page)).toEqual([]);
  await tanpaLuberan(page);
  await tungguDiam(page, 400);
  await potret(page, "berita-lokasi");

  const butir = isi.locator("li.berita").filter({ hasText: "Contoh berita 1" });
  await butir.getByRole("button", { name: "Laporkan lokasi salah" }).click();
  await expect(butir.getByRole("status")).toHaveText("Laporan belum terkirim. Pinnya tetap disembunyikan di perangkat ini.");
  status = 200;
  await butir.getByRole("button", { name: "Kirim ulang laporan" }).click();
  await expect(butir.getByRole("status")).toHaveText("Lokasinya sudah dilaporkan. Pin berita ini disembunyikan di perangkat ini.");
  await expect(butir.getByRole("button")).toBeHidden();
  expect(kiriman).toEqual([{ tautan: "https://contoh.test/berita-1" }, { tautan: "https://contoh.test/berita-1" }]);
  await potret(page, "berita-dilaporkan");

  await isi.locator("li.berita").filter({ hasText: "Contoh berita 2" }).getByRole("button").click();
  await expect(isi.getByText("Lokasinya sudah dilaporkan")).toHaveCount(2);
  await page.reload();
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await page.locator("#buka-cari").click();
  await page.locator("#kata-cari").fill("Kopang");
  await page.keyboard.press("Enter");
  await expect(isi).toContainText("Belum ada berita tiga hari terakhir yang lokasinya cocok");
  await tungguDiam(page, 600);
  expect((await petaDiam(page)).equals(semula)).toBe(false);
  await ketukTengah(page, [-30, -18]);
  await expect(page.locator("#judul-lembar")).not.toHaveText("Berita di lokasi perkiraan");
});

test("video baru dimuat setelah dipilih dan tidak terputus saat data lain datang", async ({ page }) => {
  const diminta: string[] = [];
  await page.route("https://www.youtube-nocookie.com/**", (rute) => {
    diminta.push(rute.request().url());
    return rute.fulfill({ contentType: "text/html", body: "<title>Pemutar contoh</title>" });
  });
  await buka(page);
  await bukaMenu(page);
  const isi = isiLembar(page);
  await isi.getByRole("button", { name: /^Video dari kanal resmi media/ }).click();
  await expect(page.locator("#judul-lembar")).toHaveText("Video berita");
  await expect(isi.locator("iframe")).toHaveCount(0);
  expect(diminta).toEqual([]);
  await isi.getByRole("button", { name: "NTB Satu" }).click();
  const bingkai = isi.locator("iframe");
  await expect(bingkai).toHaveAttribute("title", "Unggahan terbaru NTB Satu di YouTube");
  await expect(bingkai).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/videoseries\?list=UU/);
  await expect(isi.getByRole("link", { name: "Buka NTB Satu di YouTube" })).toHaveAttribute("href", /youtube\.com\/channel\/UC/);
  await bingkai.evaluate((e) => (e.dataset.tanda = "sama"));
  await page.clock.setFixedTime(kemudian(11 * 60));
  await page.waitForResponse("**/api/berita", { timeout: 40_000 });
  await tungguDiam(page, 600);
  await expect(bingkai).toHaveAttribute("data-tanda", "sama");
  await isi.getByRole("button", { name: "Inside Lombok" }).click();
  await expect(bingkai).toHaveCount(1);
  await expect(bingkai).toHaveAttribute("title", /Inside Lombok/);
  expect(await kontrolKecil(page)).toEqual([]);
  await tanpaLuberan(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#tempat")).toHaveText("Pulau Lombok");
  await expect(bingkai).toHaveCount(0);
  tanpaGalat(page);
});

test("papan bandara mengikuti jam peta dan jujur soal arsipnya", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page);
  await bukaMenu(page);
  await pilihMode(page, "Wisata");
  const isi = isiLembar(page);
  await isi.getByRole("button", { name: /^Papan Bandara Lombok/ }).click();
  await expect(page.locator("#tempat")).toHaveText("Bandara Lombok");
  await expect(page.locator("#bacaan-lembar")).toHaveText("12.50 WITA");
  await expect(page.locator("#ket-lembar")).toHaveText("TS-201 ke Kuala Lumpur");
  await expect(isi).toContainText("TS-104 Maskapai Contoh, terlambat, jadwal 13.00");
  await expect(isi).toContainText("TS-103 Maskapai Contoh, tidak beroperasi");
  await expect(isi).not.toContainText("TS-101");
  await expect(isi).toContainText("Senin, 28 Des");
  await expect(isi).toContainText("Belum ada posisi pesawat di sekitar Lombok pada data adsb.lol");
  await expect(isi).toContainText("Belum ada penerima yang menjangkau langit Lombok");
  await expect(isi).toContainText("Tidak lengkap, karena hanya direkam saat ada pengunjung");
  await expect(isi.getByRole("link", { name: "adsb.fi" })).toHaveAttribute("href", "https://adsb.fi");
  expect(await kontrolKecil(page)).toEqual([]);
  await tanpaLuberan(page);
  await tungguDiam(page, 600);
  await potret(page, "bandara");

  await ketukTengah(page);
  await expect(page.locator("#tempat")).toHaveText("Bandara Lombok");
  await page.keyboard.press("Escape");
  await bukaMenu(page);
  await page.locator("#penggeser").fill("570");
  await isi.getByRole("button", { name: /^Papan Bandara Lombok/ }).click();
  await expect(isi).toContainText("TS-101");
  await expect(isi).toContainText("Posisi pesawat hanya ada untuk saat ini");
  tanpaGalat(page);
});

test("pesawat bergerak di antara dua data, lalu ditandai posisi terakhir", async ({ page }) => {
  const kirim = (data: ReturnType<typeof pesawat>, waktu: Date) => ({ sumber: "adsb.lol", status: "terbaru", diambilPada: waktu.toISOString(), berlakuPada: waktu.toISOString(), atribusi: "", data });
  await page.addInitScript(() => localStorage.setItem("garis-rinjani", JSON.stringify({ mode: "wisata", kualitas: "ringan", lapisan: { cuaca: false, laut: false, udara: false, pesawat: true } })));
  let jawaban = kirim(pesawat(116.2), KINI);
  await buka(page);
  await page.route("**/api/pesawat", (rute) => rute.fulfill({ json: jawaban }));
  await page.reload();
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await tungguDiam(page, 1500);
  const awal = await petaDiam(page);

  jawaban = kirim(pesawat(116.4, -25), kemudian(31));
  await page.clock.setFixedTime(kemudian(31));
  await page.waitForResponse("**/api/pesawat");
  await tungguDiam(page, 1200);
  expect((await petaDiam(page)).equals(awal), "belum melompat ke titik baru").toBe(true);
  await page.clock.setFixedTime(kemudian(46));
  await tungguDiam(page, 1200);
  const tengah = await petaDiam(page);
  expect(tengah.equals(awal), "bergerak di antaranya").toBe(false);

  jawaban = kirim([], kemudian(46));
  await page.locator("#buka-menu").click();
  const isi = isiLembar(page);
  await isi.getByRole("button", { name: /^Papan Bandara Lombok/ }).click();
  const baris = isi.getByRole("button", { name: /^TES104/ });
  await expect(baris).toContainText("Posisi 12.30 WITA");
  await baris.click();
  await expect(page.locator("#bacaan-lembar")).toHaveText("TES104");
  await expect(page.locator("#ket-lembar")).toHaveText("Ketinggian 3.048 m");
  await expect(isi).toContainText("463 km/jam");
  await expect(isi).toContainText("tenggara");
  await tungguDiam(page);
  await potret(page, "pesawat");

  // Sumbernya gagal, jadi titiknya bertahan sebagai posisi terakhir.
  await page.route("**/api/pesawat", (rute) => rute.abort());
  await page.clock.setFixedTime(kemudian(120));
  await expect(page.locator("#judul-lembar")).toHaveText(/^Posisi terakhir 12\.30 WITA/, { timeout: 40_000 });
  await tungguDiam(page);
  await potret(page, "pesawat-terakhir");
  tanpaGalatKode(page);
});

test("keadaan kosong dan gagal untuk berita, bandara, dan pesawat ditulis apa adanya", async ({ page }) => {
  await buka(page, KOSONG);
  await bukaMenu(page);
  const isi = isiLembar(page);
  await expect(isi).toContainText("Belum ada berita Lombok dalam tiga hari terakhir pada RSS media. Dicek 12.28 WITA");
  await pilihMode(page, "Wisata");
  await expect(isi).toContainText("Belum ada jadwal kedatangan lagi untuk jam ini di papan bandara");
  await isi.getByRole("button", { name: /^Papan Bandara Lombok/ }).click();
  await expect(page.locator("#bacaan-lembar")).toHaveText("Belum ada data");
  await expect(page.locator("#ket-lembar")).toHaveText("Tidak ada jadwal lagi di papan bandara");
  await potret(page, "bandara-kosong");

  await page.route("**/api/*", (rute) => rute.abort());
  await page.reload();
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await bukaMenu(page);
  await expect(isi).toContainText("Data papan bandara gagal diambil", { timeout: 15_000 });
  await expect(isi.getByRole("link", { name: "Lihat papan di situs bandara" })).toBeVisible();
  await isi.getByRole("button", { name: /^Papan Bandara Lombok/ }).click();
  await expect(isi).toContainText("Posisi pesawat gagal diambil dari adsb.fi, adsb.lol, dan OpenSky");
  await expect(page.locator("#ket-lembar")).toHaveText("Papan bandara belum terbaca");
  await potret(page, "bandara-gagal");
  await page.keyboard.press("Escape");
  await pilihMode(page, "Harian");
  await expect(isi).toContainText("Data berita gagal diambil");
  await expect(isi.getByRole("link", { name: "Suara NTB" })).toHaveAttribute("href", "https://suarantb.com/");
  await expect(page.locator("body")).not.toContainText(/\baman\b/i);
  tanpaGalatKode(page);
});

test("bagian yang gagal dimuat bisa dicoba lagi dari Menu", async ({ page }) => {
  let putus = true;
  await page.route("**/assets/pergerakan-*.js", (rute) => (putus ? rute.abort() : rute.fallback()));
  await buka(page);
  await bukaMenu(page);
  const isi = isiLembar(page);
  await expect(isi).toContainText("Bagian berita gagal dimuat. Periksa koneksi, lalu coba lagi.");
  await gulirKe(isi.getByText("Bagian berita gagal dimuat"));
  await page.waitForTimeout(400);
  await potret(page, "bagian-gagal");
  putus = false;
  await isi.getByRole("button", { name: "Muat berita" }).click();
  await expect(isi.getByRole("link", { name: "Contoh berita 1 untuk tes", exact: true })).toBeVisible();
  await expect(isi).toContainText("17 ruas");
  tanpaGalatKode(page);
});
