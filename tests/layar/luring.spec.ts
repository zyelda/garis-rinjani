import { expect, test } from "@playwright/test";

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
