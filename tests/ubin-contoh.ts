// Penulis ubin vektor kecil untuk tes, karena ubin asli TomTom tidak boleh disimpan di repo.
const varint = (n: number): number[] => (n < 128 ? [n] : [(n % 128) + 128, ...varint(Math.floor(n / 128))]);
const teks = (s: string) => [...new TextEncoder().encode(s)];
const isi = (nomor: number, b: number[]) => [...varint(nomor * 8 + 2), ...varint(b.length), ...b];
const zigzag = (n: number) => (n < 0 ? -n * 2 - 1 : n * 2);

export interface RuasContoh {
  tingkat: number;
  tutup?: boolean;
  garis?: [number, number][];
}

export function ubinContoh(ruas: RuasContoh[], lapisan = "Traffic flow"): Uint8Array<ArrayBuffer> {
  const nilai: number[][] = [];
  const fitur = ruas.map(({ tingkat, tutup, garis = [[0, 2048], [4096, 2048]] }) => {
    const pasang = (kunci: number, b: number[]) => [kunci, nilai.push(b) - 1];
    const desimal = [...new Uint8Array(new Float64Array([tingkat]).buffer)];
    const tanda = [...pasang(0, [0x19, ...desimal]), ...(tutup ? pasang(1, [0x38, 1]) : [])].flatMap(varint);
    const [awal, ...sisa] = garis;
    let [x, y] = awal!;
    const bentuk = [9, zigzag(x), zigzag(y), sisa.length * 8 + 2];
    for (const [x2, y2] of sisa) {
      bentuk.push(zigzag(x2 - x), zigzag(y2 - y));
      [x, y] = [x2, y2];
    }
    return [...isi(2, tanda), 0x18, 2, ...isi(4, bentuk.flatMap(varint))];
  });
  const satu = [
    ...isi(1, teks(lapisan)),
    ...fitur.flatMap((f) => isi(2, f)),
    ...["traffic_level", "road_closure"].flatMap((k) => isi(3, teks(k))),
    ...nilai.flatMap((v) => isi(4, v)),
    0x28, ...varint(4096), 0x78, 2,
  ];
  return new Uint8Array(isi(3, satu));
}
