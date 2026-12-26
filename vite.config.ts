import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

const isiFolder = (akar: string, folder = ""): string[] =>
  readdirSync(`${akar}/${folder}`, { withFileTypes: true }).flatMap((b) => (b.isDirectory() ? isiFolder(akar, `${folder}${b.name}/`) : [`${folder}${b.name}`]));

// Daftar diambil dari hasil build, karena satu berkas yang tidak ada akan menggagalkan seluruh pemasangan.
function pekerjaLuring(): Plugin {
  return {
    name: "pekerja-luring",
    apply: "build",
    closeBundle() {
      const berkas = isiFolder("dist").filter((b) => b !== "sw.js" && !b.includes("-512"));
      const sidik = createHash("sha256");
      for (const b of berkas) sidik.update(b).update(readFileSync(`dist/${b}`));
      const alamat = berkas.map((b) => (b === "index.html" ? "/" : `/${b.replace(/\.html$/, "")}`));
      const sumber = readFileSync("src/sw.js", "utf8").replace("__VERSI__", sidik.digest("hex").slice(0, 10)).replace("__BERKAS__", JSON.stringify(alamat));
      writeFileSync("dist/sw.js", sumber);
    },
  };
}

export default defineConfig({
  plugins: [pekerjaLuring()],
  build: { target: "es2022", sourcemap: false, rollupOptions: { input: ["index.html", "sumber.html"] } },
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
});
