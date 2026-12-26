import { describe, expect, it } from "vitest";
import { PencatatBingkai, PenjagaKelancaran, ringkas } from "../src/fps";
import { setingkatDiBawah, tingkatAwal } from "../src/kualitas";
import { cahayaUntuk, namaArah, namaFase, posisiMatahari } from "../src/matahari";
import { jamWita, menitWita, padaMenitWita } from "../src/waktu";

describe("waktu WITA", () => {
  it("menggeser UTC delapan jam, termasuk saat berganti hari", () => {
    expect(jamWita(new Date("2026-12-26T19:22:46Z"))).toBe("03.22 WITA");
    expect(jamWita(new Date("2026-12-26T15:59:00Z"))).toBe("23.59 WITA");
    expect(jamWita(new Date("2026-12-26T16:00:00Z"))).toBe("00.00 WITA");
  });

  it("menjaga tanggal WITA saat menit diubah", () => {
    const dini = new Date("2026-12-26T19:22:46Z");
    expect(padaMenitWita(dini, 0).toISOString()).toBe("2026-12-26T16:00:00.000Z");
    expect(padaMenitWita(dini, 1439).toISOString()).toBe("2026-12-27T15:59:00.000Z");
    expect(menitWita(padaMenitWita(dini, 872))).toBe(872);
  });
});

describe("matahari di Lombok", () => {
  it("terbit di timur dan terbenam di barat", () => {
    const pagi = posisiMatahari(new Date("2026-03-20T00:00:00Z"));
    const sore = posisiMatahari(new Date("2026-03-20T09:30:00Z"));
    expect(namaArah(pagi.azimut)).toBe("timur");
    expect(namaArah(sore.azimut)).toBe("barat");
  });

  it("lewat di selatan pada Desember dan di utara pada Juni", () => {
    const desember = posisiMatahari(new Date("2026-12-21T04:15:00Z"));
    const juni = posisiMatahari(new Date("2026-06-21T04:15:00Z"));
    expect(namaArah(desember.azimut)).toBe("selatan");
    expect(namaArah(juni.azimut)).toBe("utara");
    expect(desember.ketinggian).toBeGreaterThan(70);
    expect(juni.ketinggian).toBeGreaterThan(50);
    expect(juni.ketinggian).toBeLessThan(62);
  });

  it("membedakan fajar dari senja", () => {
    expect(namaFase({ ketinggian: -3, azimut: 110 })).toBe("Fajar sipil");
    expect(namaFase({ ketinggian: -3, azimut: 250 })).toBe("Senja sipil");
    expect(namaFase({ ketinggian: -40, azimut: 180 })).toBe("Malam");
  });

  it("mengubah cahaya tanpa lompatan di seluruh ketinggian", () => {
    let sebelum = cahayaUntuk(-90);
    for (let h = -90; h <= 90; h += 0.25) {
      const kini = cahayaUntuk(h);
      expect(Math.abs(kini.terangCitra - sebelum.terangCitra)).toBeLessThan(0.02);
      expect(Math.abs(kini.selubungMalam - sebelum.selubungMalam)).toBeLessThan(0.02);
      expect(kini.langit).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
      sebelum = kini;
    }
  });
});

describe("pengukur kelancaran", () => {
  it("menghitung median dan mengabaikan waktu peta diam", () => {
    const pencatat = new PencatatBingkai();
    for (let i = 0; i <= 30; i++) pencatat.catat(i * 20);
    pencatat.catat(30_000);
    const hasil = ringkas(pencatat.sejak(0));
    expect(hasil).toEqual({ median: 50, lambat: 50, bingkai: 30 });
  });

  it("tidak menyimpulkan dari bingkai yang terlalu sedikit", () => {
    expect(ringkas([16, 16, 16])).toBeNull();
  });

  it("menurunkan kualitas hanya setelah lima detik lambat", () => {
    const penjaga = new PenjagaKelancaran();
    const hasil = Array.from({ length: 100 }, () => penjaga.perluTurun(50));
    expect(hasil.indexOf(true)).toBe(99);
  });

  it("tidak menurunkan kualitas karena satu sendatan", () => {
    const penjaga = new PenjagaKelancaran();
    for (let i = 0; i < 2000; i++) expect(penjaga.perluTurun(i % 20 === 0 ? 120 : 16)).toBe(false);
  });
});

describe("tingkat kualitas", () => {
  it("menghormati hemat data dan memori kecil", () => {
    expect(tingkatAwal({ hematData: true, memoriGb: 8, layarSentuh: false })).toBe("ringan");
    expect(tingkatAwal({ hematData: false, memoriGb: 2, layarSentuh: true })).toBe("ringan");
    expect(tingkatAwal({ hematData: false, memoriGb: 6, layarSentuh: true })).toBe("sedang");
    expect(tingkatAwal({ hematData: false, memoriGb: undefined, layarSentuh: false })).toBe("tinggi");
  });

  it("berhenti di tingkat ringan", () => {
    expect(setingkatDiBawah("tinggi")).toBe("sedang");
    expect(setingkatDiBawah("sedang")).toBe("ringan");
    expect(setingkatDiBawah("ringan")).toBe("ringan");
  });
});
