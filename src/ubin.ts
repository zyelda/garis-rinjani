import type { Map as PetaMapLibre } from "maplibre-gl";

const PERCOBAAN_MAKS = 3;
const JEDA_AWAL_MS = 1500;

interface AlamatUbin {
  x: number;
  y: number;
  z: number;
}

interface KejadianUbin {
  sourceId?: string;
  tile?: { tileID?: { canonical?: AlamatUbin } };
}

// MapLibre tidak mencoba ulang ubin yang gagal, padahal di jaringan seluler kegagalan sesaat itu biasa.
export function jagaUbin(peta: PetaMapLibre, lapor: (sumberGagal: string[]) => void): void {
  const percobaan = new Map<string, number>();
  const gagal = new Map<string, string>();
  const kabari = () => lapor([...new Set(gagal.values())]);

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
    if (ke >= PERCOBAAN_MAKS) {
      gagal.set(kunci, sourceId);
      kabari();
      return;
    }
    setTimeout(() => {
      if (peta.getSource(sourceId)) peta.refreshTiles(sourceId, [{ x, y, z }]);
    }, JEDA_AWAL_MS * ke);
  });

  peta.on("sourcedata", (kejadian) => {
    const { sourceId, tile } = kejadian as KejadianUbin & { tile?: { state?: string } };
    const alamat = tile?.tileID?.canonical;
    if (!sourceId || !alamat || (tile as { state?: string }).state !== "loaded") return;
    const kunci = `${sourceId}/${alamat.z}/${alamat.x}/${alamat.y}`;
    percobaan.delete(kunci);
    if (gagal.delete(kunci)) kabari();
  });
}
