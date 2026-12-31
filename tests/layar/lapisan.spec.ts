import { expect, test, type Page } from "@playwright/test";
import { TITIK_LAUT, TITIK_UDARA } from "../../bersama/lingkungan";
import { bedaPiksel, buka, bukaMenu, gulirKe, kontrolKecil, lebar, lihatDiPeta, petaDiam, pilihMode, potret, tanpaGalat, tanpaLuberan, tungguDiam } from "./alat";
import { KINI, LENGKAP, pasangContoh, pasangNasa } from "./contoh";

test.use({ serviceWorkers: "block" });

const catatanCitra = (halaman: Page) => halaman.locator("#catatan-citra");

test("empat mode mengganti peta, bacaan utama, dan isi lembar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page);
  await bukaMenu(page);
  const isi = page.locator("#isi-lembar");
  const mode = page.locator("#pilih-mode");
  await expect(mode.getByRole("button", { name: "Harian" })).toHaveAttribute("aria-pressed", "true");
  let sebelum = await petaDiam(page);
  for (const [nama, bacaan, bagian] of [
    ["Bencana", "1 peringatan", ["Gempa", "Titik panas", "Gunung Rinjani"]],
    ["Wisata", "0,5 sampai 2,6 m", ["Prakiraan per kecamatan", "Ombak dan angin laut", "Kualitas udara", "Pesawat dan Bandara Lombok"]],
    ["Harian", /^\d+° sampai \d+°$/, ["Prakiraan per kecamatan", "Awan dari satelit", "Lalu lintas", "Berita Lombok"]],
  ] as const) {
    await pilihMode(page, nama);
    await expect(mode.locator('[aria-pressed="true"]')).toHaveText(nama);
    await expect(page.locator("#bacaan-lembar")).toHaveText(bacaan);
    for (const judul of ["Peringatan dini", ...bagian]) await expect(isi.getByRole("heading", { name: judul, exact: true })).toBeVisible();
    await expect(isi).toContainText("bukan layanan peringatan resmi");
    await page.waitForTimeout(500);
    const baru = await petaDiam(page);
    expect(baru.equals(sebelum), nama).toBe(false);
    sebelum = baru;
    expect(await kontrolKecil(page)).toEqual([]);
    await tanpaLuberan(page);
    await potret(page, `mode-${nama.toLowerCase()}-menu`);
    await page.locator("#buka-menu").click();
    await tungguDiam(page, 1000);
    await potret(page, `mode-${nama.toLowerCase()}`);
    await bukaMenu(page);
    await tungguDiam(page, 1000);
    sebelum = await petaDiam(page);
  }
  await pilihMode(page, "Wisata");
  await page.reload();
  await bukaMenu(page);
  await expect(mode.locator('[aria-pressed="true"]')).toHaveText("Wisata");
  tanpaGalat(page);
});

test("mode Harian, Bencana, dan Wisata tetap terbaca malam hari", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page);
  await bukaMenu(page);
  await page.locator("#penggeser").fill("1230");
  await expect(page.locator("#jam")).toHaveText("20.30 WITA");
  await expect(page.locator("html")).toHaveAttribute("data-tema", "malam");
  for (const nama of ["Bencana", "Wisata", "Harian"]) {
    await pilihMode(page, nama);
    await expect(page.locator("#jam")).toHaveText("20.30 WITA");
    await expect(page.locator("#bacaan-lembar")).not.toBeEmpty();
    await tungguDiam(page, 600);
    await tanpaLuberan(page);
    await potret(page, `mode-${nama.toLowerCase()}-malam-hari`);
  }
  tanpaGalat(page);
});

