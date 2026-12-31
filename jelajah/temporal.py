"""Petak Google Open Buildings 2.5D Temporal (2016 sampai 2023) yang menyentuh Lombok."""
import functools

from pyproj import Transformer

from umum import KOTAK, UTM, ambil

ASAL = "https://storage.googleapis.com/open-buildings-temporal-data/"
TAHUN = range(2016, 2024)
PITA_TINGGI, PITA_ADA = 2, 3
KOSONG = -99.0


@functools.cache
def petak_tahun(tahun, kotak=KOTAK):
    """Alamat dan batas UTM tiap petak di dalam kotak bujur lintang."""
    ubah = Transformer.from_crs(4326, UTM, always_xy=True)
    x0, y0 = ubah.transform(kotak[0], kotak[1])
    x1, y1 = ubah.transform(kotak[2], kotak[3])
    isi = ambil(f"{ASAL}v1/manifests/2d_EPSG_{UTM}_{tahun}_06_30.json").json()
    hasil = []
    for kumpulan in isi["tilesets"]:
        for s in kumpulan["sources"]:
            a, d = s["affineTransform"], s["dimensions"]
            kiri, atas = a["translateX"], a["translateY"]
            kanan, bawah = kiri + d["width"] * a["scaleX"], atas + d["height"] * a["scaleY"]
            if kiri < x1 and kanan > x0 and atas > y0 and bawah < y1:
                alamat = (isi["uriPrefix"] + s["uris"][0]).replace("gs://open-buildings-temporal-data/", ASAL)
                hasil.append(("/vsicurl/" + alamat, (kiri, bawah, kanan, atas)))
    return hasil
