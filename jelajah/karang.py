"""Peta karang Tiga Gili dari Allen Coral Atlas.

Berkasnya diunduh manual oleh pemilik proyek, karena syarat situsnya melarang pengambilan otomatis.
Simpan isi unduhannya di jelajah/unduhan/karang/, lalu jalankan: python jelajah/siapkan.py karang
"""
import geopandas as gpd

from umum import UNDUHAN, UTM, periksa, petak, terbitkan

# Atlas menggabungkan karang dan alga, jadi namanya tidak boleh ditulis karang hidup.
KELAS = {"Coral/Algae": "Karang/alga", "Rock": "Batu", "Rubble": "Pecahan karang", "Sand": "Pasir", "Seagrass": "Lamun", "Microalgal Mats": "Lapisan mikroalga"}
KOTAK_GILI = (115.98, -8.42, 116.16, -8.30)


def jalankan():
    calon = [b for pola in ("*.gpkg", "*.geojson", "*.shp") for b in (UNDUHAN / "karang").rglob(pola) if "benthic" in str(b).lower()]
    periksa(calon, "belum ada unduhan Allen Coral Atlas di jelajah/unduhan/karang/")
    data = gpd.read_file(calon[0]).to_crs(4326)
    kolom = next((k for k in data.columns if k.lower() in ("class", "class_name")), None)
    periksa(kolom, f"kolom kelas tidak ditemukan, yang ada: {list(data.columns)}")
    asing = set(data[kolom]) - set(KELAS)
    periksa(not asing, f"kelas tidak dikenal: {asing}")
    data = data.cx[KOTAK_GILI[0] : KOTAK_GILI[2], KOTAK_GILI[1] : KOTAK_GILI[3]]
    periksa(len(data) > 0, "tidak ada bidang di sekitar Tiga Gili")
    data = gpd.GeoDataFrame({"kelas": data[kolom].map(KELAS)}, geometry=data.geometry.make_valid(), crs=4326)
    luas = data.to_crs(UTM).area.groupby(data["kelas"]).sum() / 1e4
    terbitkan(
        "karang",
        petak(data, "karang", (9, 14)),
        periode="Citra 2018 sampai 2020",
        lisensi="CC BY 4.0",
        atribusi="Allen Coral Atlas",
        keterbatasan="Karang dan alga tidak dibedakan. Bukan untuk navigasi.",
        tambahan={"zoom": [9, 14], "hektare": {k: round(float(v), 1) for k, v in luas.items()}},
        batas=KOTAK_GILI,
    )
