import { expect, test, type Locator } from "@playwright/test";
import { buka, bukaMenu, gulirKe, kontrolKecil, lebar, petaDiam, potret, tanpaGalat, tanpaLuberan, tungguDiam } from "./alat";
import { KOSONG, LAMA, LENGKAP, pasangContoh } from "./contoh";

test.use({ serviceWorkers: "block" });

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
  // Termasuk satu baris jam citra awan.
  await expect(page.locator("#catatan-citra")).toHaveText("Awan 12.00 WITA, NASA");
  expect(tertutup).toBeLessThan(0.08);

  const ringkas = page.locator(".sumber summary");
  const kotak = (await ringkas.boundingBox())!;
  // Daerah sentuhnya mulai 8px di bawah kotak dan setinggi 48px, walau kotaknya lebih tipis.
  await page.mouse.click(kotak.x + kotak.width / 2, kotak.y + kotak.height + 8 - 47);
  await expect(page.getByRole("contentinfo")).toContainText("Contains modified Copernicus Sentinel data 2024");
  await expect(page.getByRole("link", { name: "EOX IT Services GmbH" })).toBeVisible();
  await tanpaLuberan(page);
  await potret(page, "atribusi");
  tanpaGalat(page);
});

test("peta hanya mengunduh ubin Lombok", async ({ page }) => {
  const ubin: { z: number; x: number; y: number }[] = [];
  let dariEox = 0;
  page.on("request", (r) => {
    const citra = r.url().match(/\/citra\/2024\/(\d+)\/(\d+)\/(\d+)\.jpg/);
    if (citra) ubin.push({ z: Number(citra[1]), x: Number(citra[2]), y: Number(citra[3]) });
    if (r.url().startsWith("https://tiles.maps.eox.at/")) dariEox++;
  });
  await buka(page);
  expect(ubin.length).toBeGreaterThan(0);
  expect(dariEox).toBe(0);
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

  // Pop up berdiri di tengah, di bawah peringatan, dan tidak menutupi atribusinya.
  await tungguDiam(page, 400);
  const [kotak, peringatan, sumber] = [(await lembar.boundingBox())!, (await page.locator("#peringatan-aktif").boundingBox())!, (await page.locator(".sumber").boundingBox())!];
  expect(kotak.y).toBeGreaterThanOrEqual(peringatan.y + peringatan.height);
  expect(kotak.y + kotak.height).toBeLessThanOrEqual(sumber.y);
  expect(kotak.x).toBeGreaterThanOrEqual(8);
  expect(kotak.x + kotak.width).toBeLessThanOrEqual(page.viewportSize()!.width - 8);
  expect(Math.abs(kotak.x + kotak.width / 2 - page.viewportSize()!.width / 2)).toBeLessThanOrEqual(1);
  await page.locator("#tutup-lembar").click();
  await expect(lembar).toHaveAttribute("data-posisi", "tutup");
  await expect(lembar).toBeHidden();
  await expect(page.locator("#buka-menu")).toHaveAttribute("aria-expanded", "false");

  await page.locator("#buka-atur").click();
  await tungguDiam(page);
  for (const nama of ["Perbesar peta", "Perkecil peta", "Hadapkan ke utara", "Seluruh pulau"]) {
    const sebelum = nama.endsWith("peta") ? await petaDiam(page) : null;
    await page.getByRole("button", { name: nama }).click();
    await page.waitForTimeout(900);
    if (sebelum) expect((await petaDiam(page)).equals(sebelum), nama).toBe(false);
  }
  tanpaGalat(page);
});

