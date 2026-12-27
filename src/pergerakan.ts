import type { Map as PetaMapLibre } from "maplibre-gl";
import { gambarBerita } from "./berita";
import type { KeadaanGerak } from "./gerak";
import { gambarLalin, mulaiLalin } from "./lalin";
import { gambarPesawat, mulaiPesawat } from "./pesawat";

export { isiBeritaKecamatan, isiBeritaLokasi, isiBeritaRingkas, isiVideo, kepalaBerita, kepalaVideo, letakBerita } from "./berita";
export { barisStatusLalin, isiLalin } from "./lalin";
export { LETAK_BANDARA, barisStatusPesawat, isiBandara, isiPesawat, isiPesawatRingkas, kepalaBandara, kepalaPesawat, letakPesawat } from "./pesawat";

export function mulaiPergerakan(saatBerubah: () => void): void {
  mulaiLalin(saatBerubah);
  mulaiPesawat(saatBerubah);
}

export function gambarPergerakan(peta: PetaMapLibre, keadaan: KeadaanGerak): void {
  gambarLalin(peta, keadaan);
  gambarBerita(peta, keadaan);
  gambarPesawat(peta, keadaan);
}
