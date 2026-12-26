import { expect, test, type Page } from "@playwright/test";
import { KOSONG, LAMA, LENGKAP, pasangContoh, type Isi } from "./contoh";

test.use({ serviceWorkers: "block" });

const galatHalaman = new WeakMap<Page, string[]>();

async function buka(halaman: Page, isi: Isi | "gagal" = LENGKAP, bmkg: "kosong" | "gagal" = "kosong"): Promise<void> {
  const galat: string[] = [];
  galatHalaman.set(halaman, galat);
  halaman.on("console", (pesan) => pesan.type() === "error" && galat.push(`${pesan.text()} ${pesan.location().url}`));
  halaman.on("pageerror", (e) => galat.push(e.message));
  await pasangContoh(halaman, isi, bmkg);
  expect((await halaman.goto("/"))!.status()).toBe(200);
  await expect(halaman.locator("#pesan")).toBeHidden({ timeout: 25_000 });
}
const tanpaGalat = (halaman: Page) => expect(galatHalaman.get(halaman)).toEqual([]);
// Untuk uji yang sengaja memutus jaringan: pesan jaringan boleh ada, galat kode tidak.
const tanpaGalatKode = (halaman: Page) => expect(galatHalaman.get(halaman)!.filter((g) => !/net::|Failed to load|AJAXError|Failed to fetch|HTTP \d/.test(g))).toEqual([]);
const tanpaLuberan = async (halaman: Page) => {
  // innerWidth ikut melebar di mode HP, jadi pembandingnya ukuran layar yang diminta.
  expect(await halaman.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(halaman.viewportSize()!.width);
};
// Kotak atribusi sengaja tipis, daerah sentuhnya dilebarkan lewat ::after dan diuji sendiri.
const kontrolKecil = (halaman: Page) =>
  halaman
    .locator("button:visible, #isi-lembar summary:visible, .pilihan:visible, .tautan:visible, input[type=search]:visible, #penggeser:visible")
    .evaluateAll((daftar) => daftar.map((e) => ({ nama: e.id || e.textContent, t: Math.round(e.getBoundingClientRect().height) })).filter((e) => e.t < 48));
const potret = (halaman: Page, nama: string) => halaman.screenshot({ path: `laporan/layar/${test.info().project.name}-${nama}.png` });
// Dihitung di dalam halaman, supaya peramban yang tersendat tetap menyelesaikan geraknya dulu.
const tungguDiam = (halaman: Page, ms = 1200) =>
  halaman.evaluate(
    (lama) =>
      new Promise<void>((selesai) => {
        const mulai = performance.now();
        const lihat = () => (performance.now() - mulai > lama ? selesai() : requestAnimationFrame(lihat));
        lihat();
      }),
    ms,
  );
const lebar = () => test.info().project.name === "desktop";
async function bukaMenu(halaman: Page): Promise<void> {
  await halaman.locator("#buka-menu").click();
  await expect(halaman.locator("#lembar")).toHaveAttribute("data-posisi", "setengah");
}

test("tampilan sepanjang hari", async ({ page }) => {
  await buka(page);
  const keSekarang = page.locator("#ke-sekarang");
  await expect(keSekarang).toBeHidden();
  for (const [nama, menit, jam] of [["pagi", 370, "06.10"], ["siang", 720, "12.00"], ["senja", 1100, "18.20"], ["malam", 1260, "21.00"]] as const) {
    await bukaMenu(page);
    await page.locator("#penggeser").fill(String(menit));
    if (nama === "senja") {
      await page.waitForTimeout(1200);
      await potret(page, "menu");
    }
    await page.locator("#buka-menu").click();
    await expect(page.locator("#lembar")).toHaveAttribute("data-posisi", "tutup");
    await expect(keSekarang).toHaveText(`Peta jam ${jam} WITA, kembali ke sekarang`);
    await page.waitForTimeout(1200);
    await expect(page.locator("html")).toHaveAttribute("data-tema", nama === "malam" ? "malam" : "siang");
    await tanpaLuberan(page);
    await potret(page, nama);
  }
  await keSekarang.click();
  await expect(keSekarang).toBeHidden();
  tanpaGalat(page);
});

test("di atas peta hanya ada tiga ikon dan atribusi", async ({ page }) => {
  await buka(page, KOSONG);
  const tombol = await page.locator("button:visible").evaluateAll((daftar) => daftar.map((e) => e.getAttribute("aria-label")));
  expect(tombol).toEqual(["Menu", "Cari tempat", "Setelan"]);
  const tertutup = await page.evaluate(() => {
    const luas = (id: string) => {
      const { width, height } = document.querySelector(id)!.getBoundingClientRect();
      return width * height;
    };
    return (luas(".ikon-atas") + luas(".sumber")) / (innerWidth * innerHeight);
  });
  expect(tertutup).toBeLessThan(0.06);

  const ringkas = page.locator(".sumber summary");
  const kotak = (await ringkas.boundingBox())!;
  await page.mouse.click(kotak.x + kotak.width / 2, kotak.y - 12);
  await expect(page.getByRole("contentinfo")).toContainText("Contains modified Copernicus Sentinel data 2024");
  await expect(page.getByRole("link", { name: "EOX IT Services GmbH" })).toBeVisible();
  await tanpaLuberan(page);
  await potret(page, "atribusi");
  tanpaGalat(page);
});

test("peta hanya mengunduh ubin Lombok", async ({ page }) => {
  const ubin: { z: number; x: number; y: number }[] = [];
  page.on("request", (r) => {
    const citra = r.url().match(/s2cloudless-2024_3857\/default\/g\/(\d+)\/(\d+)\/(\d+)\.jpg/);
    if (citra) ubin.push({ z: Number(citra[1]), y: Number(citra[2]), x: Number(citra[3]) });
  });
  await buka(page);
  expect(ubin.length).toBeGreaterThan(0);
  const bujur = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
  for (const { z, x } of ubin) {
    expect(bujur(x + 1, z)).toBeGreaterThan(115.78);
    expect(bujur(x, z)).toBeLessThan(116.8);
  }
  tanpaGalat(page);
});

test("kontrol waktu, lembar, dan gerak peta bekerja", async ({ page }) => {
  await buka(page);
  const jam = page.locator("#jam");
  const sekarang = page.locator("#sekarang");
  const lembar = page.locator("#lembar");
  await expect(lembar).toBeHidden();
  await bukaMenu(page);
  await expect(page.locator("#buka-menu")).toHaveAttribute("aria-expanded", "true");
  await expect(jam).toHaveText("12.30 WITA");
  await expect(sekarang).toBeDisabled();
  await page.locator("#penggeser").focus();
  await page.keyboard.press("ArrowRight");
  await expect(jam).toHaveText("12.35 WITA");
  await expect(page.locator("#penggeser")).toHaveAttribute("aria-valuetext", /12\.35 WITA, .*prakiraan/);
  await sekarang.click();
  await expect(jam).toHaveText("12.30 WITA");
  await expect(sekarang).toBeDisabled();
  expect(await kontrolKecil(page)).toEqual([]);

  if (!lebar()) {
    const pegangan = page.locator("#pegangan");
    await pegangan.click({ position: { x: 60, y: 30 } });
    await expect(lembar).toHaveAttribute("data-posisi", "penuh");
    await expect(pegangan).toHaveAttribute("aria-expanded", "true");
    await tungguDiam(page, 400);
    const peringatan = (await page.locator("#peringatan-aktif").boundingBox())!;
    expect((await lembar.boundingBox())!.y).toBeGreaterThanOrEqual(peringatan.y + peringatan.height - 1);
    await pegangan.press("Enter");
    await expect(lembar).toHaveAttribute("data-posisi", "setengah");
    await tungguDiam(page, 400);
    const kotak = (await pegangan.boundingBox())!;
    await page.mouse.move(kotak.x + 60, kotak.y + 20);
    await page.mouse.down();
    await page.mouse.move(kotak.x + 60, kotak.y + 600, { steps: 8 });
    await page.mouse.up();
  } else await page.locator("#tutup-lembar").click();
  await expect(lembar).toHaveAttribute("data-posisi", "tutup");
  await expect(lembar).toBeHidden();
  await expect(page.locator("#buka-menu")).toHaveAttribute("aria-expanded", "false");

  await page.locator("#buka-atur").click();
  await tungguDiam(page);
  const peta = page.locator("#peta canvas.maplibregl-canvas");
  for (const nama of ["Perbesar peta", "Perkecil peta", "Hadapkan ke utara", "Seluruh pulau"]) {
    const sebelum = nama.endsWith("peta") ? await peta.screenshot() : null;
    await page.getByRole("button", { name: nama }).click();
    await page.waitForTimeout(900);
    if (sebelum) expect((await peta.screenshot()).equals(sebelum), nama).toBe(false);
  }
  tanpaGalat(page);
});

test("kecamatan, peringatan, gempa, dan cari", async ({ page }) => {
  await buka(page);
  const tempat = page.locator("#tempat");
  const tutup = page.locator("#tutup-lembar");
  const isi = page.locator("#isi-lembar");

  await page.locator("#peringatan-aktif").click();
  await expect(isi).toContainText("Uraian contoh untuk tes.");
  await expect(isi).toContainText("Keparahan");
  await expect(isi.getByRole("link", { name: "Lihat peringatan resmi di BMKG" })).toHaveAttribute("href", /bmkg\.go\.id/);
  await page.waitForTimeout(400);
  await potret(page, "peringatan");
  await isi.getByRole("button", { name: /^Mataram/ }).click();
  await expect(tempat).toHaveText("Mataram, Kota Mataram");
  for (const bagian of ["Peringatan dini", "Rincian jam ini", "Prakiraan berikutnya", "Gempa terakhir di sekitar Lombok", "Asal data"]) await expect(isi.getByRole("heading", { name: bagian })).toBeVisible();
  await expect(isi).toContainText("bukan layanan peringatan resmi");
  await page.waitForTimeout(1200);
  await potret(page, "kecamatan");
  expect(await kontrolKecil(page)).toEqual([]);
  const lembar = page.locator("#lembar");
  await expect(tutup).toHaveText("Tutup");
  await tutup.click();
  await expect(lembar).toBeHidden();
  await expect(page.locator("#peringatan-aktif")).toBeFocused();
  await page.locator("#peringatan-aktif").click();
  await expect(page.locator("#judul-lembar")).toHaveText("Peringatan dini");
  await page.goBack();
  await expect(lembar).toBeHidden();

  await bukaMenu(page);
  await isi.locator("summary", { hasText: "Lombok Utara" }).click();
  await isi.getByRole("button", { name: /^Pemenang/ }).click();
  await expect(tempat).toHaveText("Pemenang, Lombok Utara");
  await expect(tutup).toHaveText("Kembali");
  await tutup.click();
  await expect(tempat).toHaveText("Pulau Lombok");
  await expect(isi.getByRole("button", { name: /^Pemenang/ })).toBeInViewport();
  await isi.getByRole("button", { name: /M4,1/ }).click();
  await expect(page.locator("#bacaan-lembar")).toHaveText("M4,1");
  await expect(isi).toContainText("III Lombok Utara (skala MMI)");
  await page.waitForTimeout(500);
  await potret(page, "gempa");
  await page.goBack();
  await expect(tempat).toHaveText("Pulau Lombok");
  await page.keyboard.press("Escape");
  await expect(lembar).toBeHidden();

  await page.locator("#buka-cari").click();
  const kolom = page.getByLabel("Nama desa atau kecamatan");
  await expect(kolom).toBeFocused();
  await kolom.fill("batulayar");
  await expect(isi.getByRole("status")).toContainText("tempat ditemukan");
  await page.waitForTimeout(300);
  await potret(page, "cari");
  await kolom.press("Enter");
  await expect(tempat).toHaveText("Batu Layar, Lombok Barat");
  await page.locator("#buka-cari").click();
  await kolom.fill("zzzz");
  await expect(isi.getByRole("status")).toContainText('Tidak ada tempat di Lombok yang cocok dengan "zzzz"');
  await page.keyboard.press("Escape");
  await expect(lembar).toBeHidden();

  const peta = (await page.locator("#wadah-peta").boundingBox())!;
  await tungguDiam(page);
  await page.mouse.click(peta.x + peta.width * 0.5, peta.y + peta.height * 0.5);
  await expect(lembar).toBeVisible();
  await expect(tempat).toHaveText(/, (Lombok|Kota)/);
  tanpaGalat(page);
});

test("menutup kartu mengembalikan peta, dan kartu berikutnya tetap terbuka", async ({ page }) => {
  await buka(page);
  const judul = page.locator("#judul-lembar");
  const peta = page.locator("#peta canvas.maplibregl-canvas");
  const lembar = page.locator("#lembar");
  await tungguDiam(page, 600);
  const awal = await page.evaluate(() => history.length);
  await page.locator("#peringatan-aktif").click();
  await tungguDiam(page);
  const mendekat = await peta.screenshot();
  await page.keyboard.press("Escape");
  await tungguDiam(page);
  expect((await peta.screenshot()).equals(mendekat)).toBe(false);

  await page.locator("#peringatan-aktif").click();
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    document.getElementById("buka-atur")!.click();
  });
  await tungguDiam(page, 600);
  await expect(judul).toHaveText("Setelan");
  await expect(lembar).toBeVisible();
  await page.goBack();
  await expect(lembar).toBeHidden();

  // Dua tingkat ditutup sekaligus lewat ikon, lalu riwayatnya harus kembali ke awal.
  await bukaMenu(page);
  await page.locator("#isi-lembar summary").first().click();
  await page.locator("#isi-lembar details[open] button").first().click();
  await expect(page.locator("#tutup-lembar")).toHaveText("Kembali");
  await page.locator("#buka-menu").click();
  await expect(judul).toHaveText(/^Prakiraan sekitar/);
  await page.locator("#buka-menu").click();
  await expect(lembar).toBeHidden();
  await tungguDiam(page, 400);
  expect(await page.evaluate(() => (history.state as { dalam?: number } | null)?.dalam ?? 0)).toBe(0);
  expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(awal + 2);
  tanpaGalat(page);
});

