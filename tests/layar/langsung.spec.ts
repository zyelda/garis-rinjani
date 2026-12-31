import { expect, test, type Page } from "@playwright/test";
import { buka, bukaMenu, gulirKe, kontrolKecil, petaDiam, pilihMode, pikselWarna, potret, tanpaGalat, tanpaGalatKode, tanpaLuberan } from "./alat";
import { KOSONG } from "./contoh";

const isi = (halaman: Page) => halaman.locator("#isi-lembar");
const tampilan = (halaman: Page, nama: string) => halaman.locator("#pilih-tampilan").getByRole("button", { name: nama });

async function bukaTopik(halaman: Page, judul: string) {
  const ringkas = isi(halaman).locator("summary", { hasText: judul });
  await gulirKe(ringkas);
  await ringkas.click();
  const topik = isi(halaman).locator("details", { has: halaman.locator("summary", { hasText: judul }) });
  await expect(topik).toHaveAttribute("open", "");
  return topik;
}

test("tiga tampilan peta mengubah petanya dan tersimpan", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  await expect(tampilan(page, "Satelit")).toHaveAttribute("aria-pressed", "true");
  const satelit = await petaDiam(page);
  await tampilan(page, "Klasik").click();
  await expect(page.locator("#catatan-tampilan")).toContainText("OpenStreetMap");
  const klasik = await petaDiam(page);
  expect(klasik.equals(satelit)).toBe(false);
  await potret(page, "tampilan-klasik");
  await tampilan(page, "Lalu lintas").click();
  await expect(tampilan(page, "Klasik")).toHaveAttribute("aria-pressed", "false");
  await petaDiam(page);
  // Garis macet dari data contoh, tanpa menyalakan lapisannya sendiri.
  expect(await pikselWarna(page, [255, 107, 87])).toBeGreaterThan(20);
  expect(await kontrolKecil(page)).toEqual([]);
  await tanpaLuberan(page);
  await page.reload();
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await bukaMenu(page);
  await expect(tampilan(page, "Lalu lintas")).toHaveAttribute("aria-pressed", "true");
  tanpaGalat(page);
});

test("citra dekat diminta hanya setelah peta didekatkan, dan jatah yang habis dijelaskan", async ({ page }) => {
  const diminta: string[] = [];
  page.on("request", (r) => /\/api\/citra\//.test(r.url()) && diminta.push(r.url()));
  await buka(page);
  await petaDiam(page);
  expect(diminta).toEqual([]);
  await page.route("**/api/citra/*/*/*", (rute) => rute.fulfill({ status: 503, json: { alasan: "jatah" } }));
  await bukaMenu(page);
  await bukaTopik(page, "Kamera lalu lintas Mataram");
  await isi(page).locator(".tombol-baris", { hasText: "Simpang 4 BI" }).click();
  await expect(page.locator("#tempat")).toHaveText("Simpang 4 BI");
  await expect.poll(() => diminta.length).toBeGreaterThan(0);
  await expect(isi(page).getByRole("link", { name: "Buka portal CCTV Mataram" })).toHaveAttribute("href", "https://cctv.mataramkota.go.id/cctv");
  await page.keyboard.press("Escape");
  await expect(page.locator("#catatan-tampilan")).toContainText("Jatah gratis citra dekat sedang habis");
  await expect(page.locator("#pesan")).toBeHidden();
  tanpaGalatKode(page);
});

test("kamera di peta bisa diketuk", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  const topik = await bukaTopik(page, "Kamera lalu lintas Mataram");
  await expect(topik.locator(".tombol-baris")).toHaveCount(18);
  const nyala = topik.getByRole("button", { name: "Tampilkan kamera di peta" });
  await gulirKe(nyala);
  await nyala.click();
  await expect(topik).toContainText("Letaknya tampak di Mataram");
  await expect(nyala).toHaveCount(0);
  await topik.locator(".tombol-baris", { hasText: "Simpang 4 Walikota" }).click();
  await petaDiam(page);
  await potret(page, "cctv");
  tanpaGalat(page);
});

test("laporan warga hanya dari Lombok, dan kosong tidak disebut aman", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  await pilihMode(page, "Bencana");
  const baris = isi(page).locator(".tombol-baris", { hasText: "Banjir" });
  await expect(baris).toHaveCount(1);
  await expect(isi(page)).not.toContainText("Di luar Lombok");
  await gulirKe(baris);
  await baris.click();
  await expect(page.locator("#bacaan-lembar")).toHaveText("Banjir");
  await expect(isi(page)).toContainText("Contoh laporan untuk tes");
  await expect(isi(page)).toContainText("belum tentu diperiksa petugas");
  tanpaGalat(page);
});

