"""Gempa 2018 dan sejarahnya dari USGS."""
import datetime

from umum import ambil, json_bytes, periksa, ringkas, terbitkan

ALAMAT = "https://earthquake.usgs.gov/fdsnws/event/1/query"
KOTAK_GEMPA = {"minlatitude": -9.3, "maxlatitude": -7.9, "minlongitude": 115.4, "maxlongitude": 117.1}


def tanya(**isi):
    fitur = ambil(ALAMAT, params={"format": "geojson", "orderby": "time-asc", **KOTAK_GEMPA, **isi}).json()["features"]
    hasil = []
    for f in fitur:
        lon, lat, dalam = f["geometry"]["coordinates"]
        periksa(115.4 <= lon <= 117.1 and -9.3 <= lat <= -7.9, f"gempa {f['id']} di luar kotak")
        hasil.append([f["id"], f["properties"]["time"], ringkas(f["properties"]["mag"], 1), None if dalam is None else ringkas(dalam, 1), ringkas(lon, 3), ringkas(lat, 3)])
    return hasil


def jalankan():
    rangkaian = tanya(starttime="2018-07-28", endtime="2018-12-31", minmagnitude=4)
    sejarah = tanya(starttime="1900-01-01", minmagnitude=5)
    periksa(len(rangkaian) >= 150, f"rangkaian 2018 hanya {len(rangkaian)} gempa")
    periksa(len(sejarah) >= 60, f"sejarah hanya {len(sejarah)} gempa")
    utama = max(rangkaian, key=lambda g: g[2])
    jam = datetime.datetime.fromtimestamp(utama[1] / 1000, datetime.timezone.utc)
    periksa(utama[2] == 6.9 and jam.strftime("%Y-%m-%d %H:%M") == "2018-08-05 11:46", f"gempa utama terbaca M{utama[2]} {jam}")
    terakhir = datetime.datetime.fromtimestamp(sejarah[-1][1] / 1000, datetime.timezone.utc)
    terbitkan(
        "gempa",
        {"gempa.json": json_bytes({"rangkaian": rangkaian, "sejarah": sejarah})},
        periode="28 Juli sampai 30 Desember 2018, dan M5 ke atas sejak 1900",
        lisensi="Bebas dipakai",
        atribusi="U.S. Geological Survey",
        keterbatasan="Gempa kecil dan gempa lama tidak lengkap. Kedalaman yang tertulis tepat 10 km adalah angka bawaan, bukan hasil ukur.",
        tambahan={"jumlah": {"rangkaian": len(rangkaian), "sejarah": len(sejarah)}, "gempaTerakhir": terakhir.strftime("%Y-%m-%d")},
    )
