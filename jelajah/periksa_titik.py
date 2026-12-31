"""Bandingkan lima titik acak dari tiap dataset yang sudah terbit dengan sumber aslinya.

Pakai: python jelajah/periksa_titik.py [id ...]. Tidak mengubah berkas apa pun.
"""
import gzip
import json
import math
import pathlib
import random
import sys
import tempfile

import geopandas as gpd
import h3
import numpy as np
import pandas as pd
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.features import rasterize
from shapely import from_wkt
from shapely.geometry import Point, shape

import citra
import gempa
import hutan
from temporal import KOSONG, PITA_ADA, petak_tahun
from umum import KELUARAN, MANIFEST, UNDUHAN, UTM, VSICURL, ambil, daratan

JUMLAH = 5
DATA = json.loads(MANIFEST.read_text("utf8"))["dataset"]


def folder(id):
    return KELUARAN / DATA[id]["berkas"]


def isi_petak(id, titik, zoom):
    """Semua bidang di petak terbit yang memuat titik itu, dalam bujur lintang."""
    z, lebar, lintang = zoom, 2**zoom, math.radians(titik.y)
    x, y = int((titik.x + 180) / 360 * lebar), int((1 - math.asinh(math.tan(lintang)) / math.pi) / 2 * lebar)
    berkas = folder(id) / f"{z}/{x}/{y}.bin"
    if not berkas.exists():
        return None
    with tempfile.TemporaryDirectory() as sementara:
        buka = pathlib.Path(sementara) / f"{y}.pbf"
        buka.write_bytes(gzip.decompress(berkas.read_bytes()))
        return gpd.read_file(buka, engine="pyogrio", X=x, Y=y, Z=z).set_crs(3857, allow_override=True).to_crs(4326)


def kena(id, titik, zoom, longgar_m):
    data = isi_petak(id, titik, zoom)
    if data is None:
        return None
    jarak = data.to_crs(UTM).distance(gpd.GeoSeries([titik], crs=4326).to_crs(UTM).iloc[0])
    dekat = data[jarak <= longgar_m]
    return None if dekat.empty else data.loc[jarak.idxmin()]


def periksa_gempa():
    semua = json.loads((folder("gempa") / "gempa.json").read_text("utf8"))
    for id, waktu, mag, dalam, lon, lat in random.sample(list({g[0]: g for g in semua["rangkaian"] + semua["sejarah"]}.values()), JUMLAH):
        f = ambil(gempa.ALAMAT, params={"format": "geojson", "eventid": id}).json()
        x, y, z = f["geometry"]["coordinates"]
        asli = (f["properties"]["time"], round(f["properties"]["mag"], 1), round(z, 1), round(x, 3), round(y, 3))
        yield asli == (waktu, mag, dalam, lon, lat), f"{id} M{mag} {dalam} km"


def periksa_hutan():
    tahun, letak = hutan.baca("lossyear")
    pohon, _ = hutan.baca("treecover2000")
    darat = rasterize([daratan(-200)], out_shape=tahun.shape, transform=letak).astype(bool)
    baris, kolom = np.nonzero((tahun > 0) & (pohon >= hutan.TUTUPAN_MIN) & darat)
    for i in random.sample(range(len(baris)), JUMLAH):
        titik = Point(*(letak * (kolom[i] + 0.5, baris[i] + 0.5)))
        dapat = kena("hutan", titik, 12, 5)
        asli = int(tahun[baris[i], kolom[i]])
        yield dapat is not None and int(dapat["y"]) == asli, f"{titik.x:.4f},{titik.y:.4f} sumber {2000 + asli}, petak {None if dapat is None else 2000 + int(dapat['y'])}"


def periksa_longsor():
    asli = gpd.read_file(UNDUHAN / "longsor" / "Ferrario_2019a.shp")
    asli = asli[asli.representative_point().within(daratan())]
    for titik in asli.sample(JUMLAH, random_state=random.randrange(10**6)).representative_point():
        yield kena("longsor", titik, 13, 5) is not None, f"{titik.x:.4f},{titik.y:.4f}"