test("HP mendatar membuka lembar di samping peta", async ({ page }) => {
  test.skip(lebar(), "Desktop sudah memakai lembar samping.");
  await page.setViewportSize({ width: page.viewportSize()!.height, height: page.viewportSize()!.width });
  await buka(page);
  await tanpaLuberan(page);
  await potret(page, "mendatar");
  await bukaMenu(page);
  await tungguDiam(page);
  const [lembar, ikon] = [(await page.locator("#lembar").boundingBox())!, (await page.locator(".ikon-atas").boundingBox())!];
  expect(lembar.x + lembar.width).toBeLessThanOrEqual(page.viewportSize()!.width / 2);
  expect(lembar.x + lembar.width).toBeLessThan(ikon.x);
  await expect(page.locator("#penggeser")).toBeInViewport();
  const label = await page.locator("#garis text").evaluateAll((daftar) => daftar.map((e) => e.getBoundingClientRect()).map(({ left, right }) => ({ left, right })).sort((a, b) => a.left - b.left));
  for (let i = 1; i < label.length; i++) expect(label[i]!.left).toBeGreaterThan(label[i - 1]!.right + 4);
  await potret(page, "mendatar-menu");
  await page.locator("#isi-lembar summary").first().click();
  await page.locator("#isi-lembar details[open] button").first().click();
  await expect(page.locator("#tempat")).not.toHaveText("Pulau Lombok");
  await expect(page.locator("#bacaan-lembar")).toBeInViewport();
  await tungguDiam(page);
  await potret(page, "mendatar-kartu");
  tanpaGalat(page);
});