test("mode Malam di siang hari memindahkan jam, lalu mengembalikannya", async ({ page }) => {
  // Malam terbaru dibuat bolong, jadi yang dipakai harus malam sebelumnya beserta tanggalnya.
  await pasangContoh(page, LENGKAP);
  await buka(page);
  await pasangNasa(page, { malamGelap: ["2026-12-25"] });
  await bukaMenu(page);
  const jam = page.locator("#jam");
  await expect(jam).toHaveText("12.30 WITA");
  await pilihMode(page, "Malam");
  await expect(jam).toHaveText("20.00 WITA");
  await expect(page.locator("#catatan-mode")).toContainText("Jam peta dipindah ke 20.00 WITA");
  await expect(page.locator("html")).toHaveAttribute("data-tema", "malam");
  await expect(catatanCitra(page)).toHaveText("Cahaya malam 24 Des, ilustrasi satelit sekitar 500 m");
  await expect(page.locator("#isi-lembar")).toContainText("Ilustrasi dari data satelit, resolusi sekitar 500 m");
  await expect(page.locator("#jam-awan")).toHaveText("Belum ada untuk jam ini. Citra terbaru 12.00 WITA");
  await expect(page.locator("#bacaan-lembar")).toHaveText("70%");
  await tungguDiam(page, 600);
  await potret(page, "mode-malam-menu");
  await page.locator("#buka-menu").click();
  await tungguDiam(page);
  await tanpaLuberan(page);
  await potret(page, "mode-malam");

  await bukaMenu(page);
  await pilihMode(page, "Harian");
  await expect(jam).toHaveText("12.30 WITA");
  await expect(page.locator("#catatan-mode")).toHaveText("");
  await expect(catatanCitra(page)).toHaveText("Awan 12.00 WITA, NASA");

  await pilihMode(page, "Malam");
  await page.locator("#penggeser").fill("300");
  await expect(page.locator("#catatan-mode")).toHaveText("");
  await pilihMode(page, "Bencana");
  await expect(jam).toHaveText("05.00 WITA");
  tanpaGalat(page);
});

test("isi yang berganti di tengah ketukan tidak menghilangkan ketukannya", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  const [bacaan, lipatan] = [page.locator("#jam"), page.locator("#isi-lembar details", { hasText: "Lombok Barat" }).first()];
  const judul = lipatan.locator("summary");
  await gulirKe(judul);
  await judul.hover();
  await page.mouse.down();
  await page.locator("#penggeser").evaluate((e: HTMLInputElement) => {
    e.value = "1080";
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(bacaan).toHaveText("18.00 WITA");
  await page.waitForTimeout(200);
  await page.mouse.up();
  await expect(lipatan).toHaveAttribute("open", "");
  await expect(page.locator("#judul-lembar")).toHaveText(/18\.00 WITA/);
  await page.waitForTimeout(300);
  await expect(lipatan).toHaveAttribute("open", "");
  tanpaGalat(page);
});

test("lapisan keenam diberi tahu di menu dan setelan", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  await pilihMode(page, "Bencana");
  const isi = page.locator("#isi-lembar");
  await isi.locator("summary", { hasText: "Cahaya malam" }).click();
  await isi.getByRole("button", { name: "Tampilkan cahaya malam di peta" }).click();
  await expect(page.locator("#catatan-mode")).toContainText("6 lapisan menyala");
  await expect(isi).toContainText("Tampak setelah matahari terbenam. Jam peta kini 12.30 WITA");
  await page.locator("#buka-atur").click();
  await expect(isi.getByText("6 lapisan menyala")).toBeVisible();
  await page.getByLabel("Titik panas").uncheck();
  await expect(isi.getByText("lapisan menyala")).toBeHidden();
  tanpaGalat(page);
});

