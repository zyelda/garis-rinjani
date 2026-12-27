# Sumber data

Diuji 27 Desember 2026, sekitar 03.20 sampai 04.20 WITA, dari laptop. Ulangi dengan `npm run uji:sumber`.
Kolom "Browser" menunjukkan apakah browser pengunjung boleh mengambil langsung (CORS).

| Sumber | Status | Browser | Batas | Lisensi dan atribusi |
|---|---|---|---|---|
| Medan Mapterhorn | LULUS, zoom maks 12 di Lombok | ya | belum ditemukan batas tertulis | © Mapterhorn, tautan ke mapterhorn.com/attribution |
| Citra EOX 2024 | LULUS, zoom 15 tersedia | ya | nonkomersial | CC BY-NC-SA 4.0, teks wajib di bawah |
| Jalan OpenFreeMap | LULUS, zoom maks 14 | ya | tanpa key, tanpa batas tertulis | OpenFreeMap © OpenMapTiles, data OpenStreetMap |
| BMKG gempa terbaru | LULUS | ya | 60 per menit per IP | wajib mencantumkan BMKG |
| BMKG gempa dirasakan | LULUS, 15 gempa | ya | sama | sama |
| BMKG peringatan dini | LULUS, detail CAP berisi poligon | ya | sama | sama |
| BMKG cuaca | LULUS, 18 langkah waktu | ya | sama | sama |
| Awan Himawari Band 13 | LULUS, umur citra terbaru 26 sampai 56 menit | ya | | NASA GIBS |
| Cahaya malam VIIRS | LULUS lewat NOAA-21, cadangan NOAA-20 | ya | | NASA GIBS |
| Open-Meteo ombak, angin, udara, debit | LULUS | ya | di bawah 10.000 per hari, nonkomersial | Open-Meteo, CC BY 4.0. Udara: Copernicus CAMS |
| Pesawat adsb.fi | GAGAL dari Worker (403), menjawab dari laptop | tidak | 1 per detik, nonkomersial | wajib menyebut dan menautkan adsb.fi |
| Pesawat adsb.lol | GAGAL dari Worker tanpa key (429), menjawab dari laptop | tidak | tanpa key 500 per hari per IP, key gratis 1.000 per hari | ODbL 1.0, sebut adsb.lol |
| Pesawat OpenSky | GAGAL dari Worker (tidak menjawab 8 detik), akun valid dari laptop | tidak | 4.000 kredit per hari dengan akun | sebut The OpenSky Network |
| RSS ANTARA kabar-ntb dan terkini | LULUS, masing-masing 20 berita | ya | | © ANTARA, tampilkan judul dan tautan saja |
| RSS ANTARA Lombok Barat, Tengah, Timur, Utara | GAGAL, semuanya 404 | | | |
| Batas dan nama wilayah | LULUS, 54 kecamatan dan 623 desa | berkas ikut di situs | | MIT, github.com/cahyadsn/wilayah_boundaries, sesuai Kepmendagri No 300.2.2-2430 Tahun 2025 |
| TomTom lalu lintas | LULUS, ubin Mataram dan Praya berisi | ya | cek dashboard | respons `no-store`, jadi ubin tidak boleh disimpan |
| NASA FIRMS | LULUS, 1,5 detik lewat Worker lokal | ya, tetapi key tidak boleh sampai ke browser | 5.000 transaksi per 10 menit | NASA FIRMS |
| MAGMA Indonesia | Tidak ada API resmi, diisi manual | | | tautan ke MAGMA Indonesia |

## Beda dari riset awal

