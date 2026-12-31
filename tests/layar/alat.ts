import { expect, test, type Locator, type Page } from "@playwright/test";
import { LENGKAP, pasangContoh, type Isi } from "./contoh";

const galatHalaman = new WeakMap<Page, string[]>();

export async function buka(halaman: Page, isi: Isi | "gagal" = LENGKAP, luar: "kosong" | "gagal" = "kosong"): Promise<void> {
  const galat: string[] = [];
  galatHalaman.set(halaman, galat);
  halaman.on("console", (pesan) => pesan.type() === "error" && galat.push(`${pesan.text()} ${pesan.location().url}`));
  halaman.on("pageerror", (e) => galat.push(e.message));
  await pasangContoh(halaman, isi, luar);
  expect((await halaman.goto("/"))!.status()).toBe(200);
  await expect(halaman.locator("#pesan")).toBeHidden({ timeout: 25_000 });
}
export const tanpaGalat = (halaman: Page) => expect(galatHalaman.get(halaman)).toEqual([]);
// Untuk uji yang sengaja memutus jaringan: pesan jaringan boleh ada, galat kode tidak.
export const tanpaGalatKode = (halaman: Page) => expect(galatHalaman.get(halaman)!.filter((g) => !/net::|Failed to load|AJAXError|Failed to fetch|HTTP \d/.test(g))).toEqual([]);
export const tanpaLuberan = async (halaman: Page) => {
  // innerWidth ikut melebar di mode HP, jadi pembandingnya ukuran layar yang diminta.
  expect(await halaman.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(halaman.viewportSize()!.width);
};
// Kotak atribusi sengaja tipis, daerah sentuhnya dilebarkan lewat ::after dan diuji sendiri.
export async function kontrolKecil(halaman: Page): Promise<{ nama: string | null; t: number }[]> {
  for (;;) {
    // Pop up yang masih tumbuh, atau isi yang baru diganti, memberi ukuran yang keliru.
    await halaman.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    const kecil = await halaman
      .locator("button:visible, #isi-lembar summary:visible, .berita > a:visible, .pilihan:visible, .tautan:visible, input[type=search]:visible, #penggeser:visible")
      .evaluateAll((daftar) => (daftar.every((e) => e.isConnected) ? daftar.map((e) => ({ nama: e.id || e.textContent, t: Math.round(e.getBoundingClientRect().height) })).filter((e) => e.t < 48) : null));
    if (kecil) return kecil;
  }
}
export const potret = (halaman: Page, nama: string) => halaman.screenshot({ path: `laporan/layar/${test.info().project.name}-${nama}.png` });
// Dihitung di dalam halaman, supaya peramban yang tersendat tetap menyelesaikan geraknya dulu.
export const tungguDiam = (halaman: Page, ms = 1200) =>
  halaman.evaluate(
    (lama) =>
      new Promise<void>((selesai) => {
        const mulai = performance.now();
        const lihat = () => (performance.now() - mulai > lama ? selesai() : requestAnimationFrame(lihat));
        lihat();
      }),
    ms,
  );
// Pop up menutupi peta, jadi tempatnya dilihat lewat tombolnya. Kameranya harus tetap di sana.
export async function lihatDiPeta(halaman: Page): Promise<void> {
  await halaman.getByRole("button", { name: "Lihat di peta" }).click();
  await expect(halaman.locator("#lembar")).toBeHidden();
  await tungguDiam(halaman);
}
export const lebar = () => test.info().project.name === "desktop";
export async function bukaMenu(halaman: Page): Promise<void> {
  await halaman.locator("#buka-menu").click();
  await expect(halaman.locator("#lembar")).toHaveAttribute("data-posisi", "setengah");
}

const HANYA_PETA = "#atas, .bawah, .tirai, #lembar { visibility: hidden !important }";

// Peta dianggap diam kalau dua potret berurutan sama persis.
export async function petaDiam(halaman: Page): Promise<Buffer> {
  const peta = halaman.locator("#peta canvas.maplibregl-canvas");
  // Pop up, tirai buramnya, ikon, dan bilah ikut terpotret, padahal yang dibandingkan hanya petanya.
  const potretPeta = () => peta.screenshot({ style: HANYA_PETA });
  let lama = await potretPeta();
  for (let i = 0; i < 12; i++) {
    await halaman.waitForTimeout(250);
    const baru = await potretPeta();
    if (baru.equals(lama)) return baru;
    lama = baru;
  }
  return lama;
}
// Jumlah piksel yang jelas berbeda. Kamera yang pergi lalu kembali menyisakan beda pembulatan di beberapa piksel.
export const bedaPiksel = (halaman: Page, a: Buffer, b: Buffer): Promise<number> =>
  halaman.evaluate(
    async (daftar) => {
      const [satu, dua] = await Promise.all(
        daftar.map(async (isi) => {
          const gambar = await createImageBitmap(await (await fetch(`data:image/png;base64,${isi}`)).blob());
          const kanvas = new OffscreenCanvas(gambar.width, gambar.height).getContext("2d")!;
          kanvas.drawImage(gambar, 0, 0);
          return kanvas.getImageData(0, 0, gambar.width, gambar.height).data;
        }),
      );
      let jumlah = 0;
      for (let i = 0; i < satu!.length; i += 4) if (Math.abs(satu![i]! - dua![i]!) + Math.abs(satu![i + 1]! - dua![i + 1]!) + Math.abs(satu![i + 2]! - dua![i + 2]!) > 24) jumlah++;
      return jumlah;
    },
    [a.toString("base64"), b.toString("base64")],
  );
// Jumlah piksel peta yang warnanya hampir sama, untuk memastikan garis lalu lintas benar-benar tergambar.
export async function pikselWarna(halaman: Page, warna: [number, number, number]): Promise<number> {
  const potretPeta = await halaman.screenshot({ style: HANYA_PETA });
  return halaman.evaluate(
    async ([isi, [r, g, b]]) => {
      const gambar = await createImageBitmap(await (await fetch(`data:image/png;base64,${isi}`)).blob());
      const kanvas = new OffscreenCanvas(gambar.width, gambar.height).getContext("2d")!;
      kanvas.drawImage(gambar, 0, 0);
      const { data } = kanvas.getImageData(0, 0, gambar.width, gambar.height);
      let jumlah = 0;
      for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i]! - r) + Math.abs(data[i + 1]! - g) + Math.abs(data[i + 2]! - b) < 24) jumlah++;
      return jumlah;
    },
    [potretPeta.toString("base64"), warna] as const,
  );
}
export const pilihMode = (halaman: Page, nama: string) => halaman.locator("#pilih-mode").getByRole("button", { name: nama }).click();
// Isi Menu disusun ulang tiap data tiba, jadi elemennya bisa berganti di tengah guliran.
export async function gulirKe(sasaran: Locator): Promise<void> {
  await expect(async () => {
    await sasaran.scrollIntoViewIfNeeded({ timeout: 1000 });
    await expect(sasaran).toBeInViewport({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
}