test("setelan mengubah peta dan tersimpan", async ({ page }) => {
  await buka(page);
  await page.locator("#buka-atur").click();
  const peta = page.locator("#peta canvas.maplibregl-canvas");
  await expect(page.getByRole("group", { name: "Lapisan peta" })).toBeVisible();
  await page.waitForTimeout(400);
  await potret(page, "setelan");
  expect(await kontrolKecil(page)).toEqual([]);

  for (const nama of ["Prakiraan cuaca per kecamatan", "Gempa di sekitar Lombok", "Wilayah peringatan dini"]) {
    const kotak = page.getByLabel(nama);
    await page.waitForTimeout(500);
    const sebelum = await peta.screenshot();
    await kotak.evaluate((e: HTMLInputElement) => e.click());
    await page.waitForTimeout(500);
    expect((await peta.screenshot()).equals(sebelum), nama).toBe(false);
    await expect(kotak).not.toBeChecked();
    await kotak.evaluate((e: HTMLInputElement) => e.click());
  }
  for (const [label, tema] of [["Gelap", "malam"], ["Terang", "siang"]] as const) {
    await page.getByLabel(label, { exact: true }).check();
    await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
  }
  for (const nilai of ["ringan", "sedang", "tinggi", "otomatis"]) {
    await page.locator(`input[value="${nilai}"][name="kualitas"]`).check();
    await expect(page.locator('input[name="kualitas"][value="otomatis"] + span')).toContainText("kini");
  }
  await page.getByLabel("Gelap", { exact: true }).check();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "malam");
  tanpaGalat(page);
});

