import type { Titik } from "./tipe";

const RADIUS_BUMI_KM = 6371;
const rad = (derajat: number) => (derajat * Math.PI) / 180;

export function jarakKm([lonA, latA]: Titik, [lonB, latB]: Titik): number {
  const a = Math.sin(rad(latB - latA) / 2) ** 2 + Math.cos(rad(latA)) * Math.cos(rad(latB)) * Math.sin(rad(lonB - lonA) / 2) ** 2;
  return 2 * RADIUS_BUMI_KM * Math.asin(Math.sqrt(a));
}

export function diDalam([x, y]: Titik, cincin: Titik[]): boolean {
  let dalam = false;
  for (let i = 0, j = cincin.length - 1; i < cincin.length; j = i++) {
    const [xi, yi] = cincin[i]!;
    const [xj, yj] = cincin[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dalam = !dalam;
  }
  return dalam;
}
