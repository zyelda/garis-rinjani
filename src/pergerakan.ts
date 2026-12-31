import type { Map as PetaMapLibre } from "maplibre-gl";
import { gambarBerita } from "./berita";
import { gambarCctv } from "./cctv";
import { gambarGenangan, mulaiGenangan } from "./genangan";
import type { KeadaanGerak } from "./gerak";
import { gambarHujanSatelit, mulaiHujanSatelit } from "./hujan-satelit";
import { gambarLalin, mulaiLalin } from "./lalin";
import { gambarLaporan, mulaiLaporan } from "./laporan";
import { mulaiOrbit } from "./orbit";
import { gambarPesawat, mulaiPesawat } from "./pesawat";
import { mulaiRadio } from "./radio";

export { isiBeritaKecamatan, isiBeritaLokasi, isiBeritaRingkas, isiVideo, kepalaBerita, kepalaVideo, letakBerita } from "./berita";
export { isiCctv, isiCctvSatu, kepalaCctv, letakCctv } from "./cctv";
export { isiGenangan, isiGenanganKecamatan } from "./genangan";
export { isiHujanSatelit } from "./hujan-satelit";
export { barisStatusLalin, isiLalin } from "./lalin";
export { isiLaporan, isiLaporanSatu, kepalaLaporan, letakLaporan } from "./laporan";
export { isiOrbit, isiOrbitSatu, kepalaOrbit } from "./orbit";
export { LETAK_BANDARA, barisStatusPesawat, isiBandara, isiPesawat, isiPesawatRingkas, kepalaBandara, kepalaPesawat, letakPesawat } from "./pesawat";
export { isiRadio } from "./radio";

export function mulaiPergerakan(saatBerubah: () => void): void {
  mulaiLalin(saatBerubah);
  mulaiPesawat(saatBerubah);
  mulaiGenangan(saatBerubah);
  mulaiLaporan(saatBerubah);
  mulaiHujanSatelit(saatBerubah);
  mulaiOrbit(saatBerubah);
  mulaiRadio(saatBerubah);
}

export function gambarPergerakan(peta: PetaMapLibre, keadaan: KeadaanGerak): void {
  gambarLalin(peta, keadaan);
  gambarBerita(peta, keadaan);
  gambarPesawat(peta, keadaan);
  gambarGenangan(peta, keadaan);
  gambarHujanSatelit(peta, keadaan);
  gambarCctv(peta, keadaan);
  gambarLaporan(peta, keadaan);
}