test("ukur kelancaran menghasilkan angka dan bisa disalin", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await buka(page);
  await page.locator("#buka-atur").click();
  await page.locator("#mulai-ukur").click();
  await expect(page.locator("#hasil")).toContainText(/Median \d+ fps/, { timeout: 25_000 });
  await page.locator("#salin").click();
  await expect(page.locator("#salin")).toHaveText("Hasil tersalin");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/Median \d+ fps/);
  tanpaGalat(page);
});

test("keadaan kosong tidak menyebut aman", async ({ page }) => {
  await buka(page, KOSONG);
  await expect(page.locator("#peringatan-aktif")).toBeHidden();
  await bukaMenu(page);
  await expect(page.locator("#bacaan-lembar")).toHaveText("Belum ada data");
  const isi = page.locator("#isi-lembar");
  await expect(isi).toContainText("Tidak ada peringatan untuk Lombok pada daftar BMKG untuk 12.30 WITA. Dicek");
  await expect(isi).toContainText("Belum ada data gempa dalam 500 km");
  await expect(page.locator("body")).not.toContainText(/\baman\b/i);
  await page.waitForTimeout(300);
  await potret(page, "kosong");
  tanpaGalat(page);
});

test("keadaan memuat dan data terlambat ditulis apa adanya", async ({ page }) => {
  await pasangContoh(page, LAMA, "gagal");
  let lepas = () => {};
  const tahan = new Promise<void>((selesai) => (lepas = selesai));
  await page.route("**/api/*", async (rute) => {
    await tahan;
    await rute.fallback();
  });
  await page.goto("/");
  await bukaMenu(page);
  await expect(page.locator("#ket-lembar")).toHaveText("Mengambil prakiraan BMKG");
  await expect(page.locator("#isi-lembar")).toContainText("Mengambil data peringatan dini dari BMKG");
  await potret(page, "memuat");
  lepas();
  await expect(page.locator('#isi-lembar [data-status="terlambat"]')).toHaveCount(3);
  await expect(page.locator("#isi-lembar")).toContainText("diambil 09.30 WITA");
});