test("lembar laut, udara, titik panas, dan Rinjani lengkap dengan sumbernya", async ({ page }) => {
  await buka(page);
  await bukaMenu(page);
  const isi = page.locator("#isi-lembar");
  const tempat = page.locator("#tempat");
  for (const [mode, tombol, nama, bacaan, kalimat, tautan] of [
    ["Wisata", /^Laut selatan, dekat Kuta/, "Laut selatan, dekat Kuta", "1,7 m", "Hitungan model, bukan hasil alat ukur", /bmkg\.go\.id\/cuaca\/maritim/],
    ["Wisata", /^Tengah dan selatan/, "Tengah dan selatan: Praya, Selong, Kuta", "44 µg/m³", "Satu angka untuk kotak sekitar 45 km", /bmkg\.go\.id\/kualitas-udara/],
    ["Bencana", /^Dekat .*satelit NOAA-21/, /^Dekat /, "07.30 WITA", "belum tentu kebakaran", /firms\.modaps\.eosdis\.nasa\.gov/],
    ["Bencana", /^Level II, Waspada/, "Gunung Rinjani", "Level II, Waspada", "Jangan beraktivitas atau berkemah", /magma\.esdm\.go\.id/],
  ] as const) {
    await pilihMode(page, mode);
    await isi.getByRole("button", { name: tombol }).click();
    await expect(tempat).toHaveText(nama);
    await expect(page.locator("#bacaan-lembar")).toHaveText(bacaan);
    await expect(isi).toContainText(kalimat);
    await expect(isi).toContainText("bukan layanan peringatan resmi");
    await expect(isi.locator(`a[href*="${tautan.source.split("\\").join("").split("/")[0]}"]`).first()).toHaveAttribute("href", tautan);
    await tungguDiam(page);
    expect(await kontrolKecil(page)).toEqual([]);
    await potret(page, `lembar-${String(nama).replace(/\W+/g, "-").toLowerCase()}`);

    // Pop up ditutup dengan kamera tetap di titik itu, lalu ikonnya diketuk langsung.
    const peta = (await page.locator("#wadah-peta").boundingBox())!;
    await lihatDiPeta(page);
    await page.mouse.click(peta.width / 2, peta.height / 2);
    await expect(tempat).toHaveText(nama);
    await page.keyboard.press("Escape");
    await bukaMenu(page);
  }
  await expect(isi).not.toContainText("NOAA-20");
  tanpaGalat(page);
});

test("setiap baris laut dan udara, tombol awan, dan bilah gempa baru membuka yang disebutkannya", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page);
  await bukaMenu(page);
  await pilihMode(page, "Wisata");
  const isi = page.locator("#isi-lembar");
  for (const { nama } of [...TITIK_LAUT, ...TITIK_UDARA]) {
    await isi.getByRole("button", { name: nama }).click();
    await expect(page.locator("#tempat")).toHaveText(nama);
    await page.getByRole("button", { name: "Kembali", exact: true }).click();
    await expect(page.locator("#tempat")).toHaveText("Pulau Lombok");
  }
  await isi.locator("summary", { hasText: "Awan dari satelit" }).click();
  await isi.getByRole("button", { name: "Tampilkan awan di peta" }).click();
  await expect(catatanCitra(page)).toHaveText("Awan 12.00 WITA, NASA");
  await expect(page.locator("#jam-awan")).toHaveText("12.00 WITA, pengamatan satelit");

  for (const nama of ["Harian", "Bencana", "Malam", "Wisata"]) {
    await pilihMode(page, nama);
    await expect(page.locator("#gempa-baru")).toHaveText("Gempa M4,1 pukul 12.24 WITA, 34 km dari Lombok");
  }
  await page.locator("#gempa-baru").click();
  await expect(page.locator("#lembar")).toContainText("M4,1");
  await expect(isi.getByRole("link", { name: /BMKG/ }).first()).toBeVisible();
  tanpaGalat(page);
});

