import { defineConfig } from "@playwright/test";

const layar = (nama: string, width: number, height: number, hp: boolean) => ({
  name: nama,
  use: { viewport: { width, height }, deviceScaleFactor: hp ? 2 : 1, hasTouch: hp, isMobile: hp },
});

export default defineConfig({
  testDir: "tests/layar",
  outputDir: "test-results",
  timeout: 45_000,
  fullyParallel: true,
  // Tiap uji memakai GPU, jadi pekerja dibatasi supaya hasilnya tidak saling mengganggu.
  workers: 2,
  reporter: "line",
  use: {
    baseURL: process.env.ALAMAT ?? "http://127.0.0.1:8787",
    channel: "chromium",
    screenshot: "only-on-failure",
    // Permintaan yang lewat service worker tidak melewati data contoh. Hanya uji luring yang menyalakannya.
    serviceWorkers: "block",
    launchOptions: { args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] },
  },
  projects: [layar("hp-360", 360, 800, true), layar("hp-390", 390, 844, true), layar("desktop", 1440, 900, false)],
});
