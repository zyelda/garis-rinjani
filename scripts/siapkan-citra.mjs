import { mkdirSync, writeFileSync } from "node:fs";
import { runnerImport } from "vite";

// Server EOX jauh dan hanya melayani 6 ubin sekaligus, jadi ubin tampilan awal disertakan di situs sendiri.
// Lisensinya CC BY-NC-SA 4.0. Berkasnya disimpan tanpa diubah.
const { module: zona } = await runnerImport("./src/zona.ts");
const { BATAS_ZONA, UBIN_SENDIRI, letakUbin } = zona;
const JEDA_MS = 250;
const [barat, selatan, timur, utara] = BATAS_ZONA;
const kolom = (bujur, n) => Math.floor(((bujur + 180) / 360) * n);
const baris = (lintang, n) => Math.floor(((1 - Math.asinh(Math.tan((lintang * Math.PI) / 180)) / Math.PI) / 2) * n);

let [jumlah, ukuran] = [0, 0];
for (let z = UBIN_SENDIRI.min; z <= UBIN_SENDIRI.maks; z++) {
  const n = 2 ** z;
  for (let x = kolom(barat, n); x <= kolom(timur, n); x++) {
    for (let y = baris(utara, n); y <= baris(selatan, n); y++) {
      if (letakUbin("citra", z, x, y) === "luar") continue;
      const respons = await fetch(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/${z}/${y}/${x}.jpg`, { headers: { "User-Agent": "peta-nonkomersial/0.1" } });
      if (!respons.ok || respons.headers.get("content-type") !== "image/jpeg") throw new Error(`Ubin ${z}/${x}/${y} menjawab HTTP ${respons.status}`);
      const isi = Buffer.from(await respons.arrayBuffer());
      mkdirSync(`public/citra/2024/${z}/${x}`, { recursive: true });
      writeFileSync(`public/citra/2024/${z}/${x}/${y}.jpg`, isi);
      jumlah++;
      ukuran += isi.length;
      await new Promise((lanjut) => setTimeout(lanjut, JEDA_MS));
    }
  }
}
console.log(`${jumlah} ubin, ${Math.round(ukuran / 1024)} KB ditulis ke public/citra/2024`);
