// Menggambar ikon aplikasi dari penampang ketinggian yang sama dengan Garis Rinjani.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const tinggi = JSON.parse(readFileSync("src/data/punggungan.json", "utf8"));
const KELOMPOK = 6;
const ringkas = Array.from({ length: tinggi.length / KELOMPOK }, (_, i) => Math.max(...tinggi.slice(i * KELOMPOK, (i + 1) * KELOMPOK)));

function svg(tepi) {
  const lebar = 512 - 2 * tepi;
  const dasar = 372;
  const titik = ringkas.map((m, i) => `${(tepi + (i / (ringkas.length - 1)) * lebar).toFixed(1)} ${(dasar - (m / 3726) * 190).toFixed(1)}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#101b1a" d="M0 0h512v512H0z"/><circle cx="${tepi + lebar * 0.26}" cy="176" r="42" fill="#f2c14e"/><path fill="#34443f" stroke="#dde5df" stroke-width="16" stroke-linejoin="round" stroke-linecap="round" d="M${titik.join("L")}"/><path stroke="#7cc4c9" stroke-width="16" stroke-linecap="round" d="M${tepi} 416H${512 - tepi}"/></svg>`;
}

writeFileSync("public/ikon/ikon.svg", svg(56));
const browser = await chromium.launch({ channel: "chromium" });
await Promise.all(
  [["ikon-192.png", 192, 56], ["ikon-512.png", 512, 56], ["ikon-maskable-512.png", 512, 104]].map(async ([nama, ukuran, tepi]) => {
    const halaman = await browser.newPage({ viewport: { width: ukuran, height: ukuran } });
    await halaman.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${svg(tepi)}`);
    await halaman.screenshot({ path: `public/ikon/${nama}` });
  }),
);
await browser.close();
