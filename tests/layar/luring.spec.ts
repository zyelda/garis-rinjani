import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { gulirKe, kontrolKecil, pikselWarna, potret, tanpaLuberan } from "./alat";
import { LENGKAP, pasangContoh, pasangUbin } from "./contoh";

test.use({ serviceWorkers: "allow" });

test("tanpa jaringan, aplikasi tetap terbuka dengan data terakhir", async ({ page, context }) => {
  expect((await page.goto("/"))!.status()).toBe(200);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.locator("#buka-menu").click();
  await expect(page.locator("#bacaan-lembar")).toHaveText(/°/, { timeout: 15_000 });
  await page.waitForTimeout(1500);
  const bacaan = await page.locator("#bacaan-lembar").textContent();

  await context.setOffline(true);
  await expect(page.locator("#luring")).toBeVisible();
  await page.reload();
  await expect(page.locator("#luring")).toBeVisible();
  await page.locator("#buka-menu").click();
  await expect(page.locator("#bacaan-lembar")).toHaveText(bacaan!);
  // Ubin yang masih ada di simpanan browser boleh tampil. Kalau tidak ada, pesannya harus menyebut koneksi.
  if (await page.locator("#pesan").isVisible()) await expect(page.locator("#isi-pesan")).toHaveText(/Tidak ada koneksi/);
  await page.screenshot({ path: `laporan/layar/${test.info().project.name}-luring.png` });
  await page.goto("/sumber");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sumber data dan lisensi");
  await context.setOffline(false);
});

test("sinyal yang hilang di kunjungan pertama tetap menyisakan data", async ({ page, context }) => {
  await page.goto("/");
  await page.locator("#buka-menu").click();
  await expect(page.locator("#bacaan-lembar")).toHaveText(/°/, { timeout: 15_000 });
  const bacaan = await page.locator("#bacaan-lembar").textContent();
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await expect(page.locator("#luring")).toBeVisible();
  await page.reload();
  await expect(page.locator("#luring")).toBeVisible();
  await page.locator("#buka-menu").click();
  await expect(page.locator("#bacaan-lembar")).toHaveText(bacaan!);
  await context.setOffline(false);
});

test("mode luring baru dipasang setelah peta siap", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  let lepas = () => {};
  const tertahan = new Promise<void>((lanjut) => (lepas = lanjut));
  await page.route("**/citra/2024/**", async (rute) => {
    await tertahan;
    await rute.continue();
  });
  const terpasang = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
  await page.goto("/");
  await page.waitForTimeout(3000);
  await expect(page.locator("#pesan")).toBeVisible();
  expect(await terpasang()).toBe(0);
  lepas();
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await expect.poll(terpasang).toBe(1);
});

const siap = (page: Page) => expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
const LAUT: [number, number, number] = [30, 42, 64];

// Simpanan HTTP browser dikosongkan juga, supaya yang diuji benar-benar simpanan milik situs.
async function putuskan(page: Page, context: BrowserContext, buang: string[]): Promise<void> {
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await page.evaluate(async (nama) => void (await Promise.all(nama.map((n) => caches.delete(n)))), buang);
  const sesi = await context.newCDPSession(page);
  await sesi.send("Network.clearBrowserCache");
  await sesi.detach();
  await context.setOffline(true);
  await expect(page.locator("#luring")).toBeVisible();
  await page.reload();
  await expect(page.locator("#luring")).toBeVisible();
}
async function petaTampil(page: Page): Promise<void> {
  await siap(page);
  const { width, height } = page.viewportSize()!;
  // Pulau yang gagal digambar menyisakan warna laut di hampir seluruh layar.
  await expect.poll(async () => (await pikselWarna(page, LAUT)) / (width * height * (await page.evaluate(() => devicePixelRatio ** 2))), { timeout: 20_000 }).toBeLessThan(0.93);
}

test("peta bisa disimpan, dihentikan, dilanjutkan, tampil tanpa sinyal, lalu dihapus", async ({ page, context }) => {
  test.setTimeout(90_000);
  await pasangUbin(context);
  await page.goto("/");
  await siap(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.locator("#buka-atur").click();
  const kabar = page.locator("#kabar-luring");
  await gulirKe(kabar);
  await expect(kabar).toHaveText("Belum ada peta yang disimpan di perangkat ini.");
  await page.getByRole("button", { name: /^Simpan peta Lombok, sekitar \d+ MB$/ }).click();
  await expect(kabar).toHaveText(/^Menyimpan \d+ dari \d+ berkas/);
  await page.getByRole("button", { name: "Berhenti menyimpan" }).click();
  await expect(kabar).toHaveText(/^Baru tersimpan \d+ dari \d+ berkas\.$/);
  await expect(page.getByRole("button", { name: "Lanjutkan menyimpan" })).toBeFocused();
  expect(await kontrolKecil(page)).toEqual([]);
  await page.getByRole("button", { name: "Lanjutkan menyimpan" }).click();
  await expect(kabar).toHaveText(/^Tersimpan .*[1-9][\d,]* MB\.$/, { timeout: 60_000 });
  await tanpaLuberan(page);
  await gulirKe(page.locator("#hapus-peta"));
  await potret(page, "simpan-peta");

  await putuskan(page, context, ["peta-dilihat"]);
  await petaTampil(page);
  await potret(page, "luring-tersimpan");
  // Datanya ikut tersimpan walau halaman ini baru sekali dibuka saat masih ada sinyal.
  await page.locator("#buka-menu").click();
  await expect(page.locator("#bacaan-lembar")).toHaveText(/°/);
  await page.locator("#buka-atur").click();
  await gulirKe(kabar);
  await expect(kabar).toHaveText(/^Tersimpan/);
  await page.getByRole("button", { name: "Hapus peta tersimpan" }).click();
  await expect(kabar).toHaveText("Peta tersimpan sudah dihapus dari perangkat ini.");
  expect(await page.evaluate(() => caches.has("peta-tersimpan"))).toBe(false);
});

test("peta yang pernah dibuka tetap tampil tanpa sinyal walau tidak disimpan", async ({ page, context }) => {
  await pasangUbin(context);
  await page.goto("/");
  await siap(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await siap(page);
  await putuskan(page, context, []);
  await petaTampil(page);
});

test("penyimpanan peta yang gagal dijelaskan dan bisa dilanjutkan", async ({ page, context }) => {
  await pasangUbin(context);
  await page.goto("/");
  await siap(page);
  await context.route("https://tiles.mapterhorn.com/**", (rute) => rute.abort());
  await page.locator("#buka-atur").click();
  await gulirKe(page.locator("#simpan-peta"));
  await page.locator("#simpan-peta").click();
  await expect(page.locator("#kabar-luring")).toHaveText(/^Baru tersimpan \d+ dari \d+ berkas\. Sebagian berkas gagal diambil\. Periksa koneksi, lalu lanjutkan\.$/, { timeout: 35_000 });
  await expect(page.getByRole("button", { name: "Lanjutkan menyimpan" })).toBeVisible();
});