test("semua sumber gagal tetap memberi jalan keluar", async ({ page }) => {
  await buka(page, "gagal", "gagal");
  await bukaMenu(page);
  const isi = page.locator("#isi-lembar");
  await expect(isi).toContainText("Data peringatan dini gagal diambil. Dicoba lagi otomatis", { timeout: 15_000 });
  await expect(page.locator('#isi-lembar [data-status="gagal"]')).toHaveCount(3);
  await expect(page.locator("#ket-lembar")).toHaveText("Prakiraan BMKG gagal diambil, dicoba lagi otomatis");
  await expect(isi.getByRole("link", { name: "Lihat peringatan dini di BMKG" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/\baman\b/i);
  await potret(page, "data-gagal");
});

test("tanpa salinan server, kecamatan utama diambil langsung dari BMKG", async ({ page }) => {
  await pasangContoh(page, "gagal");
  await page.route("https://www.bmkg.go.id/publik/cuaca/**", (rute) =>
    rute.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { data: [{ cuaca: [[{ datetime: "2026-12-27T04:00:00Z", t: 29, weather: 3, weather_desc: "Berawan", hu: 77, ws: 9, wd: "W", tcc: 80, analysis_date: "2026-12-26T12:00:00" }]] }] },
    }),
  );
  await page.goto("/");
  await bukaMenu(page);
  await expect(page.locator("#bacaan-lembar")).toHaveText("29°", { timeout: 10_000 });
  await expect(page.locator("#ket-lembar")).toHaveText("Tanpa hujan di 9 kecamatan yang ada datanya", { timeout: 20_000 });
});

