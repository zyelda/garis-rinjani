"""Bangunan Kota Mataram dari Google Open Buildings v3, dengan tinggi dari 2.5D Temporal 2023."""
import csv
import io
import time
import zlib

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
import requests
from rasterio.features import rasterize
from shapely import from_wkt

from temporal import KOSONG, PITA_ADA, PITA_TINGGI, petak_tahun
from umum import KEPALA, KOTAK, UNDUHAN, UTM, VSICURL, ambil, kecamatan, periksa, petak, terbitkan

ASAL = "https://storage.googleapis.com/open-buildings-data/v3/"
SEL = "2dd"
TINGGI_BAWAAN = 3.5
LUAS_MIN = 20
# Makin jauh, makin sedikit bangunan kecil yang digambar, supaya tiap petak tetap di bawah 200 KB.
TINGKAT = ((13, 120), (14, 45), (15, LUAS_MIN))
PETAK_MAKS = 200_000


def unduh_lombok():
    """Baca berkas 1,86 GB sambil mengalir dan simpan hanya baris di dalam kotak Lombok."""
    tujuan = UNDUHAN / "bangunan_lombok.csv"
    if tujuan.exists():
        return tujuan
    UNDUHAN.mkdir(parents=True, exist_ok=True)
    sementara = tujuan.with_suffix(".sebagian")
    letak, sisa, urai, total = 0, b"", zlib.decompressobj(31), None
    with open(sementara, "wb") as keluar:
        while total is None or letak < total:
            try:
                with requests.get(f"{ASAL}polygons_s2_level_4_gzip/{SEL}_buildings.csv.gz", headers={**KEPALA, "Range": f"bytes={letak}-"}, stream=True, timeout=60) as r:
                    r.raise_for_status()
                    total = letak + int(r.headers["Content-Length"])
                    for potongan in r.raw.stream(1 << 20, decode_content=False):
                        letak += len(potongan)
                        baris = (sisa + urai.decompress(potongan)).split(b"\n")
                        sisa = baris.pop()
                        for b in baris:
                            if b.startswith(b"latitude"):
                                keluar.write(b + b"\n")
                                continue
                            lat, lon, _ = b.split(b",", 2)
                            if KOTAK[1] < float(lat) < KOTAK[3] and KOTAK[0] < float(lon) < KOTAK[2]:
                                keluar.write(b + b"\n")
            except requests.RequestException:
                time.sleep(5)
    sementara.replace(tujuan)
    return tujuan


def ambang():
    for baris in csv.DictReader(io.StringIO(ambil(f"{ASAL}score_thresholds_s2_level_4.csv").text)):
        if baris["s2_token"] == SEL:
            return float(baris["confidence_threshold_90%_precision"])
    raise LookupError("ambang keyakinan tidak ditemukan")


def tinggi_median(data):
    """Median tinggi di dalam tiap denah, dibaca pada kisi 2 meter."""
    hasil = np.full(len(data), np.nan)
    batas = data.total_bounds
    with rasterio.Env(**VSICURL):
        for alamat, (kiri, bawah, kanan, atas) in petak_tahun(2023):
            if kiri >= batas[2] or kanan <= batas[0] or bawah >= batas[3] or atas <= batas[1]:
                continue
            sisi = 6250
            with rasterio.open(alamat) as d:
                tinggi, ada = d.read([PITA_TINGGI, PITA_ADA], out_shape=(2, sisi, sisi))
            letak = rasterio.transform.from_bounds(kiri, bawah, kanan, atas, sisi, sisi)
            di_sini = data.cx[kiri:kanan, bawah:atas]
            if di_sini.empty or (tinggi == KOSONG).all():
                continue
            nomor = rasterize(zip(di_sini.geometry, di_sini.index + 1), out_shape=(sisi, sisi), transform=letak, fill=0, dtype="int32")
            sah = (nomor > 0) & (tinggi > 0) & (ada >= 0.3)
            median = pd.Series(tinggi[sah]).groupby(nomor[sah] - 1).median()
            hasil[median.index] = np.fmax(hasil[median.index], median.values)
    return hasil


def jalankan():
    batas_yakin = ambang()
    semua = pd.read_csv(unduh_lombok(), usecols=["latitude", "longitude", "area_in_meters", "confidence", "geometry"])
    mataram = kecamatan().loc[lambda k: k["kode"].str.startswith("52.71")]
    x0, y0, x1, y1 = mataram.total_bounds
    dekat = semua[semua.latitude.between(y0, y1) & semua.longitude.between(x0, x1) & (semua.confidence >= batas_yakin) & (semua.area_in_meters >= LUAS_MIN)]
    data = gpd.GeoDataFrame({"luas": dekat.area_in_meters.values}, geometry=from_wkt(dekat.geometry.values), crs=4326)
    data = data[data.representative_point().within(mataram.union_all())].to_crs(UTM).reset_index(drop=True)
    periksa(20_000 < len(data) < 250_000, f"{len(data)} bangunan di Mataram, di luar dugaan")
    tinggi = tinggi_median(data)
    berukur = float(np.isfinite(tinggi).mean())
    periksa(berukur > 0.6, f"hanya {berukur:.0%} bangunan yang punya perkiraan tinggi")
    periksa(np.nanmax(tinggi) <= 100, "ada tinggi di atas 100 meter")
    data["est"] = (~np.isfinite(tinggi)).astype(int)
    data["h"] = np.round(np.where(np.isfinite(tinggi), np.clip(tinggi, 2, None), TINGGI_BAWAAN) * 2) / 2
    berkas = {}
    for zoom, luas_min in TINGKAT:
        berkas |= petak(data.loc[data.luas >= luas_min, ["h", "est", "geometry"]], "bangunan", (zoom, zoom))
    besar = {n: len(b) for n, b in berkas.items() if len(b) > PETAK_MAKS}
    periksa(not besar, f"petak lebih dari 200 KB: {besar}")
    terbitkan(
        "bangunan",
        berkas,
        periode="Denah sampai Mei 2023, tinggi 2023",
        lisensi="CC BY 4.0",
        atribusi="Google Open Buildings",
        keterbatasan="Tinggi adalah perkiraan komputer dari citra satelit. Bangunan kecil atau tertutup pohon bisa tidak tercatat.",
        tambahan={"zoom": [13, 15], "jumlah": len(data), "berukur": round(berukur, 3), "ambang": batas_yakin, "tinggiPersentil": [float(np.nanpercentile(tinggi, p).round(1)) for p in (10, 50, 90, 99)]},
        batas=tuple(round(float(b), 4) for b in mataram.total_bounds),
    )
