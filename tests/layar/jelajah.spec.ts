import { expect, test, type Page } from "@playwright/test";
import { buka, bukaMenu, gulirKe, kontrolKecil, petaDiam, pikselWarna, potret, tanpaGalat, tanpaGalatKode, tanpaLuberan } from "./alat";
import { KOSONG, LAMA, LENGKAP, pasangContoh } from "./contoh";

const lembar = (halaman: Page) => halaman.locator("#lembar");
const isi = (halaman: Page) => halaman.locator("#isi-lembar");
const bacaan = (halaman: Page) => halaman.locator("#bacaan-lembar");
const tab = (halaman: Page, nama: string) => isi(halaman).getByRole("button", { name: nama, exact: true });

async function bukaCerita(halaman: Page, nama: string): Promise<void> {
  await bukaMenu(halaman);
  const baris = isi(halaman).locator(".tombol-baris", { hasText: nama });
  await gulirKe(baris);
  await baris.click();
  await expect(halaman.locator("#tempat")).toHaveText(nama);
}

test("Hutan Rinjani: tahun digeser, diputar, dan alamatnya ikut berubah", async ({ page }) => {
  await buka(page);
  await bukaCerita(page, "Hutan Rinjani");
  await expect(bacaan(page)).toHaveText("225 ha");
  await expect(page).toHaveURL(/#cerita=hutan&bagian=pohon&tahun=2025&peta=/);
  await expect(isi(page)).toContainText("Source: Hansen/UMD/Google/USGS/NASA");
  await expect(isi(page)).not.toContainText(/deforestasi/i);
  const tahun = isi(page).getByRole("slider", { name: "Tahun" });
  await tahun.press("Home");
  await expect(tahun).toHaveAttribute("aria-valuetext", "2001");
  await expect(isi(page).getByRole("heading", { name: "Per kabupaten, 2001" })).toBeAttached();
  await tahun.press("ArrowRight");
  await expect(page).toHaveURL(/tahun=2002/);
  await isi(page).getByRole("button", { name: "Putar" }).click();
  await expect(tahun).toHaveAttribute("aria-valuetext", "2004", { timeout: 4000 });
  await isi(page).getByRole("button", { name: "Jeda" }).click();
  const berhenti = await tahun.getAttribute("aria-valuetext");
  await page.waitForTimeout(1500);
  await expect(tahun).toHaveAttribute("aria-valuetext", berhenti!);
  await petaDiam(page);
  expect(await pikselWarna(page, [179, 169, 143])).toBeGreaterThan(50);
  await potret(page, "jelajah-hutan");
  expect(await kontrolKecil(page)).toEqual([]);
  await tanpaLuberan(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  tanpaGalat(page);
});

test("Sebelum dan sesudah: garis batas bisa digeser dengan keyboard dan tanggalnya selalu tertulis", async ({ page }) => {
  await buka(page);
  await bukaCerita(page, "Hutan Rinjani");
  await tab(page, "Sebelum dan sesudah").click();
  await expect(bacaan(page)).toHaveText("Sembalun dan Rinjani");
  await expect(page.locator("#ket-lembar")).toHaveText(/\d+ \w+ 2018 dan \d+ \w+ 2026/);
  const batas = isi(page).getByRole("slider", { name: "Geser garis batas" });
  await batas.focus();
  await petaDiam(page);
  const tengah = await petaDiam(page);
  await batas.press("Home");
  await expect(batas).toHaveAttribute("aria-valuetext", /^0% citra .+ 2018, sisanya .+ 2026$/);
  expect((await petaDiam(page)).equals(tengah)).toBe(false);
  await tab(page, "Tiga Gili").click();
  await expect(bacaan(page)).toHaveText("Tiga Gili");
  const kiri = page.locator("#citra-0");
  await kiri.selectOption({ index: 1 });
  await expect(page.locator("#ket-lembar")).toContainText((await kiri.locator("option:checked").textContent())!);
  // Tanggal yang sama tidak membandingkan apa pun, jadi dijelaskan.
  await kiri.selectOption(await page.locator("#citra-1").inputValue());
  await expect(isi(page)).toContainText("Kedua tanggalnya sama");
  expect(await kontrolKecil(page)).toEqual([]);
  tanpaGalat(page);
});

test("Ingatan 2018: pengantar dulu, tidak berputar sendiri, dan gempa bisa dipilih", async ({ page }) => {
  await buka(page);
  await bukaCerita(page, "Ingatan 2018");
  await expect(isi(page).getByRole("slider")).toHaveCount(0);
  await isi(page).getByRole("button", { name: "Lihat catatannya" }).click();
  await expect(bacaan(page)).toHaveText("175 gempa");
  await expect(isi(page).getByRole("button", { name: "Putar" })).toBeVisible();
  const utama = isi(page).locator(".tombol-baris", { hasText: "M6,9" }).filter({ hasText: "5 Agu 2018, 19.46 WITA" });
  await gulirKe(utama);
  await utama.click();
  await expect(isi(page).getByRole("status").filter({ hasText: "M6,9" })).toContainText("5 Agu 2018, 19.46 WITA, kedalaman 34 km");
  await expect(isi(page)).toContainText("kedalaman tidak pasti");
  await isi(page).getByRole("slider").press("Home");
  await expect(page.locator("#ket-lembar")).not.toContainText("M6,9");
  await tab(page, "Sejak 1900").click();
  await expect(bacaan(page)).toHaveText(/^\d+ gempa$/);
  await expect(isi(page)).toContainText("banyak gempa lama tidak ada di sini");
  await tab(page, "Longsor").click();
  await expect(bacaan(page)).toHaveText("1.077 ha");
  await petaDiam(page);
  expect(await pikselWarna(page, [245, 138, 60])).toBeGreaterThan(100);
  await potret(page, "jelajah-longsor");
  expect(await kontrolKecil(page)).toEqual([]);
  tanpaGalat(page);
});

test("Kota yang Tumbuh: bangunan, pertumbuhan, dan penduduk", async ({ page }) => {
  await buka(page);
  await bukaCerita(page, "Kota yang Tumbuh");
  await expect(page.locator("#ket-lembar")).toHaveText("Tinggi bangunan perkiraan");
  await petaDiam(page);
  await potret(page, "jelajah-bangunan");
  await tab(page, "Pertumbuhan").click();
  await expect(bacaan(page)).toHaveText("+0,5 poin");
  const kabar = isi(page).locator('p[role="status"]');
  await expect(kabar).toHaveText("");
  await isi(page).getByLabel("Dibanding tahun").selectOption("2016");
  await expect(kabar).toContainText("kurang andal");
  await isi(page).getByRole("slider").press("Home");
  await expect(bacaan(page)).toHaveText("Tahun sama");
  await tab(page, "Penduduk").click();
  await expect(bacaan(page)).toHaveText("Jarang sampai padat");
  await expect(isi(page)).not.toContainText(/\d+ jiwa/);
  await petaDiam(page);
  await potret(page, "jelajah-penduduk");
  await tanpaLuberan(page);
  tanpaGalat(page);
});

test("Laut Gili: suhu, tekanan panas, dan karang yang belum ada dijelaskan", async ({ page }) => {
  await buka(page);
  await bukaCerita(page, "Laut Gili");
  await expect(bacaan(page)).toHaveText(/^\d\d(,\d)?°C$/);
  await expect(isi(page)).toContainText("terbaru");
  await expect(tab(page, "Karang")).toHaveCount(0);
  await expect(isi(page).getByRole("heading", { name: "Peta karang" })).toBeAttached();
  await tab(page, "Tekanan panas").click();
  await expect(page.locator("#ket-lembar")).toHaveText(/^Tekanan panas karang dekat Tiga Gili, 26 Des 2026$/);
  await expect(isi(page)).toContainText("bukan pengamatan karangnya");
  await expect(isi(page)).not.toContainText(/memutih/);
  tanpaGalat(page);
});

test("suhu laut yang lama ditandai terlambat, dan yang kosong atau gagal bisa dicoba lagi", async ({ page }) => {
  await buka(page, LAMA);
  await bukaCerita(page, "Laut Gili");
  await expect(isi(page)).toContainText("terlambat");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await pasangContoh(page, KOSONG);
  await tab(page, "Tekanan panas").click();
  await expect(bacaan(page)).toHaveText("");
  await expect(page.locator("#ket-lembar")).toHaveText("Belum ada data");
  await expect(isi(page)).not.toContainText(/aman/i);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await pasangContoh(page, LENGKAP);
  await isi(page).getByRole("button", { name: "Coba lagi" }).click();
  await expect(bacaan(page)).not.toHaveText("");
  tanpaGalatKode(page);
});

test("petak yang gagal dijelaskan di cerita, bukan lewat pesan peta gagal", async ({ page }) => {
  await buka(page);
  await page.route("**/jelajah/hutan/**", (rute) => rute.abort());
  await bukaCerita(page, "Hutan Rinjani");
  const ulang = isi(page).getByRole("button", { name: "Muat ulang bagian yang gagal" });
  await expect(ulang).toBeAttached();
  await expect(page.locator("#pesan")).toBeHidden();
  await page.unroute("**/jelajah/hutan/**");
  await gulirKe(ulang);
  await ulang.click();
  await petaDiam(page);
  await expect(ulang).toHaveCount(0);
  expect(await pikselWarna(page, [179, 169, 143])).toBeGreaterThan(50);
  tanpaGalatKode(page);
});

test("tanpa koneksi, cerita menyebut sebabnya dan bisa dicoba lagi", async ({ page, context }) => {
  await buka(page);
  await bukaCerita(page, "Kota yang Tumbuh");
  await expect(page.locator("#ket-lembar")).toHaveText("Tinggi bangunan perkiraan");
  await context.setOffline(true);
  await tab(page, "Penduduk").click();
  await expect(isi(page)).toContainText("Tidak ada koneksi");
  await context.setOffline(false);
  await isi(page).getByRole("button", { name: "Coba lagi" }).click();
  await expect(bacaan(page)).toHaveText("Jarang sampai padat");
  tanpaGalatKode(page);
});

test("alamat yang dibagikan membuka cerita, bagian, tahun, dan letak peta yang sama", async ({ page }) => {
  await pasangContoh(page, LENGKAP);
  await page.goto("/#cerita=hutan&bagian=pohon&tahun=2004&peta=116.3000,-8.5000,10.5");
  await expect(bacaan(page)).toHaveText(/ ha$/, { timeout: 30_000 });
  await expect(page.locator("#ket-lembar")).toHaveText("Tutupan pohon hilang tahun 2004");
  await expect(page).toHaveURL(/tahun=2004&peta=116\.3000,-8\.5000,10\.5$/);
  await page.keyboard.press("Escape");
  await expect(lembar(page)).toHaveAttribute("data-posisi", "tutup");
  await expect(page).toHaveURL(/\/$/);
});

test("sepuluh kali buka tutup semua cerita tidak meninggalkan data di memori", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "Cukup diukur sekali.");
  test.setTimeout(150_000);
  await buka(page);
  const cdp = await page.context().newCDPSession(page);
  const memori = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    return ((await cdp.send("Runtime.getHeapUsage")) as { usedSize: number }).usedSize / 1e6;
  };
  const putaran = async () => {
    for (const [nama, siap] of [["Hutan Rinjani", / ha$/], ["Kota yang Tumbuh", /Mataram/], ["Laut Gili", /°C$/], ["Ingatan 2018", null]] as const) {
      await bukaCerita(page, nama);
      if (siap) await expect(bacaan(page)).toHaveText(siap);
      else {
        await isi(page).getByRole("button", { name: "Lihat catatannya" }).click();
        await expect(bacaan(page)).toHaveText("175 gempa");
      }
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(lembar(page)).toHaveAttribute("data-posisi", "tutup");
    }
  };
  const ukuran: number[] = [];
  for (let i = 0; i < 10; i++) {
    await putaran();
    ukuran.push(Math.round((await memori()) * 10) / 10);
  }
  console.log(`memori JS tiap putaran, MB: ${ukuran.join(", ")}`);
  // Dua putaran pertama mengisi simpanan. Setelah itu tidak boleh terus naik.
  expect(ukuran.at(-1)!).toBeLessThan(ukuran[2]! * 1.2 + 2);
  tanpaGalat(page);
});
