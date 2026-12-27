import { expect, it } from "vitest";
import { uraiPenerbangan } from "../bersama/penerbangan";

// Bentuknya mengikuti jawaban asli lombok-airport.co.id tanggal 27 Desember 2026.
const baris = (isi: object) => ({
  actual: null, airportcode: "LOP", arrdep: "A", beltnumber: "2", desknumber: null, domint: "D", estimate: null, flightno: "GA-430", flightstat: "On Scheduled",
  fromto: "CGK", fromtolocation: "Jakarta", gatenumber: null, operator: "GA", schedule: "2026-12-27 14:00:00", terminal: "D", transit: null, ...isi,
});
const urai = (...isi: object[]) => uraiPenerbangan({ response: "This is get method", data: isi.map(baris) });

it("membaca jam papan bandara sebagai WITA", () => {
  expect(urai({ actual: "2026-12-27 13:52:00", flightstat: "Landed" })).toEqual([
    { arah: "datang", nomor: "GA-430", maskapai: "Garuda Indonesia", kota: "Jakarta", jadwal: "2026-12-27T06:00:00.000Z", perkiraan: null, nyata: "2026-12-27T05:52:00.000Z", status: "sudah mendarat" },
  ]);
});

it("memakai nama kota sekarang, dan tidak menebak maskapai atau status yang tidak dikenal", () => {
  const [a, b, c] = urai({ arrdep: "D", fromto: "UPG", fromtolocation: "Ujung Pandang", flightstat: "DELAY OPR" }, { flightno: "PKOAM", flightstat: "Diverted" }, { flightstat: "" });
  expect(a).toMatchObject({ arah: "berangkat", kota: "Makassar", status: "terlambat" });
  expect(b).toMatchObject({ maskapai: null, status: "Diverted" });
  expect(c).toMatchObject({ status: "belum ada keterangan" });
});

it("melewati baris tanpa jadwal dan gagal dengan jelas kalau bentuknya berubah", () => {
  expect(urai({ schedule: "0000-00-00 00:00:00" }, { schedule: null }, { flightno: "" })).toEqual([]);
  expect(() => uraiPenerbangan({ message: "Too Many Attempts." })).toThrow("bentuk data papan bandara berubah");
});
