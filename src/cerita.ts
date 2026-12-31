export type IdCerita = "kota" | "ingatan" | "hutan" | "laut";

// Hanya nama dan alamatnya yang ikut dimuat di awal. Isi ceritanya ada di folder jelajah.
export const CERITA: Record<IdCerita, { nama: string; tentang: string }> = {
  kota: { nama: "Kota yang Tumbuh", tentang: "Bangunan 3D Mataram, pertumbuhan, dan kepadatan penduduk" },
  ingatan: { nama: "Ingatan 2018", tentang: "Catatan gempa dan longsor" },
  hutan: { nama: "Hutan Rinjani", tentang: "Pohon yang hilang, dan citra sebelum dan sesudah" },
  laut: { nama: "Laut Gili", tentang: "Suhu laut dan tekanan panas pada karang" },
};

export interface AlamatCerita {
  id: IdCerita;
  bagian?: string;
  tahun?: number;
  peta?: [bujur: number, lintang: number, zoom: number];
}

// Contoh: #cerita=hutan&bagian=pohon&tahun=2012&peta=116.4,-8.4,10.2
export function bacaAlamat(hash: string): AlamatCerita | null {
  const isi = new URLSearchParams(hash.replace(/^#/, ""));
  const id = isi.get("cerita");
  if (!id || !Object.hasOwn(CERITA, id)) return null;
  const tahun = Number(isi.get("tahun"));
  const peta = (isi.get("peta") ?? "").split(",").map(Number);
  return {
    id: id as IdCerita,
    ...(isi.get("bagian") && { bagian: isi.get("bagian")! }),
    ...(Number.isInteger(tahun) && tahun > 1800 && tahun < 2200 && { tahun }),
    ...(peta.length === 3 && peta.every(Number.isFinite) && { peta: peta as [number, number, number] }),
  };
}

export function tulisAlamat({ id, bagian, tahun, peta }: AlamatCerita): string {
  const isi = [`cerita=${id}`, bagian && `bagian=${bagian}`, tahun && `tahun=${tahun}`, peta && `peta=${peta[0].toFixed(4)},${peta[1].toFixed(4)},${peta[2].toFixed(1)}`];
  return `#${isi.filter(Boolean).join("&")}`;
}