test("kecamatan, peringatan, gempa, dan cari", async ({ page }) => {
  // Pin berita contoh ada di tengah peta, padahal yang diketuk di akhir uji ini kecamatannya.
  await page.addInitScript(() => localStorage.setItem("garis-rinjani", JSON.stringify({ mode: "harian", lapisan: { berita: false } })));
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
  await isi.locator("summary", { hasText: /^Gempa$/ }).click();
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
  const lembar = page.locator("#lembar");
  await tungguDiam(page, 600);
  const awal = await page.evaluate(() => history.length);
  await page.locator("#peringatan-aktif").click();
  await tungguDiam(page);
  const mendekat = await petaDiam(page);
  await page.keyboard.press("Escape");
  await tungguDiam(page);
  expect((await petaDiam(page)).equals(mendekat)).toBe(false);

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

test("tiga ikon membuka pop up yang tumbuh dari tombolnya dan saling menggantikan", async ({ page }) => {
  await buka(page);
  const lembar = page.locator("#lembar");
  const asal = () => lembar.evaluate((e) => {
    const kotak = document.getElementById("ruang-lembar")!.getBoundingClientRect();
    const [x, y] = (e as HTMLElement).style.transformOrigin.split(" ").map(parseFloat);
    return { x: kotak.left + (e as HTMLElement).offsetLeft + x!, y: kotak.top + (e as HTMLElement).offsetTop + y! };
  });
  for (const [id, judul] of [["buka-menu", /^Prakiraan sekitar/], ["buka-cari", "Cari tempat"], ["buka-atur", "Setelan"]] as const) {
    const tombol = page.locator(`#${id}`);
    const kotak = (await tombol.boundingBox())!;
    await tombol.click();
    await expect(page.locator("#judul-lembar")).toHaveText(judul);
    await expect(tombol).toHaveAttribute("aria-expanded", "true");
    const titik = await asal();
    expect(Math.abs(titik.x - (kotak.x + kotak.width / 2))).toBeLessThanOrEqual(2);
    expect(Math.abs(titik.y - (kotak.y + kotak.height / 2))).toBeLessThanOrEqual(2);
    await tombol.click();
    await expect(lembar).toBeHidden();
  }
  await page.locator("#buka-menu").click();
  await page.locator("#buka-atur").click();
  await expect(page.locator("#judul-lembar")).toHaveText("Setelan");
  await expect(page.locator("#tutup-lembar")).toHaveText("Tutup");
  await expect(page.locator("#buka-menu")).toHaveAttribute("aria-expanded", "false");

  // Ketukan di luar kotak menutup pop up.
  await tungguDiam(page);
  await page.mouse.click(12, 12);
  await expect(lembar).toBeHidden();
  tanpaGalat(page);
});

test("peta buram di balik pop up, terangkat saat jamnya diubah, dan tajam selama cerita", async ({ page }) => {
  // Hujan yang bergerak membuat dua potret peta yang sama selalu berbeda.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page);
  const tirai = page.locator("#tirai");
  await expect(tirai).toBeHidden();
  await bukaMenu(page);
  await expect(tirai).toHaveAttribute("data-keadaan", "buram");
  expect(await tirai.evaluate((e) => getComputedStyle(e).backdropFilter)).toBe("blur(8px)");
  await tungguDiam(page, 600);
  await potret(page, "tengah-menu");
  await page.locator("#penggeser").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tirai).toHaveAttribute("data-keadaan", "intip");
  await tungguDiam(page, 400);
  await potret(page, "tengah-intip");
  await expect(tirai).toHaveAttribute("data-keadaan", "buram");

  // Atribusi dan ikon berdiri di atas tirai, jadi keduanya tetap bisa diketuk.
  await page.locator(".sumber summary").click();
  await expect(page.locator(".sumber")).toHaveAttribute("open", "");
  await page.locator(".sumber summary").click();
  const cerita = page.locator("#isi-lembar").getByRole("button", { name: /^Hutan Rinjani/ });
  await gulirKe(cerita);
  await cerita.click();
  await expect(tirai).toBeHidden();
  await tungguDiam(page);
  await potret(page, "tepi-cerita");
  await page.keyboard.press("Escape");
  await expect(tirai).toHaveAttribute("data-keadaan", "buram");
  await page.keyboard.press("Escape");
  await expect(tirai).toBeHidden();

  await page.locator("#peringatan-aktif").click();
  await tungguDiam(page);
  await potret(page, "tengah-detail");
  const dekat = await petaDiam(page);
  await page.getByRole("button", { name: "Lihat di peta" }).click();
  await expect(page.locator("#lembar")).toBeHidden();
  await tungguDiam(page);
  expect((await petaDiam(page)).equals(dekat), "kamera dan bidang peringatannya tetap").toBe(true);
  await page.locator("#buka-cari").click();
  await tungguDiam(page, 600);
  await potret(page, "tengah-cari");
  tanpaGalat(page);
});

test("gerak kecil berhenti pada reduced motion", async ({ page }) => {
  const gerak = () => page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== 0).length);
  for (const [setelan, ada] of [["no-preference", true], ["reduce", false]] as const) {
    await page.emulateMedia({ reducedMotion: setelan });
    await buka(page);
    await page.waitForTimeout(600);
    expect(await gerak(), "diam saat tidak disentuh").toBe(0);
    await page.locator("#buka-menu").evaluate((e: HTMLElement) => e.click());
    expect((await gerak()) > 0, setelan).toBe(ada);
    await page.waitForTimeout(600);
    expect(await gerak(), "selesai sendiri").toBe(0);
    await page.getByRole("button", { name: "Bencana" }).evaluate((e: HTMLElement) => e.click());
    expect((await gerak()) > 0, setelan).toBe(ada);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

test("HP mendatar membuka pop up di samping ikon", async ({ page }) => {
  test.skip(lebar(), "Hanya untuk layar pendek.");
  await page.setViewportSize({ width: page.viewportSize()!.height, height: page.viewportSize()!.width });
  await buka(page);
  await tanpaLuberan(page);
  await potret(page, "mendatar");
  await bukaMenu(page);
  await tungguDiam(page);
  const [lembar, ikon] = [(await page.locator("#lembar").boundingBox())!, (await page.locator(".ikon-atas").boundingBox())!];
  expect(lembar.x + lembar.width).toBeLessThan(ikon.x);
  expect(Math.abs(lembar.x + lembar.width / 2 - page.viewportSize()!.width / 2)).toBeLessThanOrEqual(1);
  const atribusi = (await page.locator(".sumber").boundingBox())!;
  expect(lembar.y + lembar.height).toBeLessThanOrEqual(atribusi.y);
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
  // Tetes hujan yang bergerak membuat potret peta selalu berbeda.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page);
  await page.locator("#buka-atur").click();
  await expect(page.getByRole("group", { name: "Lapisan peta" })).toBeVisible();
  await page.waitForTimeout(400);
  await potret(page, "setelan");
  expect(await kontrolKecil(page)).toEqual([]);

  // Cahaya malam tidak tampak siang hari, jadi diuji sendiri di lapisan.spec.ts.
  for (const [nama, awal] of [["Prakiraan cuaca per kecamatan", true], ["Awan dari satelit", true], ["Ombak dan angin laut", false], ["Kualitas udara", false], ["Gempa di sekitar Lombok", false], ["Wilayah peringatan dini", false], ["Titik panas", false], ["Status Gunung Rinjani", false], ["Lalu lintas", true], ["Berita per lokasi", true], ["Pesawat dan Bandara Lombok", false]] as const) {
    const kotak = page.getByLabel(nama, { exact: true });
    await expect(kotak).toBeChecked({ checked: awal });
    const sebelum = await petaDiam(page);
    await kotak.evaluate((e: HTMLInputElement) => e.click());
    await page.waitForTimeout(300);
    expect((await petaDiam(page)).equals(sebelum), nama).toBe(false);
    await expect(kotak).toBeChecked({ checked: !awal });
    await kotak.evaluate((e: HTMLInputElement) => e.click());
    await page.waitForTimeout(300);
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
  for (const topik of ["Ombak dan angin laut", "Kualitas udara", "Gempa", "Titik panas"]) await isi.locator("summary", { hasText: new RegExp(`^${topik}$`) }).click();
  await expect(isi).toContainText("Belum ada data gempa dalam 500 km");
  await expect(isi).toContainText("Tidak ada titik panas di Lombok pada data NASA FIRMS untuk 24 jam sebelum 12.30 WITA");
  await expect(isi).toContainText("Belum ada data untuk jam ini");
  await expect(page.locator("#gempa-baru")).toBeHidden();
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
  await expect(page.locator("#ket-lembar")).toHaveText("Mengambil data prakiraan cuaca dari BMKG");
  await expect(page.locator("#isi-lembar")).toContainText("Mengambil data peringatan dini dari BMKG");
  await potret(page, "memuat");
  lepas();
  await expect(page.locator('#isi-lembar [data-status="terlambat"]')).toHaveCount(9);
  await expect(page.locator("#isi-lembar")).toContainText("diambil 09.30 WITA");
});

test("semua sumber gagal tetap memberi jalan keluar", async ({ page }) => {
  await buka(page, "gagal", "gagal");
  await bukaMenu(page);
  const isi = page.locator("#isi-lembar");
  await expect(isi).toContainText("Data peringatan dini gagal diambil. Dicoba lagi otomatis", { timeout: 15_000 });
  await expect(page.locator('#isi-lembar [data-status="gagal"]')).toHaveCount(11);
  await expect(page.locator("#jam-awan")).toHaveText("Gagal diambil dari NASA. Dicoba lagi otomatis");
  await expect(page.locator("#ket-lembar")).toHaveText("Data prakiraan cuaca gagal diambil dari BMKG, dicoba lagi otomatis");
  await expect(isi.getByRole("link", { name: "Lihat peringatan dini di BMKG" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/\baman\b/i);
  await tungguDiam(page);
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
  // Label cuaca dan pin berita juga bisa diketuk, jadi dimatikan supaya yang diuji hanya perhitungan batasnya.
  await page.addInitScript(() => localStorage.setItem("garis-rinjani", JSON.stringify({ mode: "harian", lapisan: { cuaca: false, berita: false } })));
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

test("hujan hanya saat prakiraan hujan, bisa dimatikan, dan diam bila gerak dikurangi", async ({ page }) => {
  await buka(page);
  await page.locator("#buka-atur").click();
  await page.locator('input[value="tinggi"]').check();
  const keMataram = async () => {
    await page.locator("#buka-cari").click();
    await page.getByLabel("Nama desa atau kecamatan").fill("Mataram");
    await page.getByLabel("Nama desa atau kecamatan").press("Enter");
  };
  await keMataram();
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

  const gerak = page.getByLabel("Hujan turun dan pesawat meluncur");
  const jumlahHujan = async () => {
    let jumlah = 0;
    for (const menit of [540, 720, 900, 1080]) {
      await page.locator("#penggeser").fill(String(menit));
      await page.waitForTimeout(400);
      jumlah += await page.locator("canvas.hujan").count();
    }
    return jumlah;
  };
  await page.locator("#buka-atur").click();
  await gerak.uncheck();
  await keMataram();
  expect(await jumlahHujan(), "dimatikan lewat Setelan").toBe(0);
  await page.locator("#buka-atur").click();
  await gerak.check();
  await keMataram();
  expect(await jumlahHujan(), "dinyalakan lagi").toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const menit of [540, 720, 900, 1080]) {
    await page.locator("#penggeser").fill(String(menit));
    await page.waitForTimeout(200);
    await expect(page.locator("canvas.hujan")).toHaveCount(0);
  }
  await page.locator("#buka-atur").click();
  await expect(gerak).toBeDisabled();
});

test("sorotan tetikus terbaca tanpa mengenali warna", async ({ page }) => {
  test.skip(!lebar(), "Hanya untuk layar dengan tetikus.");
  await buka(page);
  const tebal = async (sasaran: Locator) => {
    await gulirKe(sasaran);
    const gaya = () => sasaran.evaluate((e) => getComputedStyle(e).boxShadow);
    await page.mouse.move(5, 5);
    const biasa = await gaya();
    await sasaran.hover();
    return biasa === "none" && (await gaya()) !== "none";
  };
  await bukaMenu(page);
  for (const css of [".pilih-mode button", "#hari", "#isi-lembar summary"]) expect(await tebal(page.locator(css).first()), css).toBe(true);
  await page.locator("#isi-lembar summary").first().click();
  expect(await tebal(page.locator("#isi-lembar .tombol-baris:visible").first()), "baris").toBe(true);
  await page.locator("#buka-atur").click();
  expect(await tebal(page.locator(".pilihan").first()), "pilihan").toBe(true);
});

test("teks 200% dan layar 320 tidak memotong isi", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await buka(page);
  // Isi lembar disusun ulang saat citra awan tiba, jadi ditunggu dulu sebelum digulung.
  await expect(page.locator("#catatan-citra")).toHaveText("Awan 12.00 WITA, NASA");
  await tanpaLuberan(page);
  await potret(page, "320");
  await page.addStyleTag({ content: "html{font-size:200%}" });
  await bukaMenu(page);
  await tungguDiam(page, 600);
  await tanpaLuberan(page);
  await potret(page, "teks-200");
  await page.locator("#sekarang").scrollIntoViewIfNeeded();
  await expect(page.locator("#sekarang")).toBeInViewport();
  await gulirKe(page.locator("#isi-lembar .penafian a"));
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
          return e.id || e.className || (e.closest(".pilih-mode") && e.textContent) || e.tagName;
        }),
      );
    }
    return jejak;
  };
  await page.locator("body").evaluate(() => (document.activeElement as HTMLElement).blur());
  expect(await jejakTab("SUMMARY")).toEqual(["buka-menu", "buka-cari", "buka-atur", "peringatan-aktif", "gempa-baru", "maplibregl-canvas", "SUMMARY"]);

  await bukaMenu(page);
  await expect(page.locator("#judul-lembar")).toBeFocused();
  await page.locator("#penggeser").fill("900");
  await expect(page.locator("#sekarang")).toBeEnabled();
  await page.locator("#judul-lembar").focus();
  expect(await jejakTab("Lalu lintas")).toEqual(["tutup-lembar", "Harian", "Bencana", "Wisata", "Malam", "sekarang", "penggeser", "hari-lalu", "hari", "hari-depan", "Satelit", "Klasik", "Lalu lintas"]);
});

