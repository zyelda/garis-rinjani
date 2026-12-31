"""Tutupan pohon hilang 2001 sampai 2025 dari Hansen Global Forest Change."""
import geopandas as gpd
import numpy as np
import rasterio
from rasterio.features import rasterize, shapes
from rasterio.windows import from_bounds
from shapely.geometry import shape

from umum import KOTAK, VSICURL, kecamatan, periksa, petak, terbitkan

DASAR = "/vsicurl/https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/Hansen_GFC-2025-v1.13_{}_00N_110E.tif"
TAHUN_AKHIR = 2025
TUTUPAN_MIN = 30
JARI_BUMI = 6_371_007.181


def baca(nama):
    with rasterio.Env(**VSICURL), rasterio.open(DASAR.format(nama)) as d:
        jendela = from_bounds(*KOTAK, d.transform).round_offsets().round_lengths()
        return d.read(1, window=jendela), d.window_transform(jendela)


def jalankan():
    tahun, letak = baca("lossyear")
    pohon, _ = baca("treecover2000")
    sah, _ = baca("datamask")
    kec = kecamatan()
    lukis = lambda bentuk: rasterize(bentuk, out_shape=tahun.shape, transform=letak, fill=0, default_value=1).astype(bool)
    darat = lukis(kec.geometry)
    hilang = (pohon >= TUTUPAN_MIN) & (tahun > 0) & (sah == 1) & darat
    lintang = np.radians(letak.f + letak.e * (np.arange(tahun.shape[0]) + 0.5))
    luas = np.repeat(((JARI_BUMI * np.radians(-letak.e)) * (JARI_BUMI * np.cos(lintang) * np.radians(letak.a)) / 1e4)[:, None], tahun.shape[1], 1)
    kabupaten = {nama: lukis(isi.geometry) for nama, isi in kec.groupby(kolom_kabupaten(kec))}
    urut = range(1, TAHUN_AKHIR - 2000 + 1)
    per_tahun = [round(float(luas[hilang & (tahun == t)].sum()), 1) for t in urut]
    per_kabupaten = {nama: [round(float(luas[hilang & k & (tahun == t)].sum()), 1) for t in urut] for nama, k in kabupaten.items()}
    total = sum(per_tahun)
    periksa(int(tahun.max()) == TAHUN_AKHIR - 2000, f"tahun terakhir terbaca {2000 + int(tahun.max())}")
    periksa(5_000 < total < 40_000, f"total {total:.0f} hektare di luar dugaan")
    periksa(abs(sum(map(sum, per_kabupaten.values())) - total) < 0.02 * total, "jumlah per kabupaten tidak sama dengan totalnya")
    bentuk = [(shape(g), int(t)) for g, t in shapes(np.where(hilang, tahun, 0).astype("uint8"), mask=hilang, transform=letak)]
    data = gpd.GeoDataFrame({"y": [t for _, t in bentuk]}, geometry=[g for g, _ in bentuk], crs=4326)
    terbitkan(
        "hutan",
        petak(data, "hutan", (7, 12)),
        periode=f"2001 sampai {TAHUN_AKHIR}",
        lisensi="CC BY 4.0",
        atribusi="Source: Hansen/UMD/Google/USGS/NASA",
        keterbatasan="Penyebabnya tidak dicatat: bisa kebakaran, panen, longsor, atau pembukaan lahan. Data mulai 2011 diolah dengan cara yang lebih baru, jadi jangan dibandingkan langsung dengan tahun sebelumnya.",
        tambahan={"zoom": [7, 12], "hektare": per_tahun, "hektareKabupaten": per_kabupaten, "tutupan2000": round(float(luas[(pohon >= TUTUPAN_MIN) & darat].sum()))},
    )


def kolom_kabupaten(kec):
    """Kode kecamatan diawali kode kabupatennya, contohnya 52.71 untuk Kota Mataram."""
    nama = {"52.01": "Lombok Barat", "52.02": "Lombok Tengah", "52.03": "Lombok Timur", "52.08": "Lombok Utara", "52.71": "Kota Mataram"}
    return kec["kode"].str[:5].map(nama)