test("laporan, orbit, dan hujan yang kosong atau gagal ditulis apa adanya", async ({ page }) => {
  await buka(page, KOSONG);
  await bukaMenu(page);
  await expect(await bukaTopik(page, "Laporan bencana dari warga")).toContainText("Belum ada laporan warga di Lombok dalam 7 hari terakhir");
  await expect(await bukaTopik(page, "Satelit yang melintas")).toContainText("Data orbit gagal diambil");
  await expect(isi(page)).not.toContainText(/\baman\b/i);
  await page.route("https://gibs.earthdata.nasa.gov/**", (rute) => rute.abort());
  const hujan = await bukaTopik(page, "Hujan dari satelit");
  await hujan.getByRole("button", { name: "Tampilkan hujan satelit di peta" }).click();
  await expect(hujan).toContainText("Gagal diambil dari NASA");
  tanpaGalatKode(page);
});

test("satelit yang melintas dihitung untuk Lombok dan jalurnya digambar", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  await pilihMode(page, "Malam");
  const baris = isi(page).locator('[data-kunci^="orbit-"]').first();
  await expect(baris).toBeAttached({ timeout: 15_000 });
  await gulirKe(baris);
  await baris.click();
  await expect(page.locator("#ket-lembar")).toHaveText(/^Muncul di .+, hilang di .+$/);
  await expect(isi(page).getByRole("img", { name: /^Jalur dari/ })).toBeVisible();
  await expect(isi(page)).toContainText("Hitungan dari data orbit, bukan pengamatan");
  await potret(page, "satelit");
  await tanpaLuberan(page);
  tanpaGalat(page);
});

test("hujan satelit memakai mm per jam, mengaku telat, dan bisa pindah ke jam terbarunya", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  const topik = await bukaTopik(page, "Hujan dari satelit");
  await topik.getByRole("button", { name: "Tampilkan hujan satelit di peta" }).click();
  await expect(topik).toContainText(/Belum ada data untuk jam ini\. Data terbaru .*06\.00 WITA/);
  const pindah = topik.getByRole("button", { name: /^Pindah ke/ });
  await gulirKe(pindah);
  await pindah.click();
  await expect(topik).toContainText("Terderas sekitar 1 mm/jam");
  await expect(page.locator("#jam")).toHaveText("06.00 WITA");
  await expect(topik.locator(".legenda li")).toHaveCount(5);
  await expect(topik).toContainText("Bukan peringatan dini");
  await petaDiam(page);
  await potret(page, "hujan-satelit");
  expect(await kontrolKecil(page)).toEqual([]);
  tanpaGalat(page);
});

test("radio diam sampai ditekan, menyebut stasiunnya, dan gagalnya dijelaskan", async ({ page }) => {
  const radio = /galuhmedia|mandalikafm|siar\.us/;
  const diminta: string[] = [];
  page.on("request", (r) => radio.test(r.url()) && diminta.push(r.url()));
  await buka(page);
  await bukaMenu(page);
  const topik = await bukaTopik(page, "Radio Lombok");
  await expect(topik).toContainText("Radio tidak berputar");
  expect(diminta).toEqual([]);
  await topik.getByRole("button", { name: /Mandalika Radio/ }).click();
  await expect(topik).toContainText("Mandalika Radio sedang tidak bisa diputar");
  // Satu detik suara hening, cukup untuk membuktikan siarannya berputar.
  const hening = Buffer.alloc(44 + 8000 * 20, 128);
  hening.write("RIFF", 0);
  hening.writeUInt32LE(hening.length - 8, 4);
  hening.write("WAVEfmt ", 8);
  hening.writeUInt32LE(16, 16);
  hening.writeUInt16LE(1, 20);
  hening.writeUInt16LE(1, 22);
  hening.writeUInt32LE(8000, 24);
  hening.writeUInt32LE(8000, 28);
  hening.writeUInt16LE(1, 32);
  hening.writeUInt16LE(8, 34);
  hening.write("data", 36);
  hening.writeUInt32LE(hening.length - 44, 40);
  await page.route(radio, (rute) => rute.fulfill({ contentType: "audio/wav", body: hening }));
  await topik.getByRole("button", { name: /Insania FM/ }).click();
  await expect(topik).toContainText("Memutar Insania FM");
  await topik.getByRole("button", { name: /Insania FM/ }).click();
  await expect(topik).toContainText("Radio tidak berputar");
  tanpaGalatKode(page);
});

test("bangunan 3D bisa dimatikan di Setelan", async ({ page }) => {
  await buka(page);
  await page.locator("#buka-atur").click();
  const kotak = page.getByLabel("Bangunan 3D saat peta didekatkan");
  await gulirKe(kotak);
  await expect(kotak).toBeChecked();
  await kotak.uncheck();
  expect(await page.evaluate(() => Object.values(localStorage).some((v) => /"bangunan":false/.test(v)))).toBe(true);
  tanpaGalat(page);
});
