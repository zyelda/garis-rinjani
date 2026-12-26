import { expect, test, type Page } from "@playwright/test";

const JAM = { pagi: 370, siang: 720, senja: 1100, malam: 1260 };

function kumpulkanGalat(halaman: Page): string[] {
  const galat: string[] = [];
  halaman.on("console", (pesan) => pesan.type() === "error" && galat.push(pesan.text()));
  halaman.on("pageerror", (e) => galat.push(e.message));
  return galat;
}

async function buka(halaman: Page): Promise<string[]> {
  const galat = kumpulkanGalat(halaman);
  await halaman.goto("/");
  await expect(halaman.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  return galat;
}

test("tampilan sepanjang hari", async ({ page }, info) => {
  const galat = await buka(page);
  for (const [nama, menit] of Object.entries(JAM)) {
    await page.locator("#penggeser").fill(String(menit));
    await page.locator("#penggeser").blur();
    await page.waitForTimeout(500);
    await expect(page.locator("html")).toHaveAttribute("data-tema", nama === "malam" ? "malam" : "siang");
    await page.screenshot({ path: `laporan/layar/${info.project.name}-${nama}.png` });
    const [isi, layar] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(isi).toBeLessThanOrEqual(layar!);
  }
  expect(galat).toEqual([]);
});

test("semua kontrol bekerja", async ({ page }, info) => {
  const galat = await buka(page);
  const jam = page.locator("#jam");
  const sekarang = page.locator("#sekarang");
  await expect(sekarang).toBeDisabled();

  await page.locator("#penggeser").focus();
  const awal = await jam.textContent();
  await page.keyboard.press("ArrowLeft");
  await expect(jam).not.toHaveText(awal!);
  await expect(sekarang).toBeEnabled();
  await sekarang.click();
  await expect(sekarang).toBeDisabled();

  if (info.project.name !== "desktop") await page.locator("summary").click();
  await page.screenshot({ path: `laporan/layar/${info.project.name}-ukur.png` });
  for (const nilai of ["ringan", "tinggi", "sedang", "otomatis"]) {
    const radio = page.locator(`input[value="${nilai}"]`);
    await radio.check();
    await expect(radio).toBeChecked();
  }
  for (const nama of ["Perbesar", "Perkecil", "Hadapkan ke utara"]) await page.getByRole("button", { name: nama }).click();

  const kecil = await page.locator("button:visible, summary:visible, .pilihan label:visible, #penggeser").evaluateAll((daftar) =>
    daftar.map((e) => ({ id: e.id || e.className || e.textContent, t: e.getBoundingClientRect().height })).filter((e) => e.t < 48),
  );
  expect(kecil).toEqual([]);
  expect(galat).toEqual([]);
});

test("ubin yang gagal sesaat dicoba ulang tanpa pesan", async ({ page }) => {
  let ditolak = 0;
  await page.route("https://tiles.maps.eox.at/**", (rute) => (ditolak++ < 3 ? rute.abort() : rute.continue()));
  await page.goto("/");
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await page.waitForTimeout(4000);
  await expect(page.locator("#pesan")).toBeHidden();
  expect(ditolak).toBeGreaterThan(3);
});

test("citra yang terus gagal disebutkan namanya", async ({ page }, info) => {
  await page.route("https://tiles.maps.eox.at/**", (rute) => rute.abort());
  await page.goto("/");
  await expect(page.locator("#isi-pesan")).toHaveText(/citra satelit/, { timeout: 25_000 });
  await expect(page.locator("#muat-ulang")).toBeVisible();
  await page.screenshot({ path: `laporan/layar/${info.project.name}-gagal.png` });
});

test("tanpa WebGL2 tampil penjelasan, bukan layar kosong", async ({ page }) => {
  await page.addInitScript(() => {
    const asli = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, jenis: string, ...sisa: unknown[]) {
      return jenis.startsWith("webgl") ? null : (asli as Function).call(this, jenis, ...sisa);
    } as typeof asli;
  });
  await page.goto("/");
  await expect(page.locator("#isi-pesan")).toHaveText(/WebGL2 tidak tersedia/);
  await expect(page.locator("#mulai-ukur")).toBeDisabled();
});
