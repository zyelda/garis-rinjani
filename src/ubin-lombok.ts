import { addProtocol } from "maplibre-gl";
import { PERALIHAN, TEPI, UBIN_SENDIRI, letakUbin, type JenisUbin } from "./zona";

export const ASAL: Record<JenisUbin, (z: number, x: number, y: number) => string> = {
  citra: (z, x, y) =>
    z >= UBIN_SENDIRI.min && z <= UBIN_SENDIRI.maks
      ? `/citra/2024/${z}/${x}/${y}.jpg`
      : `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/${z}/${y}/${x}.jpg`,
  medan: (z, x, y) => `https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`,
};
const LAPIS = 12;
// Ketinggian 0 m dalam kode warna terrarium.
const LAUT_MEDAN = "rgb(128 0 0)";

export async function potong(jenis: JenisUbin, asli: Blob, z: number, x: number, y: number): Promise<ImageBitmap> {
  const gambar = await createImageBitmap(asli, { colorSpaceConversion: "none" });
  const kanvas = document.createElement("canvas");
  const sisi = (kanvas.width = kanvas.height = gambar.width);
  // Kode ketinggian harus terbaca persis, jadi kanvasnya tidak dipindah ke GPU.
  const c = kanvas.getContext("2d", { willReadFrequently: jenis === "medan" })!;
  c.drawImage(gambar, 0, 0);
  gambar.close();
  const skala = 2 ** z * sisi;
  const zona = new Path2D();
  for (const [mx, my] of TEPI) zona.lineTo(mx * skala - x * sisi, my * skala - y * sisi);
  zona.closePath();
  const luar = new Path2D(zona);
  luar.rect(-1, -1, sisi + 2, sisi + 2);
  if (jenis === "medan") {
    c.fillStyle = LAUT_MEDAN;
    c.fill(luar, "evenodd");
    return createImageBitmap(kanvas, { colorSpaceConversion: "none" });
  }
  c.globalCompositeOperation = "destination-out";
  c.fill(luar, "evenodd");
  c.lineJoin = "round";
  c.globalAlpha = 0.3;
  for (let i = 1; i <= LAPIS; i++) {
    c.lineWidth = 2 * PERALIHAN.citra * skala * (i / LAPIS);
    c.stroke(zona);
  }
  return createImageBitmap(kanvas);
}

const JEDA_ULANG_MS = [1500, 3000];
let terambil = 0;
export const adaUbin = () => terambil > 0;

// Kegagalan sesaat biasa terjadi di jaringan seluler. Percobaan ulang ada di sini karena refreshTiles()
// menandai ubin yang gagal sebagai siap gambar, dan MapLibre galat saat menggambarnya tanpa tekstur.
async function ambil(alamat: string, signal: AbortSignal): Promise<Response> {
  for (const jeda of [...JEDA_ULANG_MS, null]) {
    const respons = await fetch(alamat, { signal }).catch((galat: unknown) => {
      // Tanpa koneksi, mengulang hanya menunda ubin dari zoom di atasnya yang mungkin tersimpan.
      if (signal.aborted || jeda === null || !navigator.onLine) throw galat;
      return null;
    });
    if (respons?.ok || respons?.status === 404 || jeda === null) return respons!;
    await new Promise((lanjut) => setTimeout(lanjut, jeda));
    signal.throwIfAborted();
  }
  throw new Error("Ubin tidak menjawab");
}

// Ubin di luar zona dijawab kosong tanpa permintaan jaringan, jadi yang tampak adalah warna laut dari lapisan latar.
export function pasangUbinLombok(): void {
  addProtocol("lombok", async ({ url }, { signal }) => {
    const [jenis, z, x, y] = url.slice("lombok://".length).split("/") as [JenisUbin, string, string, string];
    const alamat = [Number(z), Number(x), Number(y)] as const;
    const letak = letakUbin(jenis, ...alamat);
    if (letak === "luar") return { data: new ArrayBuffer(0) };
    const respons = await ambil(ASAL[jenis](...alamat), signal);
    if (!respons.ok) throw new Error(`Ubin ${jenis} menjawab HTTP ${respons.status}`);
    terambil++;
    return { data: letak === "dalam" ? await respons.arrayBuffer() : await potong(jenis, await respons.blob(), ...alamat) };
  });
}
