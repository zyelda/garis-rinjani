interface Tetes {
  x: number;
  y: number;
  cepat: number;
}

const BATAS = { hp: 150, lebar: 260 };
let kanvas: HTMLCanvasElement | null = null;
let bingkai = 0;

export function hentikanHujan(): void {
  cancelAnimationFrame(bingkai);
  bingkai = 0;
  kanvas?.remove();
  kanvas = null;
}

// Kekuatan 0 sampai 1 mengikuti kode hujan BMKG, bukan pengukuran curah hujan.
export function mulaiHujan(wadah: HTMLElement, kekuatan: number): void {
  hentikanHujan();
  const k = document.createElement("canvas");
  k.className = "hujan";
  k.setAttribute("aria-hidden", "true");
  const lebar = (k.width = wadah.clientWidth);
  const tinggi = (k.height = wadah.clientHeight);
  wadah.append(k);
  kanvas = k;
  const c = k.getContext("2d")!;
  const jumlah = Math.round((lebar < 960 ? BATAS.hp : BATAS.lebar) * kekuatan);
  const tetes: Tetes[] = Array.from({ length: jumlah }, () => ({ x: Math.random() * lebar, y: Math.random() * tinggi, cepat: 0.7 + Math.random() * 0.5 }));
  c.strokeStyle = "rgb(222 234 236 / 45%)";
  let lalu = performance.now();
  const gambar = (kini: number) => {
    bingkai = requestAnimationFrame(gambar);
    if (document.hidden) return;
    const jeda = Math.min(50, kini - lalu);
    lalu = kini;
    c.clearRect(0, 0, lebar, tinggi);
    c.beginPath();
    for (const t of tetes) {
      t.y += t.cepat * jeda;
      if (t.y > tinggi) {
        t.y = -14;
        t.x = Math.random() * lebar;
      }
      c.moveTo(t.x, t.y);
      c.lineTo(t.x - 1.5, t.y + 13 * t.cepat);
    }
    c.stroke();
  };
  bingkai = requestAnimationFrame(gambar);
}
