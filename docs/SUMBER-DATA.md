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
| Awan Himawari Band 13 | LULUS, umur 26 dan 43 menit pada dua kali uji | ya | | NASA GIBS |
| Cahaya malam VIIRS | LULUS lewat NOAA-20 dan NOAA-21 | ya | | NASA GIBS |
| Open-Meteo ombak, udara, debit | LULUS | ya | di bawah 10.000 per hari, nonkomersial | wajib mencantumkan Open-Meteo |
| Pesawat adsb.fi | GAGAL dari Worker (403), menjawab dari laptop | tidak | 1 per detik, nonkomersial | wajib menyebut dan menautkan adsb.fi |
| Pesawat adsb.lol | GAGAL dari Worker tanpa key (429), menjawab dari laptop | tidak | tanpa key 500 per hari per IP, key gratis 1.000 per hari | ODbL 1.0, sebut adsb.lol |
| Pesawat OpenSky | GAGAL dari Worker (tidak menjawab 8 detik), akun valid dari laptop | tidak | 4.000 kredit per hari dengan akun | sebut The OpenSky Network |
| RSS ANTARA kabar-ntb dan terkini | LULUS, masing-masing 20 berita | ya | | © ANTARA, tampilkan judul dan tautan saja |
| RSS ANTARA Lombok Barat, Tengah, Timur, Utara | GAGAL, semuanya 404 | | | |
| Batas dan nama wilayah | LULUS, 54 kecamatan dan 623 desa | berkas ikut di situs | | MIT, github.com/cahyadsn/wilayah_boundaries, sesuai Kepmendagri No 300.2.2-2430 Tahun 2025 |
| TomTom lalu lintas | LULUS, ubin Mataram dan Praya berisi | ya | cek dashboard | respons `no-store`, jadi ubin tidak boleh disimpan |
| NASA FIRMS | LULUS, kadang lambat | ya | 5.000 transaksi per 10 menit | NASA FIRMS |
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
- **VIIRS_Black_Marble** di GIBS hanya berisi citra 2016. Layer harian yang aktif: `VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance` dan `VIIRS_NOAA21_DayNightBand_At_Sensor_Radiance` (zoom maks 8). Data SNPP berhenti pada 2 November 2026.
- **Himawari:** ID layer `Himawari_AHI_Band13_Clean_Infrared`, zoom maks 6, tiap 10 menit.
- **EOX:** layer 2025 juga menjawab. Yang dipakai tetap 2024 sesuai rencana.
- **Pesawat dari Worker:** tiga sumber gagal pada tiga kali uji. adsb.fi menjawab 403 dengan halaman blokir Cloudflare. Untuk adsb.lol, dugaannya kuota per IP habis karena IP Worker dipakai bersama. Worker berhenti mencoba 15 menit setelah ditolak.
- **Cakupan pesawat di Lombok belum terbukti:** semua uji dilakukan dini hari dan hasilnya 0 pesawat.
- **Key TomTom** ikut terlihat di browser pengunjung. Batasi key ke domain situs di dashboard TomTom sebelum Fase 3.
- **Key FIRMS** tidak boleh sampai ke browser. Pengambilannya lewat GitHub Actions.

## Teks atribusi EOX yang wajib tampil

> EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)

Harus terbaca, dekat dengan peta, dan memuat tautannya.