test("ubin yang gagal sesaat dicoba ulang tanpa pesan", async ({ page }) => {
  let ditolak = 0;
  await pasangContoh(page, LENGKAP);
  await page.route("**/citra/2024/**", (rute) => (ditolak++ < 3 ? rute.abort() : rute.fallback()));
  const galat: string[] = [];
  page.on("pageerror", (e) => galat.push(e.message));
  await page.goto("/");
  await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
  await page.waitForTimeout(4000);
  await expect(page.locator("#pesan")).toBeHidden();
  expect(ditolak).toBeGreaterThan(3);
  expect(galat).toEqual([]);
});

test("citra yang terus gagal disebutkan namanya", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  await page.route("**/citra/2024/**", (rute) => rute.abort());
  await page.goto("/");
  await expect(page.locator("#isi-pesan")).toHaveText(/Belum bisa mengambil .*citra satelit/, { timeout: 25_000 });
  await potret(page, "citra-gagal");
  await Promise.all([page.waitForEvent("load"), page.locator("#muat-ulang").click()]);
});

test("pesan ubin gagal hilang sendiri saat jaringan pulih", async ({ page }) => {
  let putus = true;
  await pasangContoh(page, LENGKAP);
  await page.route("**/citra/2024/**", (rute) => (putus ? rute.abort() : rute.fallback()));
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
  for (const nama of ["BMKG", "EOX IT Services GmbH", "Mapterhorn", "OpenFreeMap", "OpenStreetMap", "wilayah_boundaries", "NASA GIBS", "NASA FIRMS", "Open-Meteo", "CAMS", "TomTom", "Bandara Internasional Lombok", "adsb.fi", "ANTARA NTB", "YouTube", "MAGMA Indonesia", "SunCalc", "MapLibre", "Archivo"]) await expect(page.locator("main")).toContainText(nama);
  await tanpaLuberan(page);
  await potret(page, "sumber");
  await page.getByRole("link", { name: "Kembali ke peta" }).click();
  await expect(page.locator("#buka-menu")).toBeVisible();
});