test("pandangan yang diatur sendiri tidak dikembalikan saat lembar ditutup", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page);
  const kotak = (await page.locator("#wadah-peta").boundingBox())!;
  const [x, y] = [kotak.width * (lebar() ? 0.3 : 0.5), kotak.height * (lebar() ? 0.3 : 0.85)];
  const cubit = async () => {
    const cdp = await page.context().newCDPSession(page);
    const jari = (jarak: number) => [{ x: x - jarak, y, id: 1 }, { x: x + jarak, y, id: 2 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: jari(30) });
    for (let jarak = 36; jarak <= 90; jarak += 6) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: jari(jarak) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const roda = async () => {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -300);
  };
  await expect(catatanCitra(page)).toHaveText("Awan 12.00 WITA, NASA");
  const awal = await petaDiam(page);
  // Di balik tirai buram peta tidak ikut bergerak.
  await bukaMenu(page);
  await roda();
  await tungguDiam(page, 600);
  await page.locator("#buka-menu").click();
  await expect(page.locator("#lembar")).toBeHidden();
  await tungguDiam(page, 600);
  expect((await petaDiam(page)).equals(awal), "di balik tirai").toBe(true);
  for (const gerak of lebar() ? [null, roda] : [null, roda, cubit]) {
    await bukaMenu(page);
    const cerita = page.locator("#isi-lembar").getByRole("button", { name: /^Hutan Rinjani/ });
    await gulirKe(cerita);
    await cerita.click();
    await expect(page.locator("#lembar")).toHaveAttribute("data-letak", "tepi");
    await expect(page.locator("#ket-lembar")).not.toBeEmpty();
    await tungguDiam(page, 600);
    if (gerak) await gerak();
    await tungguDiam(page, 600);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.locator("#lembar")).toBeHidden();
    await tungguDiam(page, 600);
    const beda = await bedaPiksel(page, awal, await petaDiam(page));
    if (gerak) expect(beda, gerak.name).toBeGreaterThan(5000);
    else expect(beda, "tanpa gerak").toBeLessThan(100);
    if (gerak) {
      await page.reload();
      await expect(page.locator("#pesan")).toBeHidden({ timeout: 25_000 });
      await petaDiam(page);
    }
  }
  tanpaGalat(page);
});

test("citra awan yang kosong dilewati, dan putarannya bisa dijalankan", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  const diminta: string[] = [];
  page.on("request", (r) => /wms\.cgi/.test(r.url()) && diminta.push(r.url()));
  await buka(page);
  await expect(catatanCitra(page)).toHaveText("Awan 12.00 WITA, NASA");
  await page.unroute("https://gibs.earthdata.nasa.gov/**");
  await pasangNasa(page, { awanKosong: ["04:00", "03:50"] });
  await page.reload();
  await expect(catatanCitra(page)).toHaveText("Awan 11.40 WITA, NASA", { timeout: 25_000 });

  await bukaMenu(page);
  const jam = page.locator("#jam-awan");
  await expect(jam).toHaveText("11.40 WITA, pengamatan satelit");
  const putar = page.getByRole("button", { name: "Putar awan 3 jam terakhir" });
  diminta.length = 0;
  await putar.click();
  await expect(putar).toHaveAttribute("aria-disabled", "true");
  await expect(jam).toHaveText(/Memutar$/, { timeout: 10_000 });
  await expect(putar).toBeFocused();
  await expect(jam).toHaveText("11.40 WITA, pengamatan satelit", { timeout: 15_000 });
  await expect(putar).not.toHaveAttribute("aria-disabled", "true");
  await expect(putar).toBeFocused();
  expect(diminta.length).toBeLessThanOrEqual(10);

  await page.locator("#penggeser").fill("300");
  await expect(jam).toHaveText("05.00 WITA, pengamatan satelit");
  await page.locator("#penggeser").fill("1200");
  await expect(jam).toHaveText("Belum ada untuk jam ini. Citra terbaru 11.40 WITA");
  await expect(catatanCitra(page)).toBeHidden();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await pilihMode(page, "Bencana");
  await pilihMode(page, "Harian");
  await expect(putar).toBeHidden();
  await expect(page.locator("#isi-lembar")).toContainText("Putaran awan dimatikan");
  tanpaGalat(page);
});

