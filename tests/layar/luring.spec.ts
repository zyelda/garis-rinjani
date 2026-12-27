import { expect, test } from "@playwright/test";
import { LENGKAP, pasangContoh } from "./contoh";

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
