import type { Map as PetaMapLibre } from "maplibre-gl";

const PERCOBAAN_MAKS = 3;
const JEDA_AWAL_MS = 1500;
// Setelah menyerah dan memberi pesan, sumbernya dicoba lagi sesekali supaya pesan hilang sendiri saat sinyal pulih.
const JEDA_PULIH_MS = [10_000, 30_000, 60_000, 120_000];

interface AlamatUbin {
  x: number;
  y: number;
  z: number;
}

interface KejadianUbin {
  sourceId?: string;
  tile?: { tileID?: { canonical?: AlamatUbin } };
}

// MapLibre tidak mencoba ulang ubin yang gagal. Citra dan medan sudah dicoba ulang di ubin-lombok.ts.
export function jagaUbin(peta: PetaMapLibre, lapor: (sumberGagal: string[]) => void): void {
  const percobaan = new Map<string, number>();
  const gagal = new Map<string, string>();
  const pulih = new Map<string, { ke: number; tunda: number }>();
  const kabari = () => lapor([...new Set(gagal.values())]);

  const cobaLagi = (sumber: string) => {
    const catatan = pulih.get(sumber);
    if (catatan) catatan.tunda = 0;
    // Tanpa daftar ubin, ubin yang gagal dimuat dari awal dan tidak ikut digambar sebelum siap.
    if ([...gagal.values()].includes(sumber) && peta.getSource(sumber)) peta.refreshTiles(sumber);
  };
  const jadwalkan = (sumber: string) => {
    const catatan = pulih.get(sumber) ?? { ke: 0, tunda: 0 };
    const jeda = JEDA_PULIH_MS[catatan.ke];
    if (catatan.tunda || jeda === undefined) return;
    pulih.set(sumber, { ke: catatan.ke + 1, tunda: window.setTimeout(() => cobaLagi(sumber), jeda) });
  };

  peta.on("error", (kejadian) => {
    const { sourceId, tile } = kejadian as KejadianUbin;
    const alamat = tile?.tileID?.canonical;
    if (!sourceId || !alamat) {
      gagal.set(sourceId ?? "peta", sourceId ?? "peta");
      kabari();
      return;
    }
    const { x, y, z } = alamat;
    const kunci = `${sourceId}/${z}/${x}/${y}`;
    const ke = (percobaan.get(kunci) ?? 0) + 1;
    percobaan.set(kunci, ke);
    if (ke >= PERCOBAAN_MAKS || peta.getSource(sourceId)?.type !== "vector") {
      const baru = !gagal.has(kunci);
      gagal.set(kunci, sourceId);
      if (baru) kabari();
      jadwalkan(sourceId);
      return;
    }
    setTimeout(() => {
      if (peta.getSource(sourceId)) peta.refreshTiles(sourceId, [{ x, y, z }]);
    }, JEDA_AWAL_MS * ke);
  });

  peta.on("sourcedata", (kejadian) => {
    // Sumber yang gagal membaca daftar ubinnya sendiri dianggap pulih begitu daftar itu terbaca.
    if (kejadian.sourceDataType === "metadata" && gagal.delete(kejadian.sourceId)) kabari();
    const { sourceId, tile } = kejadian as KejadianUbin & { tile?: { state?: string } };
    const alamat = tile?.tileID?.canonical;
    if (!sourceId || !alamat || (tile as { state?: string }).state !== "loaded") return;
    const kunci = `${sourceId}/${alamat.z}/${alamat.x}/${alamat.y}`;
    percobaan.delete(kunci);
    if (!gagal.delete(kunci)) return;
    if (![...gagal.values()].includes(sourceId)) pulih.delete(sourceId);
    kabari();
  });
}
