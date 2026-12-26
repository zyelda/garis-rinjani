import { readFileSync } from "node:fs";

const kepala = readFileSync(new URL("../DESIGN.md", import.meta.url), "utf8").split("---")[1];
const tema = (nama) => {
  const blok = kepala.match(new RegExp(`^  ${nama}:\\r?\\n((?:    .+\\r?\\n)+)`, "m"))[1];
  return Object.fromEntries([...blok.matchAll(/^\s+([\w-]+): "(#[0-9A-Fa-f]{6})"/gm)].map((m) => [m[1], m[2]]));
};
const terang = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const rasio = (a, b) => {
  const [x, y] = [terang(a), terang(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

let gagal = 0;
for (const nama of ["day", "night"]) {
  const w = tema(nama);
  const pasangan = [["on-accent", "accent", 4.5]];
  for (const alas of ["surface", "surface-raised"]) {
    for (const teks of ["ink", "muted", "accent", "waspada", "siaga", "awas"]) pasangan.push([teks, alas, 4.5]);
  }
  for (const [depan, alas, batas] of pasangan) {
    const nilai = rasio(w[depan], w[alas]);
    const lulus = nilai >= batas;
    if (!lulus) gagal++;
    console.log(`${lulus ? "LULUS" : "GAGAL"} ${nama} ${depan} di ${alas}: ${nilai.toFixed(2)} (batas ${batas})`);
  }
}
console.log("Token line hanya untuk pemisah. Batas kontrol memakai muted.");
process.exit(gagal ? 1 : 0);