test("ketukan tetap membuka kecamatan walau batasnya belum tergambar", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  // Label cuaca juga bisa diketuk, jadi dimatikan supaya yang diuji hanya perhitungan batasnya.
  await page.addInitScript(() => localStorage.setItem("garis-rinjani", JSON.stringify({ lapisan: { cuaca: false } })));
  let permintaan = 0;
  await page.route("**/data/kecamatan.json", (rute) => (permintaan++ ? rute.continue() : rute.abort()));
  await page.goto("/");
  await expect(page.locator("#isi-pesan")).toHaveText(/batas kecamatan/, { timeout: 25_000 });
  await page.waitForTimeout(1500);
  const peta = (await page.locator("#wadah-peta").boundingBox())!;
  await page.mouse.click(peta.x + peta.width * 0.5, peta.y + peta.height * 0.5);
  await expect(page.locator("#tempat")).toHaveText(/, (Lombok|Kota)/);
  expect(permintaan).toBe(2);
});

test("halaman yang tidak ada memberi jalan pulang", async ({ page }) => {
  await page.goto("/404");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Halaman tidak ditemukan");
  await page.getByRole("link", { name: "Buka peta Lombok" }).click();
  await expect(page.locator("#buka-menu")).toBeVisible();
});

test("hujan hanya saat prakiraan hujan, dan diam bila gerak dikurangi", async ({ page }) => {
  await buka(page);
  await page.locator("#buka-atur").click();
  await page.locator('input[value="tinggi"]').check();
  await page.locator("#buka-cari").click();
  await page.getByLabel("Nama desa atau kecamatan").fill("Mataram");
  await page.getByLabel("Nama desa atau kecamatan").press("Enter");
  const ket = page.locator("#ket-lembar");
  const terlihat = { hujan: false, kering: false };
  for (const menit of [540, 720, 900, 1080]) {
    await page.locator("#penggeser").fill(String(menit));
    await page.waitForTimeout(400);
    const hujan = /Hujan/.test((await ket.textContent())!);
    terlihat[hujan ? "hujan" : "kering"] = true;
    await expect(page.locator("canvas.hujan")).toHaveCount(hujan ? 1 : 0);
    if (hujan) await potret(page, "hujan");
  }
  expect(terlihat).toEqual({ hujan: true, kering: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const menit of [540, 720, 900, 1080]) {
    await page.locator("#penggeser").fill(String(menit));
    await page.waitForTimeout(200);
    await expect(page.locator("canvas.hujan")).toHaveCount(0);
  }
});

test("teks 200% dan layar 320 tidak memotong isi", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await buka(page);
  await tanpaLuberan(page);
  await potret(page, "320");
  await page.addStyleTag({ content: "html{font-size:200%}" });
  await bukaMenu(page);
  await tungguDiam(page, 600);
  await tanpaLuberan(page);
  await potret(page, "teks-200");
  await page.locator("#sekarang").scrollIntoViewIfNeeded();
  await expect(page.locator("#sekarang")).toBeInViewport();
  await page.locator("#isi-lembar .penafian a").scrollIntoViewIfNeeded();
  await expect(page.locator("#isi-lembar .penafian a")).toBeInViewport();
});

