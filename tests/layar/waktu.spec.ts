import { expect, test } from "@playwright/test";
import { buka, bukaMenu, gulirKe, kontrolKecil, petaDiam, pikselWarna, pilihMode, potret, tanpaGalat, tanpaGalatKode, tanpaLuberan, tungguDiam } from "./alat";
import { KOSONG } from "./contoh";

const BESAR: [number, number, number] = [165, 227, 245];

test("hari yang sudah lewat dibuka dari arsip, dan jam tanpa rekaman dibiarkan kosong", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  const hari = page.getByLabel("Hari", { exact: true });
  await expect(hari).toHaveValue("0");
  expect(await hari.locator("option").count()).toBe(32);
  await expect(hari.locator("option").first()).toHaveText("Lusa, 29 Des");
  await expect(hari.locator("option[value='-1']")).toHaveText("Kemarin, 26 Des");
  await expect(hari.locator("option[value='-2']")).toHaveText(/belum terekam$/);
  expect(await kontrolKecil(page)).toEqual([]);

  await hari.selectOption("-1");
  await expect(page.locator("#rekaman")).toHaveText("Terekam 10 dari 24 jam. Jam yang tidak terekam dibiarkan kosong.");
  await expect(page.locator("#ke-sekarang")).toHaveText(/26 Des.* 12\.30 WITA, kembali ke sekarang/);
  await expect(page.locator("#penggeser")).toHaveAttribute("aria-valuetext", /26 Des.*sudah lewat/);
  await expect(page.locator("#bacaan-lembar")).toHaveText(/°/);
  expect(await page.locator("#garis .prakiraan").count()).toBe(0);
  expect(await page.locator("#garis .punggungan").count()).toBe(3);
  await expect(page.locator("#isi-lembar")).toContainText("dari arsip");
  await tanpaLuberan(page);
  await expect(page.locator("#peringatan-aktif")).toHaveText(/^Saat ini: Hujan Lebat/);
  await tungguDiam(page);
  await potret(page, "arsip-kemarin");

  // Peringatan yang terekam muncul pada jam berlakunya, dan jam sebelum pencatatan tidak disebut aman.
  await pilihMode(page, "Bencana");
  await page.locator("#penggeser").fill("780");
  await expect(page.locator("#bacaan-lembar")).toHaveText(/^1 /);
  await page.locator("#penggeser").fill("300");
  await expect(page.locator("#bacaan-lembar")).toHaveText("Belum ada data");
  await expect(page.locator("#lembar")).toContainText("Belum ada rekaman untuk jam ini");

  await page.getByRole("button", { name: "Hari sebelumnya" }).click();
  await expect(hari).toHaveValue("-2");
  await expect(page.locator("#rekaman")).toHaveText(/^Belum ada rekaman untuk tanggal ini\. Arsip mulai merekam .*26 Des/);
  expect(await page.locator("#garis .punggungan").count()).toBe(1);
  await expect(hari.locator("option:checked")).not.toContainText("belum terekam");
  await expect(hari.locator('option[value="-3"]')).toContainText("belum terekam");
  await hari.selectOption("-29");
  await expect(page.getByRole("button", { name: "Hari sebelumnya" })).toBeDisabled();
  await page.locator("#sekarang").click();
  await expect(hari).toHaveValue("0");
  await expect(page.locator("#ke-sekarang")).toBeHidden();
  tanpaGalat(page);
});

test("besok dan lusa seluruhnya prakiraan", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  await page.getByRole("button", { name: "Hari berikutnya" }).click();
  await expect(page.getByLabel("Hari", { exact: true })).toHaveValue("1");
  await expect(page.locator("#rekaman")).toHaveText("Belum terjadi, jadi semua angkanya prakiraan atau model.");
  await expect(page.locator("#penggeser")).toHaveAttribute("aria-valuetext", /28 Des.*prakiraan/);
  expect(await page.locator("#garis .prakiraan").count()).toBe(1);
  expect(await page.locator("#garis .punggungan").count()).toBe(1);
  await page.getByRole("button", { name: "Hari berikutnya" }).click();
  await expect(page.getByRole("button", { name: "Hari berikutnya" })).toBeDisabled();
  await page.locator("#tutup-lembar").click();
  await expect(page.locator("#ke-sekarang")).toHaveText(/^Peta .*29 Des, 12\.30 WITA, kembali ke sekarang$/);
  await page.locator("#ke-sekarang").click();
  await expect(page.locator("#ke-sekarang")).toBeHidden();
  await bukaMenu(page);
  await expect(page.getByLabel("Hari", { exact: true })).toHaveValue("0");
  tanpaGalat(page);
});

