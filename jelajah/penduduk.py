"""Kepadatan penduduk Kontur dan pertumbuhan bangunan 2016 sampai 2023, digabung per heksagon H3."""
import gzip
import shutil
from concurrent.futures import ThreadPoolExecutor

import geopandas as gpd
import h3
import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.features import rasterize
from shapely.geometry import shape

from temporal import KOSONG, PITA_ADA, TAHUN, petak_tahun
from umum import KOTAK, UNDUHAN, UTM, VSICURL, ambil, daratan, json_bytes, periksa, ringkas, terbitkan, unduh

PAKET = "https://data.humdata.org/api/3/action/package_show?id=kontur-population-indonesia"
RESOLUSI = 8
SISI = 1562


def heksagon():
    """Semua heksagon yang menyentuh daratan Lombok, dengan peringkat kepadatannya."""
    terbaru = max((r for r in ambil(PAKET).json()["result"]["resources"] if r["name"].startswith("kontur_population_ID_")), key=lambda r: r["name"])
    terkompres = unduh(terbaru["download_url"], terbaru["name"] + ".gz")
    berkas = UNDUHAN / terbaru["name"]
    if not berkas.exists():
        with gzip.open(terkompres) as masuk, open(berkas, "wb") as keluar:
            shutil.copyfileobj(masuk, keluar)
    ubah = Transformer.from_crs(4326, 3857, always_xy=True)
    kotak = (*ubah.transform(*KOTAK[:2]), *ubah.transform(*KOTAK[2:]))
    kontur = gpd.read_file(berkas, bbox=kotak).set_index("h3")["population"]
    darat = daratan(60)
    kode = sorted({k for bagian in getattr(darat, "geoms", [darat]) for k in h3.geo_to_cells(bagian.buffer(0.006), RESOLUSI)})
    data = gpd.GeoDataFrame({"h": kode}, geometry=[shape(h3.cells_to_geo([k])) for k in kode], crs=4326)
    data = data[data.intersects(darat)].reset_index(drop=True)
    jiwa = data["h"].map(kontur)
    # Jumlah jiwa Kontur terlalu rendah untuk Lombok, jadi yang disimpan hanya urutannya dari jarang (1) sampai padat (100).
    data["p"] = (jiwa.rank(pct=True) * 100).round().fillna(0).astype(int)
    periksa((data["p"] > 0).sum() > 3_000, "heksagon berpenduduk terlalu sedikit")
    return data, terbaru["name"][-13:-5]


def keberadaan(tugas):
    alamat, batas, bentuk = tugas
    letak = rasterio.transform.from_bounds(*batas, SISI, SISI)
    with rasterio.Env(**VSICURL), rasterio.open(alamat) as d:
        nilai = d.read(PITA_ADA, out_shape=(SISI, SISI))
    sah = nilai != KOSONG
    if not sah.any() or not bentuk:
        return None
    nomor = rasterize(bentuk, out_shape=nilai.shape, transform=letak, fill=0, dtype="int32")
    pakai = sah & (nomor > 0)
    return np.bincount(nomor[pakai], weights=nilai[pakai]), np.bincount(nomor[pakai])


def jalankan():
    data, versi_kontur = heksagon()
    meter = data.to_crs(UTM)
    for tahun in TAHUN:
        tugas = []
        for alamat, (kiri, bawah, kanan, atas) in petak_tahun(tahun):
            di_sini = meter.cx[kiri:kanan, bawah:atas]
            if len(di_sini):
                tugas.append((alamat, (kiri, bawah, kanan, atas), list(zip(di_sini.geometry, di_sini.index + 1))))
        jumlah, banyak = np.zeros(len(data) + 1), np.zeros(len(data) + 1)
        with ThreadPoolExecutor(6) as kolam:
            for hasil in kolam.map(keberadaan, tugas):
                if hasil:
                    jumlah[: len(hasil[0])] += hasil[0]
                    banyak[: len(hasil[1])] += hasil[1]
        periksa((banyak[1:] > 0).mean() > 0.98, f"{tahun}: hanya {(banyak[1:] > 0).mean():.0%} heksagon yang punya data")
        # Persen permukaan yang terbaca sebagai bangunan.
        data[f"b{tahun % 100}"] = np.round(100 * jumlah[1:] / np.maximum(banyak[1:], 1), 1)
        print(f"  {tahun}: rata-rata {data[f'b{tahun % 100}'].mean():.2f}%", flush=True)
    kolom = [f"b{t % 100}" for t in TAHUN]
    periksa(data[kolom].to_numpy().max() <= 100, "ada nilai di atas 100%")
    fitur = [
        {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [[[ringkas(x, 4), ringkas(y, 4)] for x, y in g.exterior.coords]]}, "properties": {k: (float(v) if k[0] == "b" else int(v)) for k, v in zip(["p", *kolom], nilai)}}
        for g, nilai in zip(data.geometry, data[["p", *kolom]].itertuples(index=False))
    ]
    terbitkan(
        "penduduk",
        {"heksagon.json": json_bytes({"type": "FeatureCollection", "features": fitur})},
        periode="Penduduk 2026, bangunan 2016 sampai 2023",
        lisensi="CC BY 4.0",
        atribusi="Kontur Population, Google Open Buildings 2.5D Temporal",
        keterbatasan="Perkiraan per wilayah sekitar 0,7 km persegi, bukan per rumah. Bangunan tahun 2016 dan 2017 kurang andal karena citranya lebih sedikit.",
        tambahan={"jumlah": len(data), "versiKontur": versi_kontur, "rataRata": {k: round(float(data[k].mean()), 2) for k in kolom}},
    )
