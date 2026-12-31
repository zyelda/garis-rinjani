# Rencana berikutnya

Disusun 31 Desember 2026, lalu ditulis kodenya pada hari yang sama atas izin pemilik proyek. Hasilnya ada di `FASE-5.md`, hasil uji sumber di `SUMBER-DATA.md`.

## Daftar induk

| No | Fitur | Tahap | Status |
|---|---|---|---|
| 1 | Pilihan tampilan peta: Satelit, Klasik, Lalu lintas | 1. Tampilan | jadi |
| 2 | Peta 3D dekat: citra TomTom dan bangunan OpenStreetMap | 1. Tampilan | jadi, kelancarannya belum diukur di HP |
| 3 | CCTV Mataram: titik kamera membuka portal Dishub | 1. Tampilan | jadi. Video di dalam situs menunggu izin Dishub |
| 4 | Laporan bencana warga (PetaBencana.id) | 2. Data langsung | jadi |
| 5 | Awan siang 1 km (Himawari) | 2. Data langsung | jadi |
| 6 | Stasiun luar angkasa dan satelit melintas | 2. Data langsung | jadi |
| 7 | Radio Lombok | 2. Data langsung | jadi |
| 8 | Fondasi Jelajah: repo data, manifest, kerangka cerita | 3. Jelajah 5.0 | jadi, di repo ini (`jelajah/` dan `public/jelajah/`) |
| 9 | Ingatan 2018: gempa 2018 dan sejarahnya | 4. Jelajah 5A | jadi |
| 10 | Kota yang Tumbuh: kepadatan penduduk | 4. Jelajah 5A | jadi |
| 11 | Hutan Rinjani: tutupan pohon hilang 2001 sampai 2025 | 4. Jelajah 5A | jadi |
| 12 | Laut Gili: suhu laut dan tekanan panas karang | 4. Jelajah 5A | jadi |
| 13 | Laut Gili: peta karang | 4. Jelajah 5A | kode ada, data menunggu unduhan manual pemilik proyek |
| 14 | Ingatan 2018: longsor | 5. Jelajah 5B | jadi |
| 15 | Hutan Rinjani: citra sebelum dan sesudah | 5. Jelajah 5B | jadi |
| 16 | Hujan satelit di mode Harian | 5. Jelajah 5B | jadi |
| 17 | Kota yang Tumbuh: pertumbuhan 2016 sampai 2023 | 6. Jelajah 5C | jadi |
| 18 | Bangunan 3D Mataram dengan tinggi perkiraan Google | 6. Jelajah 5C | jadi, kelancarannya belum diukur di HP |

Pemilik proyek meminta semuanya ditulis sekaligus, jadi laporannya satu untuk semua tahap. Commit dan deploy menunggu perintah tersendiri.

## Bagian A: tampilan peta, peta dekat, dan CCTV

Masuk daftar atas permintaan pemilik proyek, 31 Desember 2026.

1. Pilihan tampilan di Menu: Satelit, Klasik, dan Lalu lintas. Peta tetap hanya punya tiga ikon.
2. Citra dekat dari TomTom lewat Worker, dengan jatah sendiri. Kalau hampir habis, kembali ke citra EOX. Bangunan 3D dari OpenStreetMap, ditulis "tinggi perkiraan".
3. Uji kelancaran di HP pemilik proyek. Berhenti.
4. CCTV Dishub Kota Mataram: titik kamera membuka portal resminya. Video di dalam situs hanya setelah ada izin Dishub, satu per satu, dan tidak berputar sendiri.

Citra langsung sampai 5 meter tidak masuk daftar, karena tidak ada sumber gratisnya.

## Bagian B: data langsung

Dipilih pemilik proyek, 31 Desember 2026. Semuanya tanpa kunci API.

| No | Fitur | Tempatnya | Yang harus dijaga |
|---|---|---|---|
| 4 | Laporan warga dari PetaBencana.id | Bencana | sering kosong: "Belum ada laporan", bukan "Aman" |
| 5 | Awan siang hari, 1 km | lapisan Awan | hanya siang, malam tetap inframerah |
| 6 | Stasiun luar angkasa dan satelit yang melintas | Malam | orbit diunduh paling sering tiap 2 jam |
| 7 | Radio Lombok | Menu | tidak berputar sendiri, sebut stasiunnya |

Tidak dipilih, jangan diusulkan lagi tanpa diminta: pasang surut, gempa kecil, cuaca bandara, cuaca puncak, siklon, satwa, angin bergerak, jalur pendakian, langit malam, getaran bumi, gelombang azan, dan Bumi dari satelit.

## Fase 5: menu Jelajah

Masuk daftar induk nomor 8 sampai 18, dikerjakan setelah Bagian A dan B.

## 5.0 Fondasi

1. Repo `lombok-data`: pipeline satu perintah, manifest, pemeriksa. Data yang gagal diperiksa tidak menimpa versi lama.
2. Uji pengambilan sebagian berkas dan CORS di alamat asli, termasuk iPhone. Kalau rusak, unduh berkas utuh.
3. "Jelajah" di dalam Menu. Lapisan mode utama disembunyikan selama cerita terbuka, lalu dikembalikan.
4. Kerangka `Cerita`: batal unduh, `lepas()` aman dua kali, tautan yang bisa dibagikan.
5. Uji keadaan memuat, kosong, gagal, offline, dan buka tutup 10 kali. Berhenti.

## 5A Data siap

1. Gempa: pengantar satu kalimat, penggeser waktu, putar tidak otomatis. Kedalaman tepat 10 km diberi tanda tidak pasti.
2. Penduduk: kisi satu warna Segara.
3. Hutan: penggeser tahun dengan batas metode di 2011, hektare per tahun dan per kabupaten.
4. Suhu laut: `/api/laut`, "terlambat" setelah 5 hari.
5. Karang: menunggu unduhan manual.
6. Cocokkan lima titik acak per dataset, antislop, lalu berhenti.

## 5B Perlu pemeriksaan

1. Longsor: periksa proyeksi, dan minimal 95% objek harus berada di darat Lombok. Kalau gagal, berhenti dan laporkan.
2. Citra Sentinel-2 untuk Mataram, Mandalika, Sembalun-Rinjani, dan Gili: dua tanggal dengan garis geser. Awan paling banyak 20%, kalau tidak ada bulan itu dilewati.
3. Hujan satelit: kotak 10 km apa adanya. Bedakan "tidak ada hujan" dari "tidak ada data".

## 5C Terberat

1. Pertumbuhan kota per heksagon, 2016 sampai 2023. Data 2016 dan 2017 ditandai kurang andal.
2. Bangunan 3D khusus Mataram. Syaratnya median minimal 30 gambar per detik di HP pemilik proyek, baru boleh ke seluruh Lombok.

## Yang berbeda dari spesifikasi awal

- Suhu laut disimpan di Durable Object, bukan KV dan D1.
- GDAL menggantikan tippecanoe.
- Citra Sentinel-2 diambil dari AWS tanpa akun, bukan Copernicus Data Space.
- Penduduk tampil sebagai padat sampai jarang, tanpa jumlah jiwa.

## Yang disiapkan pemilik proyek

Unduhan peta benthic Allen Coral Atlas, izin Dishub Kota Mataram untuk video kamera, dan HP untuk uji. Repo `lombok-data` tidak jadi diperlukan, karena seluruh datanya hanya 14 MB dan disimpan di repo ini.