test("rekaman yang sedang diambil atau gagal ditulis apa adanya dan bisa dicoba lagi", async ({ page }) => {
  await buka(page);
  let gagal = true;
  let lepas = () => {};
  const tertahan = new Promise<void>((lanjut) => (lepas = lanjut));
  await page.route("**/api/hari/2026-12-26", async (rute) => {
    await tertahan;
    return gagal ? rute.abort() : rute.fallback();
  });
  await bukaMenu(page);
  await page.getByRole("button", { name: "Hari sebelumnya" }).click();
  await expect(page.locator("#rekaman")).toHaveText(/^Mengambil rekaman .*26 Des/);
  await expect(page.locator("#lembar")).toContainText("sedang diambil");
  lepas();
  await expect(page.locator("#rekaman")).toHaveText(/gagal diambil\. Periksa koneksi, lalu coba lagi\./);
  const ulangi = page.locator("#ulang-hari");
  await expect(ulangi).toBeVisible();
  expect(await kontrolKecil(page)).toEqual([]);
  await potret(page, "arsip-gagal");
  gagal = false;
  await ulangi.click();
  await expect(page.locator("#rekaman")).toHaveText(/^Terekam 10 dari 24 jam/);
  await expect(ulangi).toBeHidden();
  tanpaGalatKode(page);
});

test("posisi pesawat dan awan hari lain diambil dari rekamannya", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  await pilihMode(page, "Wisata");
  await page.getByLabel("Hari", { exact: true }).selectOption("-1");
  await page.locator("#penggeser").fill("840");
  await expect(page.locator("#rekaman")).toHaveText(/^Terekam/);
  await page.locator("#isi-lembar").getByRole("button", { name: /Bandara|penerbangan/i }).first().click();
  await expect(page.locator("#isi-lembar")).toContainText("TES104");
  await expect(page.locator("#isi-lembar")).toContainText("Arsipnya tidak lengkap, karena posisi hanya direkam saat ada pengunjung.");
  await page.locator("#penggeser").fill("870");
  await expect(page.locator("#isi-lembar")).toContainText("Belum ada posisi pesawat yang terekam dalam 5 menit sebelum");
  await page.locator("#penggeser").fill("1170");
  await tungguDiam(page);
  await potret(page, "arsip-malam");
  tanpaGalat(page);
});

test("potensi genangan dinyalakan sendiri dari mode Bencana, dan menyebut dirinya bukan peringatan", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  await expect(page.locator("#isi-lembar h3", { hasText: "Potensi genangan (indikatif)" })).toHaveCount(0);
  await pilihMode(page, "Bencana");
  const bagian = page.locator("#isi-lembar .bagian", { hasText: "Potensi genangan (indikatif)" }).first();
  await gulirKe(bagian);
  await expect(bagian).toContainText("Indikasi besar");
  await expect(bagian).toContainText("Bukan peringatan resmi");
  await expect(bagian.getByRole("link", { name: /BMKG/ })).toHaveAttribute("href", /bmkg\.go\.id/);
  await expect(bagian.locator(".tombol-baris")).toHaveCount(7);
  await bagian.getByRole("button", { name: "Tampilkan potensi genangan di peta" }).click();
  await expect(bagian.getByRole("button", { name: "Sembunyikan genangan dari peta" })).toBeVisible();
  await potret(page, "genangan-lembar");
  expect(await kontrolKecil(page)).toEqual([]);
  await tanpaLuberan(page);
  await page.locator("#tutup-lembar").click();
  await petaDiam(page);
  // Isinya tembus pandang, tetapi garis tepinya memakai warna penuh.
  expect(await pikselWarna(page, BESAR)).toBeGreaterThan(5);
  await potret(page, "genangan-peta");
  await bukaMenu(page);
  await page.locator("#penggeser").fill("1230");
  await expect(bagian).toContainText("Indikasi besar");
  await gulirKe(bagian);
  await tungguDiam(page);
  await potret(page, "genangan-malam");
  await gulirKe(bagian);
  await bagian.getByRole("button", { name: "Sembunyikan genangan dari peta" }).click();
  await page.locator("#tutup-lembar").click();
  await petaDiam(page);
  expect(await pikselWarna(page, BESAR)).toBeLessThan(3);
  await bukaMenu(page);
  await bagian.getByRole("button", { name: /Mataram/ }).first().click();
  await expect(page.locator("#isi-lembar")).toContainText("120 mm");
  await expect(page.locator("#isi-lembar")).toContainText("jauh di atas biasanya");
  await potret(page, "genangan-kecamatan");
  tanpaGalat(page);
});

test("genangan tanpa data atau gagal tidak disebut aman", async ({ page }) => {
  await buka(page, KOSONG);
  await bukaMenu(page);
  await pilihMode(page, "Bencana");
  const bagian = page.locator("#isi-lembar .bagian", { hasText: "Potensi genangan (indikatif)" }).first();
  await expect(bagian).toContainText("Belum ada data hujan 24 jam yang lengkap untuk jam ini.");
  await expect(bagian).not.toContainText(/aman/i);
  tanpaGalat(page);
});
