"""Siapkan semua data Jelajah: python jelajah/siapkan.py [nama ...]

Langkah yang gagal tidak mengubah data lama, dan langkah lain tetap berjalan.
"""
import importlib
import sys
import time
import traceback

from umum import TidakLolos

LANGKAH = ("gempa", "hutan", "longsor", "citra", "bangunan", "penduduk")
# Hanya dijalankan kalau disebut, karena bahannya diunduh manual.
MANUAL = ("karang",)


def utama(diminta):
    asing = set(diminta) - set(LANGKAH + MANUAL)
    if asing:
        sys.exit(f"Tidak dikenal: {', '.join(sorted(asing))}. Pilihannya: {', '.join(LANGKAH + MANUAL)}")
    gagal = []
    for nama in diminta or LANGKAH:
        mulai = time.time()
        print(nama, flush=True)
        try:
            importlib.import_module(nama).jalankan()
        except TidakLolos as sebab:
            gagal.append(nama)
            print(f"  tidak lolos pemeriksaan, versi lama dibiarkan: {sebab}")
        except Exception:
            gagal.append(nama)
            traceback.print_exc()
        print(f"  {time.time() - mulai:.0f} detik", flush=True)
    if gagal:
        sys.exit(f"Gagal: {', '.join(gagal)}")


if __name__ == "__main__":
    utama(sys.argv[1:])