test("mode yang diganti saat citra awan disiapkan tidak mematikan tombol putar", async ({ page }) => {
  await buka(page);
  await expect(catatanCitra(page)).toHaveText("Awan 12.00 WITA, NASA");
  await bukaMenu(page);
  let lepas = () => {};
  const tertahan = new Promise<void>((lanjut) => (lepas = lanjut));
  await page.route(/wms\.cgi/, async (rute) => {
    await tertahan;
    await rute.fallback();
  });
  const [jam, putar] = [page.locator("#jam-awan"), page.locator("#putar-awan")];
  await putar.click();
  await expect(jam).toHaveText(/Menyiapkan/);
  await pilihMode(page, "Bencana");
  lepas();
  await page.waitForTimeout(1500);
  await pilihMode(page, "Harian");
  await expect(jam).toHaveText("12.00 WITA, pengamatan satelit");
  await expect(putar).not.toHaveAttribute("aria-disabled", "true");
  await page.locator("#penggeser").fill("300");
  await expect(jam).toHaveText("05.00 WITA, pengamatan satelit");
  await page.locator("#sekarang").click();
  await putar.click();
  await expect(jam).toHaveText(/Memutar$/, { timeout: 10_000 });
  await expect(jam).toHaveText("12.00 WITA, pengamatan satelit", { timeout: 15_000 });
  tanpaGalat(page);
});

test("NASA yang gagal ditulis apa adanya, lalu pulih sendiri", async ({ page }) => {
  await buka(page, LENGKAP, "gagal");
  await bukaMenu(page);
  const jam = page.locator("#jam-awan");
  await expect(jam).toHaveText("Gagal diambil dari NASA. Dicoba lagi otomatis", { timeout: 15_000 });
  await expect(catatanCitra(page)).toBeHidden();
  await pilihMode(page, "Malam");
  await expect(page.locator("#isi-lembar")).toContainText("Gagal diambil dari NASA. Dicoba lagi otomatis");
  await expect(page.locator("#isi-lembar")).toContainText("Belum tampak");
  await potret(page, "nasa-gagal");

  await page.unroute("https://gibs.earthdata.nasa.gov/**");
  await pasangNasa(page);
  await page.clock.setFixedTime(new Date(KINI.getTime() + 6 * 60_000));
  await pilihMode(page, "Harian");
  await expect(jam).toHaveText("12.00 WITA, pengamatan satelit", { timeout: 40_000 });
});

test("ombak dan udara diambil langsung dari Open-Meteo kalau server diam", async ({ page }) => {
  await pasangContoh(page, "gagal");
  await page.route("https://*.open-meteo.com/**", (rute) => {
    const alamat = new URL(rute.request().url());
    const titik = alamat.searchParams.get("latitude")!.split(",").length;
    const awal = Date.parse(alamat.host.startsWith("air") ? "2026-12-25T00:00:00Z" : "2026-12-26T00:00:00Z") / 1000;
    const kolom = alamat.searchParams.get("hourly")!.split(",");
    const time = Array.from({ length: 96 }, (_, i) => awal + i * 3600);
    const satu = { hourly: { time, ...Object.fromEntries(kolom.map((k) => [k, time.map(() => 2)])) } };
    return rute.fulfill({ headers: { "access-control-allow-origin": "*" }, json: Array.from({ length: titik }, () => satu) });
  });
  await page.goto("/");
  await bukaMenu(page);
  await pilihMode(page, "Wisata");
  await expect(page.locator("#bacaan-lembar")).toHaveText("2 m", { timeout: 15_000 });
  await expect(page.locator("#isi-lembar").getByRole("button", { name: /^Selat Alas/ })).toContainText("2,0 m");
  await expect(page.locator("#isi-lembar").getByRole("button", { name: /^Timur laut/ })).toContainText("kategori baik");
});

test("empat mode tetap terbaca pada layar 320 dan teks 200%", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await buka(page);
  await bukaMenu(page);
  await tanpaLuberan(page);
  await page.addStyleTag({ content: "html{font-size:200%}" });
  for (const nama of ["Bencana", "Wisata", "Malam"]) {
    const tombol = page.locator("#pilih-mode").getByRole("button", { name: nama });
    await gulirKe(tombol);
    await tombol.click();
    await tanpaLuberan(page);
    const luber = await page.locator("#lembar *:visible").evaluateAll((daftar) => daftar.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible").map((e) => e.id || e.className));
    expect(luber.filter((n) => n !== "gulung-lembar")).toEqual([]);
    await potret(page, `teks-200-${nama.toLowerCase()}`);
  }
  tanpaGalat(page);
});