test("urutan Tab mengikuti urutan tampilan", async ({ page }) => {
  await buka(page);
  const jejakTab = async (sampai: string) => {
    const jejak: string[] = [];
    for (let i = 0; i < 40 && jejak.at(-1) !== sampai; i++) {
      await page.keyboard.press("Tab");
      jejak.push(
        await page.evaluate(() => {
          const e = document.activeElement as HTMLElement;
          return e.id || e.className || e.tagName;
        }),
      );
    }
    return jejak;
  };
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement).blur());
  expect(await jejakTab("SUMMARY")).toEqual(["buka-menu", "buka-cari", "buka-atur", "peringatan-aktif", "maplibregl-canvas", "SUMMARY"]);

  await bukaMenu(page);
  await expect(page.locator("#judul-lembar")).toBeFocused();
  await page.locator("#penggeser").fill("900");
  await expect(page.locator("#sekarang")).toBeEnabled();
  await page.locator("#judul-lembar").focus();
  expect(await jejakTab("penggeser")).toEqual(["tutup-lembar", "sekarang", "penggeser"]);
});

test("ubin yang gagal sesaat dicoba ulang tanpa pesan", async ({ page }) => {
  let ditolak = 0;
  await page.route("https://tiles.maps.eox.at/**", (rute) => (ditolak++ < 3 ? rute.abort() : rute.continue()));
  await buka(page);
  await page.waitForTimeout(4000);
  await expect(page.locator("#pesan")).toBeHidden();
  expect(ditolak).toBeGreaterThan(3);
  tanpaGalatKode(page);
});

test("citra yang terus gagal disebutkan namanya", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  await page.route("https://tiles.maps.eox.at/**", (rute) => rute.abort());
  await page.goto("/");
  await expect(page.locator("#isi-pesan")).toHaveText(/Belum bisa mengambil .*citra satelit/, { timeout: 25_000 });
  await potret(page, "citra-gagal");
  await Promise.all([page.waitForEvent("load"), page.locator("#muat-ulang").click()]);
});

test("pesan ubin gagal hilang sendiri saat jaringan pulih", async ({ page }) => {
  let putus = true;
  await pasangContoh(page, LENGKAP);
  await page.route("https://tiles.maps.eox.at/**", (rute) => (putus ? rute.abort() : rute.continue()));
  const galat: string[] = [];
  page.on("pageerror", (e) => galat.push(e.message));
  await page.goto("/");
  await expect(page.locator("#isi-pesan")).toHaveText(/citra satelit/, { timeout: 25_000 });
  putus = false;
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 20_000 });
  expect(galat).toEqual([]);
});

test("tanpa WebGL2 datanya tetap bisa dibaca", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  await page.addInitScript(() => {
    const asli = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, jenis: string, ...sisa: unknown[]) {
      return jenis.startsWith("webgl") ? null : (asli as Function).call(this, jenis, ...sisa);
    } as typeof asli;
  });
  await page.goto("/");
  await expect(page.locator("#isi-pesan")).toHaveText(/WebGL2 tidak tersedia/);
  await expect(page.locator("#lembar")).toBeVisible();
  await page.locator("#isi-lembar summary", { hasText: "Lombok Utara" }).click();
  await page.locator("#isi-lembar").getByRole("button", { name: /^Bayan/ }).click();
  await expect(page.locator("#tempat")).toHaveText("Bayan, Lombok Utara");
  await potret(page, "tanpa-webgl");
  await page.locator("#buka-atur").click();
  await expect(page.locator("#mulai-ukur")).toBeDisabled();
});

test("halaman sumber data memuat semua atribusi", async ({ page }) => {
  await buka(page);
  await page.locator(".sumber summary").click();
  await page.getByRole("contentinfo").getByRole("link", { name: "Sumber data" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sumber data dan lisensi");
  for (const nama of ["BMKG", "EOX IT Services GmbH", "Mapterhorn", "OpenFreeMap", "OpenStreetMap", "wilayah_boundaries", "SunCalc", "MapLibre", "Archivo"]) await expect(page.locator("main")).toContainText(nama);
  await tanpaLuberan(page);
  await potret(page, "sumber");
  await page.getByRole("link", { name: "Kembali ke peta" }).click();
  await expect(page.locator("#buka-menu")).toBeVisible();
});
