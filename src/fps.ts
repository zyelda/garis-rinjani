// MapLibre hanya menggambar saat ada perubahan. Jeda sepanjang ini berarti peta diam, bukan lambat.
const JEDA_DIAM_MS = 1000;

function persentil(terurut: number[], p: number): number {
  return terurut[Math.min(terurut.length - 1, Math.floor(terurut.length * p))]!;
}

export interface RingkasanFps {
  median: number;
  lambat: number;
  bingkai: number;
}

export function ringkas(jeda: number[]): RingkasanFps | null {
  if (jeda.length < 10) return null;
  const terurut = [...jeda].sort((a, b) => a - b);
  return {
    median: Math.round(1000 / persentil(terurut, 0.5)),
    lambat: Math.round(1000 / persentil(terurut, 0.9)),
    bingkai: jeda.length,
  };
}

export class PencatatBingkai {
  private terakhir: number | null = null;
  private catatan: { pada: number; jeda: number }[] = [];

  catat(kini: number): void {
    if (this.terakhir !== null) {
      const jeda = kini - this.terakhir;
      if (jeda > 0 && jeda < JEDA_DIAM_MS) this.catatan.push({ pada: kini, jeda });
    }
    this.terakhir = kini;
    if (this.catatan.length > 6000) this.catatan.splice(0, 3000);
  }

  sejak(waktu: number): number[] {
    return this.catatan.filter((c) => c.pada >= waktu).map((c) => c.jeda);
  }

  putus(): void {
    this.terakhir = null;
  }
}

// Hanya menurunkan, tidak pernah menaikkan, supaya kualitas tidak bolak-balik.
export class PenjagaKelancaran {
  private lamaLambat = 0;

  constructor(
    private readonly batasFps = 25,
    private readonly batasMs = 5000,
  ) {}

  perluTurun(jedaMs: number): boolean {
    if (jedaMs <= 0 || jedaMs >= JEDA_DIAM_MS) return false;
    const lambat = 1000 / jedaMs < this.batasFps;
    this.lamaLambat = lambat ? this.lamaLambat + jedaMs : Math.max(0, this.lamaLambat - jedaMs * 2);
    if (this.lamaLambat < this.batasMs) return false;
    this.lamaLambat = 0;
    return true;
  }
}
