"""Citra Sentinel-2 empat wilayah untuk dibandingkan antar tahun."""
import io

import numpy as np
import rasterio
import requests
from PIL import Image
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds

from umum import KEPALA, VSICURL, periksa, terbitkan

CARI = "https://earth-search.aws.element84.com/v1/search"
SETENGAH_M = 7_600
SISI = 1_500
BERAT_MAKS = 500_000
AWAN_MAKS = 0.20
KELAS_AWAN = (3, 8, 9, 10)
WILAYAH = {
    "mataram": ("Mataram", 116.11, -8.585),
    "mandalika": ("Mandalika", 116.29, -8.865),
    "rinjani": ("Sembalun dan Rinjani", 116.48, -8.395),
    "gili": ("Tiga Gili", 116.075, -8.375),
}
# 2018 diambil dua kali, sebelum dan sesudah rangkaian gempa.
RENTANG = (("2018-05-01", "2018-07-28"), ("2018-08-20", "2018-11-15"), ("2020-04-15", "2020-11-15"), ("2022-04-15", "2022-11-15"), ("2024-04-15", "2024-11-15"), ("2026-04-15", "2026-11-15"))
KE_WEB = Transformer.from_crs(4326, 3857, always_xy=True)
KE_BUJUR = Transformer.from_crs(3857, 4326, always_xy=True)


def kotak_web(lon, lat):
    x, y = KE_WEB.transform(lon, lat)
    setengah = SETENGAH_M / np.cos(np.radians(lat))
    return x - setengah, y - setengah, x + setengah, y + setengah


def baca(alamat, kotak, sisi, pita, cara):
    with rasterio.open("/vsicurl/" + alamat) as d, WarpedVRT(d, crs="EPSG:3857", transform=from_bounds(*kotak, sisi, sisi), width=sisi, height=sisi, resampling=cara) as v:
        return v.read(pita)


def pilih(kotak, rentang):
    """Citra dengan awan paling sedikit di dalam wilayahnya sendiri, bukan di seluruh petak satelit."""
    kiri, bawah = KE_BUJUR.transform(*kotak[:2])
    kanan, atas = KE_BUJUR.transform(*kotak[2:])
    tanya = {
        "collections": ["sentinel-2-c1-l2a"],
        "bbox": [kiri, bawah, kanan, atas],
        "datetime": f"{rentang[0]}T00:00:00Z/{rentang[1]}T23:59:59Z",
        "query": {"eo:cloud_cover": {"lt": 60}},
        "limit": 100,
    }
    jawab = requests.post(CARI, json=tanya, headers=KEPALA, timeout=60)
    jawab.raise_for_status()
    calon = sorted(jawab.json()["features"], key=lambda f: f["properties"]["eo:cloud_cover"])
    terbaik = None
    for f in calon[:14]:
        kelas = baca(f["assets"]["scl"]["href"], kotak, 380, 1, Resampling.nearest)
        if (kelas == 0).mean() > 0.002:
            continue
        awan = float(np.isin(kelas, KELAS_AWAN).mean())
        if terbaik is None or awan < terbaik[0]:
            terbaik = (awan, f)
        if awan < 0.01:
            break
    return terbaik if terbaik and terbaik[0] < AWAN_MAKS else None


def ke_webp(gambar):
    # Kurva yang sama untuk semua tanggal, supaya perubahan warnanya berasal dari lahan dan bukan dari pengolahan.
    terang = (255 * np.clip(gambar.astype("float32") / 235, 0, 1) ** 0.8).astype("uint8")
    for mutu in (82, 74, 66, 58, 50):
        keluar = io.BytesIO()
        Image.fromarray(np.moveaxis(terang, 0, -1)).save(keluar, "WEBP", quality=mutu, method=6)
        if keluar.tell() <= BERAT_MAKS:
            return keluar.getvalue()
    raise ValueError("citra tidak bisa diperkecil sampai 500 KB")


def jalankan():
    berkas, daftar = {}, []
    with rasterio.Env(**VSICURL):
        for id, (nama, lon, lat) in WILAYAH.items():
            kotak = kotak_web(lon, lat)
            tanggal = []
            for rentang in RENTANG:
                hasil = pilih(kotak, rentang)
                if hasil is None:
                    print(f"  {nama} {rentang[0][:7]}: tidak ada citra yang cukup cerah", flush=True)
                    continue
                awan, f = hasil
                hari = f["properties"]["datetime"][:10]
                gambar = baca(f["assets"]["visual"]["href"], kotak, SISI, [1, 2, 3], Resampling.bilinear)
                periksa((gambar.sum(0) == 0).mean() < 0.01, f"{nama} {hari}: ada bagian yang kosong")
                berkas[f"{id}-{hari}.webp"] = ke_webp(gambar)
                tanggal.append({"tanggal": hari, "awan": round(awan, 3), "id": f["id"]})
                print(f"  {nama} {hari}: awan {awan:.1%}, {len(berkas[f'{id}-{hari}.webp']) / 1000:.0f} KB", flush=True)
            periksa(len(tanggal) >= 2, f"{nama} hanya punya {len(tanggal)} tanggal")
            kiri, bawah = KE_BUJUR.transform(*kotak[:2])
            kanan, atas = KE_BUJUR.transform(*kotak[2:])
            daftar.append({"id": id, "nama": nama, "kotak": [round(v, 6) for v in (kiri, bawah, kanan, atas)], "tanggal": tanggal})
    tahun = sorted({t["tanggal"][:4] for w in daftar for t in w["tanggal"]})
    terbitkan(
        "citra",
        berkas,
        periode=f"{tahun[0]} sampai {tahun[-1]}",
        lisensi="Copernicus Sentinel, bebas dipakai dengan atribusi",
        atribusi="Contains modified Copernicus Sentinel data " + ", ".join(tahun),
        keterbatasan="Satu titik gambar mewakili 10 meter. Warna juga dipengaruhi musim, kabut, dan letak matahari.",
        tambahan={"wilayah": daftar},
    )
