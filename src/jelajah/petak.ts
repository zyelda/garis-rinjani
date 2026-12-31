import { addProtocol, type Map as PetaMapLibre } from "maplibre-gl";
import { alamatBerkas, type Dataset } from "./manifest";

interface Terdaftar {
  dataset: Dataset;
  petak: Set<string>;
  gagal: (jumlah: number) => void;
  jumlahGagal: number;
}
const terdaftar = new Map<string, Terdaftar>();
const kosong = () => ({ data: new ArrayBuffer(0) });

// Berkasnya sudah dikompres saat dibuat. Server yang membukanya sendiri tetap terbaca, karena yang dilihat dua bita pertamanya.
export async function bukaPetak(isi: ArrayBuffer): Promise<ArrayBuffer> {
  const [a, b] = new Uint8Array(isi, 0, Math.min(2, isi.byteLength));
  if (a !== 0x1f || b !== 0x8b) return isi;
  return new Response(new Blob([isi]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

let dipasang = false;
function pasangProtokol(): void {
  if (dipasang) return;
  dipasang = true;
  // Petak yang gagal dijawab kosong dan dihitung, supaya pesan "peta gagal" tidak muncul karena data cerita.
  addProtocol("jelajah", async ({ url }, { signal }) => {
    const [id = "", ...letak] = url.slice("jelajah://".length).split("/");
    const t = terdaftar.get(id);
    if (!t?.petak.has(letak.join("/"))) return kosong();
    try {
      const respons = await fetch(alamatBerkas(t.dataset, `${letak.join("/")}.bin`), { signal });
      if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
      return { data: await bukaPetak(await respons.arrayBuffer()) };
    } catch (galat) {
      if (signal.aborted) throw galat;
      t.gagal(++t.jumlahGagal);
      return kosong();
    }
  });
}

export function sumberPetak(d: Dataset, gagal: (jumlah: number) => void) {
  pasangProtokol();
  terdaftar.set(d.id, { dataset: d, petak: new Set(d.petak), gagal, jumlahGagal: 0 });
  const [minzoom, maxzoom] = d.zoom!;
  return { type: "vector" as const, tiles: [`jelajah://${d.id}/{z}/{x}/{y}`], minzoom, maxzoom, bounds: d.bounds };
}

export function ulangPetak(peta: PetaMapLibre, id: string): void {
  const t = terdaftar.get(id);
  if (t) t.jumlahGagal = 0;
  if (peta.getSource(`cerita-${id}`)) peta.refreshTiles(`cerita-${id}`);
}
