"""Alat bersama untuk semua data Jelajah: unduhan, manifest, dan petak vektor."""
import datetime
import gzip
import hashlib
import json
import os
import pathlib
import shutil
import tempfile
import time

import geopandas as gpd
import requests

AKAR = pathlib.Path(__file__).resolve().parent.parent
KELUARAN = AKAR / "public" / "jelajah"
UNDUHAN = AKAR / "jelajah" / "unduhan"
MANIFEST = KELUARAN / "manifest.json"
KOTAK = (115.78, -8.98, 116.78, -8.15)
UTM = 32750
KEPALA = {"User-Agent": "peta-nonkomersial/0.1"}
VSICURL = {"GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR", "GDAL_HTTP_MAX_RETRY": "4", "GDAL_HTTP_RETRY_DELAY": "2", "GDAL_HTTP_USERAGENT": KEPALA["User-Agent"]}


class TidakLolos(Exception):
    """Data tidak lolos pemeriksaan, jadi versi lama dibiarkan."""


def periksa(benar, pesan):
    if not benar:
        raise TidakLolos(pesan)


def ambil(url, **isi):
    for ke in range(4):
        try:
            r = requests.get(url, headers=KEPALA, timeout=90, **isi)
            r.raise_for_status()
            return r
        except requests.RequestException:
            if ke == 3:
                raise
            time.sleep(3 * (ke + 1))


def unduh(url, nama):
    """Simpan ke folder unduhan, yang tidak ikut masuk git. Berkas yang sudah utuh tidak diunduh lagi."""
    tujuan = UNDUHAN / nama
    if not tujuan.exists():
        UNDUHAN.mkdir(parents=True, exist_ok=True)
        sementara = tujuan.with_suffix(tujuan.suffix + ".sebagian")
        with requests.get(url, headers=KEPALA, timeout=90, stream=True) as r, open(sementara, "wb") as f:
            r.raise_for_status()
            shutil.copyfileobj(r.raw, f, 1 << 20)
        sementara.replace(tujuan)
    return tujuan


def kecamatan():
    return gpd.read_file(AKAR / "public" / "data" / "kecamatan.json").set_crs(4326, allow_override=True)


def daratan(longgar_m=0):
    darat = kecamatan().to_crs(UTM).geometry.union_all().buffer(longgar_m)
    return gpd.GeoSeries([darat], crs=UTM).to_crs(4326).iloc[0]


def ringkas(angka, desimal=5):
    return round(float(angka), desimal)


def _manifest():
    return json.loads(MANIFEST.read_text("utf8")) if MANIFEST.exists() else {"dataset": {}}


def terbitkan(id, isi, *, periode, lisensi, atribusi, keterbatasan, tambahan=None, batas=KOTAK):
    """Tulis berkas bernama versi, lalu ganti catatan di manifest dan hapus versi sebelumnya.

    `isi` adalah {nama: bytes}. Nama versinya diambil dari isinya, jadi data yang sama tidak ditulis ulang.
    """
    berkas = dict(isi)
    sidik = hashlib.sha256()
    for n in sorted(berkas):
        sidik.update(n.encode() + berkas[n])
    versi = sidik.hexdigest()[:8]
    folder = KELUARAN / id / versi
    if not folder.exists():
        sementara = pathlib.Path(tempfile.mkdtemp(prefix=f".{id}-", dir=_siapkan(KELUARAN)))
        for n, b in berkas.items():
            (sementara / n).parent.mkdir(parents=True, exist_ok=True)
            (sementara / n).write_bytes(b)
        folder.parent.mkdir(parents=True, exist_ok=True)
        os.replace(sementara, folder)
    m = _manifest()
    lama = m["dataset"].get(id, {}).get("versi")
    m["dataset"][id] = {
        "id": id,
        "versi": versi,
        "periodeData": periode,
        "diolahPada": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "bounds": list(batas),
        "berkas": f"{id}/{versi}/",
        "ukuranByte": sum(map(len, berkas.values())),
        "sha256": sidik.hexdigest(),
        "lisensi": lisensi,
        "atribusi": atribusi,
        "keterbatasan": keterbatasan,
        # Daftar petak yang ada, supaya situs tidak meminta petak kosong di laut.
        **({"petak": sorted(n.removesuffix(".bin") for n in berkas if n.endswith(".bin"))} if any(n.endswith(".bin") for n in berkas) else {}),
        **(tambahan or {}),
    }
    tulisan = MANIFEST.with_suffix(".baru")
    tulisan.write_text(json.dumps(m, ensure_ascii=False, indent=1, sort_keys=True), "utf8")
    tulisan.replace(MANIFEST)
    if lama and lama != versi:
        shutil.rmtree(KELUARAN / id / lama, ignore_errors=True)
    print(f"  {id} {versi}: {len(berkas)} berkas, {sum(map(len, berkas.values())) / 1e6:.2f} MB")


def _siapkan(folder):
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def json_bytes(isi):
    return json.dumps(isi, ensure_ascii=False, separators=(",", ":")).encode()


def petak(data, lapisan, zoom, sederhana=None):
    """Ubah GeoDataFrame menjadi petak vektor terkompresi. Satu berkas per petak, supaya tidak bergantung pada unduhan sebagian."""
    with tempfile.TemporaryDirectory() as sementara:
        folder = os.path.join(sementara, "petak")
        pilihan = {"FORMAT": "DIRECTORY", "MINZOOM": zoom[0], "MAXZOOM": zoom[1], "COMPRESS": "YES", "MAX_SIZE": 400_000, "MAX_FEATURES": 200_000}
        if sederhana:
            pilihan["SIMPLIFICATION"] = sederhana
        data.to_crs(3857).to_file(folder, driver="MVT", layer=lapisan, engine="pyogrio", dataset_options=pilihan)
        hasil = {}
        for jalan in pathlib.Path(folder).rglob("*.pbf"):
            z, x, y = jalan.relative_to(folder).with_suffix("").parts
            mentah = jalan.read_bytes()
            hasil[f"{z}/{x}/{y}.bin"] = mentah if mentah[:2] == b"\x1f\x8b" else gzip.compress(mentah, 9, mtime=0)
    periksa(hasil, f"tidak ada petak {lapisan}")
    terbesar = max(map(len, hasil.values()))
    periksa(terbesar < 500_000, f"petak {lapisan} terbesar {terbesar} byte")
    return hasil
