import { describe, expect, it } from "vitest";
import { dariOpenSky, dariReadsb } from "../worker/pesawat";

// Semua pesawat di berkas ini contoh buatan untuk tes, bukan data nyata.
describe("pengurai data pesawat", () => {
  it("membaca bentuk readsb dan menghitung umur posisi", () => {
    const hasil = dariReadsb({
      now: 1_800_000_000_000,
      ac: [
        { hex: "abc123", flight: "TES001  ", t: "AT76", lat: -8.7, lon: 116.2, alt_baro: 4500, gs: 210.4, track: 91, seen_pos: 12 },
        { hex: "abc124", lat: -8.75, lon: 116.27, alt_baro: "ground" },
        { hex: "abc125", flight: "TANPA" },
      ],
    });
    expect(hasil).toHaveLength(2);
    expect(hasil[0]).toMatchObject({ panggilan: "TES001", ketinggianKaki: 4500, posisiPada: "2027-01-15T07:59:48.000Z" });
    expect(hasil[1]).toMatchObject({ panggilan: null, ketinggianKaki: 0, arah: null });
  });

  it("menerima langit kosong sebagai kosong, bukan gagal", () => {
    expect(dariReadsb({ ac: [], now: 1 })).toEqual([]);
    expect(dariOpenSky({ time: 1_800_000_000, states: null })).toEqual([]);
  });

  it("menolak bentuk data yang berubah", () => {
    expect(() => dariReadsb({ aircraft: [] })).toThrow("bentuk data berubah");
    expect(() => dariOpenSky({})).toThrow("bentuk data berubah");
  });

  it("mengubah satuan OpenSky ke kaki dan knot", () => {
    const [satu] = dariOpenSky({
      time: 1_800_000_000,
      states: [["abc126", "TES002 ", "Contoh", 1_799_999_990, 1_800_000_000, 116.3, -8.6, 1000, false, 100, 45]],
    });
    expect(satu).toMatchObject({ panggilan: "TES002", ketinggianKaki: 3281, kecepatanKnot: 194, arah: 45 });
  });
});