- **Alamat BMKG yang dipakai** ada di `bersama/bmkg.ts` dan berada di `www.bmkg.go.id`. Alamat `api.bmkg.go.id/publik/prakiraan-cuaca` menjawab halaman HTML saat dicoba.
- **Cuaca BMKG:** kode desa harus persis. Kode 54 desa wakil sudah dicek satu per satu dan disimpan di `bersama/kecamatan.json`.
- **Jam langkah prakiraan tidak seragam:** 44 kecamatan memakai 05.00, 08.00, 11.00 WITA dan seterusnya, 10 kecamatan bergeser satu jam (04.00, 07.00, 10.00). Itu ada di respons asli BMKG. Karena itu ringkasan pulau ditulis "sekitar" jam yang dipilih.
- **Gempa BMKG:** `Jam` ditulis dalam WIB. `DateTime` memakai UTC dan lebih aman dipakai.
- **Peringatan BMKG:** `areaDesc` hanya menyebut "Nusa Tenggara Barat". Kecamatan yang kena dibaca dari uraian, lalu dilengkapi dengan titik kecamatan yang berada di dalam poligon. Kolom `severity` bukan tingkat waspada, siaga, awas, jadi ditulis apa adanya sebagai keparahan. Tautan untuk pengunjung memakai halaman BMKG, bukan berkas XML-nya.
- **Batas kecamatan:** berkas kecamatan di sumber sangat kasar (Batu Layar hanya 10 titik), jadi batasnya disusun dari gabungan desa oleh `scripts/buat-batas.mjs`. Enam desa di Lombok Tengah memakai bentuk milik desa lain, sehingga dimasukkan ke kecamatan tempat bentuk itu berada. Batas ini untuk tampilan, bukan acuan hukum.
- **ANTARA:** empat RSS kabupaten masih tercantum di halaman indeks, tetapi menjawab 404. Pengganti: `kabar-ntb.xml` ditambah kamus nama tempat. Worker tetap memeriksa RSS Lombok Barat tiap 15 menit untuk melihat apakah pulih.
- **ANTARA, robots.txt:** robots.txt di mataram.antaranews.com menjawab 404. Di www.antaranews.com, RSS boleh diambil umum, tetapi bot bernama ClaudeBot dilarang. Pengambilan dilakukan oleh aplikasi ini sendiri, bukan oleh ClaudeBot.
- **VIIRS_Black_Marble** di GIBS hanya berisi citra 2016. Yang dipakai adalah `VIIRS_NOAA21_GapFilled_BRDF_Corrected_DayNightBand_Radiance` (zoom maks 8, satu citra per malam), karena awan dan sinar bulannya sudah dibersihkan NASA. Layer `At_Sensor_Radiance` rusak oleh keduanya. Data SNPP berhenti pada 2 November 2026.
- **Malam yang bolong:** citra yang sudah dibersihkan pun kadang berlubang. Pada malam yang utuh, titik jalan utama yang gelap 0,3 sampai 2,9%. Pada 23 dan 24 Desember 9,2 dan 8,2%. Aplikasi melewati malam di atas 5% dan menulis tanggal malam yang dipakai. NOAA-20 lebih buruk, 7 sampai 25%.
- **Himawari:** ID layer `Himawari_AHI_Band13_Clean_Infrared`, zoom maks 6, tiap 10 menit, tanpa citra pukul 10.40 dan 22.40 WITA. Potongan WMS untuk Lombok 25 sampai 39 KB.
- **Himawari, citra kosong:** daftar waktu NASA bisa menyebut jam yang gambarnya belum terisi. Contoh: pukul 10.30 WITA sudah tercantum, tetapi gambarnya 236 byte dan bening seluruhnya, lalu terisi 20 sampai 45 menit kemudian. Gambar seperti itu ditolak, karena akan tampak seperti langit cerah.
- **Himawari, warna:** laut dan darat cerah bernilai abu 105 sampai 119, puncak Rinjani sampai 137. Abu berhenti di 197, lalu makin dingin menjadi sian, biru, hijau, kuning, merah, dan hitam. Awan rendah yang hangat bisa tidak tampak.
- **Open-Meteo ombak dan angin:** delapan titik diletakkan di laut, dan jawabannya dicek berasal dari sel laut. Jam ombak dan angin bisa mulai berbeda, jadi disejajarkan dulu.
- **Open-Meteo udara (CAMS):** satu angka per kotak 0,4 derajat, sekitar 45 km. Untuk Lombok batasnya bujur 116,2 dan 116,6 serta lintang -8,6, dicek dengan 70 titik. Karena itu tampil per wilayah, bukan per kecamatan. Stasiun PM2,5 BMKG di Lombok tidak ditemukan.
- **Kategori:** gelombang memakai batas BMKG (sedang 1,25 m, tinggi 2,5 m, sangat tinggi 4 m, ekstrem di atas 6 m). PM2,5 memakai rata-rata 24 jam dengan batas BMKG (15,5, 55,4, 150,4, 250,4). Kategori hanya ditulis kalau minimal 18 dari 24 jam terisi.
- **FIRMS:** `acq_time` tanpa nol di depan (609 berarti 06.09 UTC). Keyakinan VIIRS berupa huruf, MODIS berupa angka.
- **BMKG dari Cloudflare** kadang menjawab 429, tercatat di `/api/arsip`. Browser pengunjung tetap mengambil gempa dan peringatan langsung dari BMKG.
- **erinjani.id** kini mengarah ke situs penjual paket wisata, jadi tidak ditautkan.
- **EOX:** layer 2025 juga menjawab. Yang dipakai tetap 2024 sesuai rencana.
- **Kecepatan EOX:** servernya memakai HTTP/1.1, jadi browser hanya meminta 6 ubin sekaligus, dan tiap ubin butuh 0,6 sampai 1,5 detik dari Lombok. Ubin zoom 7 sampai 11 (55 berkas, 414 KB) disalin tanpa diubah ke `public/citra/2024` lewat `node scripts/siapkan-citra.mjs`. Zoom 12 ke atas tetap dari EOX.
- **Lisensi salinan EOX:** halaman lisensinya membolehkan citra 2018 sampai 2025 dipakai dan disertakan dalam karya nonkomersial di bawah CC BY-NC-SA 4.0, asal atribusinya tampak. Larangan menyebarkan ulang ada di lisensi komersialnya. Kalau situs ini kelak menjadi komersial, folder itu harus dihapus.
- **Pesawat dari Worker:** tiga sumber gagal pada tiga kali uji. adsb.fi menjawab 403 dengan halaman blokir Cloudflare. Untuk adsb.lol, dugaannya kuota per IP habis karena IP Worker dipakai bersama. Worker berhenti mencoba 15 menit setelah ditolak.
- **Cakupan pesawat di Lombok belum terbukti:** semua uji dilakukan dini hari dan hasilnya 0 pesawat.
- **Key TomTom** ikut terlihat di browser pengunjung. Batasi key ke domain situs di dashboard TomTom sebelum Fase 3.
- **Key FIRMS** tidak boleh sampai ke browser. Pengambilannya lewat Worker, key-nya di Cloudflare Secrets.

## Memperbarui status Rinjani

MAGMA tidak punya API, jadi `data/rinjani.json` diisi manual. Kalau tidak dicek lebih dari 7 hari, aplikasi menulis "Belum diperbarui, cek MAGMA Indonesia".

1. Buka https://magma.esdm.go.id/v1/gunung-api/tingkat-aktivitas dan cari Rinjani.
2. Buka `data/rinjani.json` di GitHub, lalu tekan ikon pensil.
3. Isi `level` dengan angka 1 sampai 4, dan `dicek` dengan tanggal hari ini (tahun-bulan-tanggal).
4. Kalau ada laporan baru, sesuaikan `laporan`, `radiusKm`, dan `anjuran`.
5. Tekan "Commit changes". Setelah itu situs perlu dikirim ulang dengan `npm run deploy`.

## Teks atribusi EOX yang wajib tampil

> EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)

Harus terbaca, dekat dengan peta, dan memuat tautannya.