def periksa_bangunan():
    d = DATA["bangunan"]
    x0, y0, x1, y1 = d["bounds"]
    asli = pd.read_csv(UNDUHAN / "bangunan_lombok.csv")
    # Kotak dipersempit supaya yang terpilih pasti di dalam batas kota.
    x0, x1, y0, y1 = x0 + 0.03, x1 - 0.03, y0 + 0.02, y1 - 0.02
    asli = asli[asli.latitude.between(y0, y1) & asli.longitude.between(x0, x1) & (asli.confidence >= d["ambang"]) & (asli.area_in_meters >= 25)]
    for b in asli.sample(JUMLAH, random_state=random.randrange(10**6)).itertuples():
        titik = from_wkt(b.geometry).representative_point()
        dapat = kena("bangunan", titik, 15, 2)
        yield dapat is not None and 2 <= dapat["h"] <= 100, f"{titik.x:.5f},{titik.y:.5f} luas {b.area_in_meters:.0f} m2, tinggi {None if dapat is None else dapat['h']} m"


def periksa_penduduk():
    fitur = json.loads((folder("penduduk") / "heksagon.json").read_text("utf8"))["features"]
    kontur = gpd.read_file(next(UNDUHAN.glob("kontur_population_ID_*.gpkg")), bbox=tuple(Transformer.from_crs(4326, 3857, always_xy=True).transform_bounds(115.7, -9.05, 116.85, -8.1))).set_index("h3")["population"]
    contoh = random.sample([f for f in fitur if f["properties"]["p"] > 0], JUMLAH)
    jiwa = []
    for f in contoh:
        g = shape(f["geometry"])
        kode = h3.latlng_to_cell(g.centroid.y, g.centroid.x, 8)
        m = gpd.GeoSeries([g], crs=4326).to_crs(UTM).iloc[0]
        jumlah = banyak = 0
        with rasterio.Env(**VSICURL):
            for alamat, (kiri, bawah, kanan, atas) in petak_tahun(2023):
                a, b, c, d = max(kiri, m.bounds[0]), max(bawah, m.bounds[1]), min(kanan, m.bounds[2]), min(atas, m.bounds[3])
                if a >= c or b >= d:
                    continue
                with rasterio.open(alamat) as r:
                    j = r.window(a, b, c, d)
                    bentuk = (max(1, int((d - b) / 4)), max(1, int((c - a) / 4)))
                    nilai = r.read(PITA_ADA, window=j, out_shape=bentuk, resampling=Resampling.average)
                topeng = rasterize([m], out_shape=bentuk, transform=rasterio.transform.from_bounds(a, b, c, d, bentuk[1], bentuk[0])).astype(bool) & (nilai != KOSONG)
                jumlah, banyak = jumlah + nilai[topeng].sum(), banyak + topeng.sum()
        asli = 100 * jumlah / banyak
        jiwa.append((f["properties"]["p"], float(kontur.get(kode, 0))))
        yield abs(asli - f["properties"]["b23"]) <= max(0.4, 0.1 * asli), f"{kode} sumber {asli:.2f}%, terbit {f['properties']['b23']}%"
    jiwa.sort()
    yield all(a[1] <= b[1] for a, b in zip(jiwa, jiwa[1:])), f"urutan padat sama dengan urutan jiwa Kontur {jiwa}"


def periksa_citra():
    pilihan = [(w, t) for w in DATA["citra"]["wilayah"] for t in w["tanggal"]]
    for w, t in random.sample(pilihan, JUMLAH):
        butir = ambil(f"https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/{t['id']}").json()
        gambar = np.asarray(Image.open(folder("citra") / f"{w['id']}-{t['tanggal']}.webp").convert("RGB")).astype(float)
        x0, y0, x1, y1 = Transformer.from_crs(4326, 3857, always_xy=True).transform_bounds(*w["kotak"])
        with rasterio.Env(**VSICURL):
            asli = citra.baca(butir["assets"]["visual"]["href"], (x0, y0, x1, y1), 150, [1, 2, 3], Resampling.average)
        i, j = random.randrange(5, 145), random.randrange(5, 145)
        harap = 255 * np.clip(asli[:, i, j].astype(float) / 235, 0, 1) ** 0.8
        dapat = gambar[i * 10 : i * 10 + 10, j * 10 : j * 10 + 10].mean((0, 1))
        yield np.abs(harap - dapat).max() < 14, f"{w['id']} {t['tanggal']} sumber {harap.round().astype(int).tolist()}, terbit {dapat.round().astype(int).tolist()}"


if __name__ == "__main__":
    gagal = 0
    for id in sys.argv[1:] or [i for i in DATA if i != "karang"]:
        for benar, uraian in globals()[f"periksa_{id}"]():
            gagal += not benar
            print("cocok " if benar else "BEDA  ", id, uraian, flush=True)
    sys.exit(gagal > 0)
