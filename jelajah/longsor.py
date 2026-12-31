"""Longsor yang dipetakan Ferrario setelah gempa Agustus 2018."""
import geopandas as gpd
import pandas as pd

from umum import UNDUHAN, UTM, ambil, daratan, periksa, petak, terbitkan

BUTIR = "https://www.sciencebase.gov/catalog/item/5ef2514782ced62aaae3bcab?format=json"
BERKAS = ("Ferrario_2019a", "Ferrario_2019b")


def jalankan():
    folder = UNDUHAN / "longsor"
    if not (folder / "Ferrario_2019b.shp").exists():
        folder.mkdir(parents=True, exist_ok=True)
        for bagian in ambil(BUTIR).json()["facets"]:
            for f in bagian["files"]:
                (folder / f["name"]).write_bytes(ambil(f["url"]).content)
    daftar = [gpd.read_file(folder / f"{n}.shp") for n in BERKAS]
    for d in daftar:
        periksa(d.crs is not None and d.crs.to_epsg() == 4326, f"proyeksinya {d.crs}")
    data = gpd.GeoDataFrame(pd.concat(daftar, ignore_index=True)[["geometry"]], crs=4326)
    data["geometry"] = data.geometry.make_valid()
    data = data[~data.is_empty]
    # Titik wakil dipakai supaya longsor yang menyentuh garis pantai tetap terhitung di darat.
    di_darat = data.representative_point().within(daratan())
    periksa(di_darat.mean() >= 0.95, f"hanya {di_darat.mean():.1%} longsor berada di darat Lombok")
    data = data[di_darat]
    # Digabung dulu, supaya longsor yang ada di dua pemetaan hanya dihitung sekali.
    luas = float(data.to_crs(UTM).geometry.union_all().area / 1e4)
    terbitkan(
        "longsor",
        petak(data, "longsor", (8, 13)),
        periode="Agustus 2018",
        lisensi="CC0",
        atribusi="Ferrario (2018), lewat USGS ScienceBase, doi.org/10.5066/P13ZYHUZ",
        keterbatasan="Dipetakan dari citra setelah gempa Agustus 2018, bukan keadaan sekarang. Dua hasil pemetaan digabung dan sebagian bisa bertumpuk.",
        tambahan={"zoom": [8, 13], "jumlah": [int(len(d)) for d in daftar], "diDarat": round(float(di_darat.mean()), 4), "hektare": round(luas)},
    )
