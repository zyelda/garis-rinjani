# Sumber data

Diuji 27 Desember 2026, sekitar 03.20 sampai 04.20 WITA, dari laptop. Ulangi dengan `npm run uji:sumber`.
Kolom "Browser" menunjukkan apakah browser pengunjung boleh mengambil langsung (CORS).

| Sumber | Status | Browser | Batas | Lisensi dan atribusi |
|---|---|---|---|---|
| Medan Mapterhorn | LULUS, zoom maks 12 di Lombok | ya | belum ditemukan batas tertulis | © Mapterhorn, tautan ke mapterhorn.com/attribution |
| Citra EOX 2024 | LULUS, zoom 15 tersedia | ya | nonkomersial | CC BY-NC-SA 4.0, teks wajib di bawah |
| Jalan OpenFreeMap | LULUS, zoom maks 14 | ya | tanpa key. Unduhan luring paling banyak 3.000 ubin dan 50 MB, empat sekaligus, dimulai pengunjung | OpenFreeMap © OpenMapTiles, data OpenStreetMap |
| BMKG gempa terbaru | LULUS | ya | 60 per menit per IP | wajib mencantumkan BMKG |
| BMKG gempa dirasakan | LULUS, 15 gempa | ya | sama | sama |
| BMKG peringatan dini | LULUS, detail CAP berisi poligon | ya | sama | sama |
| BMKG cuaca | LULUS, 18 langkah waktu | ya | sama | sama |
| Awan Himawari Band 13 | LULUS, umur citra terbaru 26 sampai 56 menit | ya | | NASA GIBS |
| Cahaya malam VIIRS | LULUS lewat NOAA-21, cadangan NOAA-20 | ya | | NASA GIBS |
| Open-Meteo ombak, angin, udara, hujan, debit | LULUS | ya | di bawah 10.000 per hari, 5.000 per jam, 600 per menit, nonkomersial. Dipakai sekitar 850 per hari | Open-Meteo, CC BY 4.0. Udara: Copernicus CAMS. Debit: Copernicus GloFAS |
| Kemiringan lahan | LULUS, dihitung dari medan Mapterhorn | berkas ikut di situs | | © Mapterhorn, asal data Copernicus GLO-30 |
| Papan Bandara Lombok | LULUS dari Worker, kedatangan dan keberangkatan domestik dan internasional | tidak | 60 per menit, dipakai paling sering tiap 5 menit | sebut Bandara Internasional Lombok, tautkan papannya |
| Pesawat adsb.fi | GAGAL dari Worker (403), menjawab dari laptop. 0 pesawat di Lombok | tidak | 1 per detik, nonkomersial | wajib menyebut dan menautkan adsb.fi |
| Pesawat adsb.lol | LULUS dari Worker dengan key. 0 pesawat di Lombok | tidak | tanpa key 500 per hari per IP, key gratis 1.000 per hari | ODbL 1.0, sebut adsb.lol |
| Pesawat OpenSky | GAGAL dari Worker (tidak menjawab 8 detik), akun valid dari laptop | tidak | 4.000 kredit per hari dengan akun | sebut The OpenSky Network |
| RSS ANTARA kabar-ntb dan terkini | LULUS, masing-masing 20 berita | ya | | © ANTARA, tampilkan judul dan tautan saja |
| RSS ANTARA Lombok Barat, Tengah, Timur, Utara, dan kota Mataram | GAGAL, semuanya 404 | | | |
| RSS Suara NTB, Radar Lombok, Inside Lombok, NTB Satu, Talika News | LULUS | tidak | dibaca tiap 25 menit atau lebih | hak cipta tiap media, hanya judul dan tautan |
| Video YouTube | LULUS lewat pemutar resmi | ya | dimuat setelah dipilih | pemutar resmi YouTube |
| Batas dan nama wilayah | LULUS, 54 kecamatan dan 623 desa | berkas ikut di situs | | MIT, github.com/cahyadsn/wilayah_boundaries, sesuai Kepmendagri No 300.2.2-2430 Tahun 2025 |
| TomTom lalu lintas | LULUS, ubin Mataram, Praya, dan Selong berisi | lewat Worker, key tidak sampai ke browser | 200.000 ubin gratis per bulan, berhenti sendiri di 180.000 | © TomTom. Ubin disimpan di memori server paling lama sampai `Expires`, sekitar 60 detik |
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
- **BMKG dari Cloudflare** kadang menjawab 429, tercatat di `/api/arsip`. Pada 27 Desember penolakannya berlangsung dari 17.00 sampai setidaknya 17.45 WITA. Server mencoba lagi dua kali dengan jeda 3 menit. Kalau tetap ditolak, jam itu tidak terekam di arsip. Browser pengunjung tetap mengambil gempa dan peringatan langsung dari BMKG.
- **erinjani.id** kini mengarah ke situs penjual paket wisata, jadi tidak ditautkan.
- **EOX:** layer 2025 juga menjawab. Yang dipakai tetap 2024 sesuai rencana.
- **Kecepatan EOX:** servernya memakai HTTP/1.1, jadi browser hanya meminta 6 ubin sekaligus, dan tiap ubin butuh 0,6 sampai 1,5 detik dari Lombok. Ubin zoom 7 sampai 12 (147 berkas, 1,5 MB) disalin tanpa diubah ke `public/citra/2024` lewat `node scripts/siapkan-citra.mjs`. Zoom 13 ke atas tetap dari EOX.
- **Lisensi salinan EOX:** halaman lisensinya membolehkan citra 2018 sampai 2025 dipakai dan disertakan dalam karya nonkomersial di bawah CC BY-NC-SA 4.0, asal atribusinya tampak. Larangan menyebarkan ulang ada di lisensi komersialnya. Kalau situs ini kelak menjadi komersial, folder itu harus dihapus.
- **Pesawat dari Worker:** tanpa key ketiganya gagal. adsb.fi menjawab 403 dengan halaman blokir Cloudflare, adsb.lol 429, dan OpenSky tidak menjawab. Setelah key gratis adsb.lol dipasang, adsb.lol menjawab dari Worker.
- **Tidak ada penerima ADS-B di Lombok.** Pada siang hari 27 Desember 2026, adsb.fi dan adsb.lol berisi 0 pesawat dalam 250 mil laut, dan OpenSky 0 di atas Lombok. Panggilan yang sama untuk Jakarta dan Singapura berisi 13 sampai 37 pesawat. Peta cakupan FlyItalyADSB juga menunjukkan 0 penerima dalam 200 km. Penggantinya papan resmi Bandara Lombok. Lapisan posisi tetap dipasang dan akan terisi sendiri kalau kelak ada penerima.
- **Papan bandara:** `lombok-airport.co.id/data-airline/{arr|dep}/{domestic|international}`, jamnya WITA, berisi satu jam ke belakang sampai akhir hari. robots.txt membolehkan. Jadwal tidak dipakai untuk menebak letak pesawat di peta.
- **TomTom:** ubin vektor `flow/relative`, lapisan `Traffic flow`. `traffic_level` adalah kecepatan sekarang dibagi kecepatan saat lengang. Batas ramai 0,8, padat 0,55, dan macet 0,35 ditentukan sendiri. `road_closure` menandai jalan ditutup.
- **Key TomTom** disimpan di Cloudflare Secrets dan hanya dipakai Worker, jadi tidak perlu dibatasi ke domain. Ubin di luar Lombok ditolak supaya jatahnya tidak terpakai.
- **TomTom, syarat simpan:** halaman syaratnya tidak terbaca penuh saat diperiksa. Karena itu ubin hanya disimpan di memori sampai batas `Expires` dari TomTom, tidak masuk arsip, dan tidak disimpan mode luring.
- **RSS lain yang dicoba dan tidak dipakai:** Lombok Post 404, Tribun Lombok 403, situs Pemprov NTB dan Lombok Tengah 404, Lombok Barat menjawab HTML, detikBali hampir semuanya tentang Bali.
- **Syarat pakai berita:** ANTARA melarang penyalinan tanpa izin. Larangan memakai RSS tidak ditemukan di situs Suara NTB dan Inside Lombok, dan media lain tidak punya halaman syarat. Untuk semuanya, yang tampil hanya judul, media, waktu, dan tautan. Gambar tidak dipakai.
- **RSS video YouTube** dilarang robots.txt YouTube (`/feeds/videos.xml`), jadi tidak diambil. Yang dipakai pemutar resmi untuk daftar unggahan tiap kanal. Kanal Lombok Post, ANTARA NTB, NTB Satu, dan Inside Lombok sudah dicoba dan berputar. Video terbaru Radar Lombok dibatasi umur, jadi hanya bisa dibuka di YouTube. Kanal TVRI NTB tidak ditemukan.
- **Lokasi berita** dicocokkan dengan kamus nama tempat di `bersama/tempat.ts`. Nama ganda seperti Kuta butuh kata pendukung, misalnya Mandalika atau Pujut. Berita tentang korban anak atau kekerasan seksual tidak diberi lokasi sama sekali.
- **Key FIRMS** tidak boleh sampai ke browser. Pengambilannya lewat Worker, key-nya di Cloudflare Secrets.
- **Hujan untuk genangan:** prakiraan BMKG tidak memuat jumlah hujan dalam milimeter. Karena itu jumlahnya dari Open-Meteo (`hourly=precipitation`), dan prakiraan cuaca di kartu tetap dari BMKG.
- **Kategori hujan BMKG:** buletin hujan BMKG menyebut 50 sampai 100 mm per hari "lebat" dan di atas 100 mm "sangat lebat" ([Januari 2020](https://iklim.bmkg.go.id/publikasi-klimat/ftp/buletin/2020/BULETIN_HUJAN_BULANAN_BMKG_Edisi_JANUARI_2020.pdf), [Juli 2021](https://iklim.bmkg.go.id/publikasi-klimat/ftp/buletin/2021/BULETIN_HUJAN_BULANAN_BMKG_Edisi_JULI_2021.pdf)). Isi keduanya dibaca dari kutipan hasil pencarian, belum dari berkasnya. Batas 20 mm ditentukan sendiri.
- **Debit sungai:** `flood-api.open-meteo.com/v1/flood`, model GloFAS v4, satu angka per hari, kotak sekitar 5 km. Dokumentasinya mengingatkan bahwa sungai terdekat bisa salah pilih pada ketelitian itu. Tiap kecamatan memakai kotak dengan debit terbesar di dekatnya, dan yang dibandingkan adalah kebiasaan kotak itu sendiri pada 2023 sampai 2025.
- **Lahan landai:** `scripts/siapkan-genangan.mjs` menghitung kemiringan dari medan Mapterhorn. Yang disebut landai paling banyak 1,5 derajat dan di bawah 1.500 m.
- **Cara menghitung potensi genangan** (`bersama/genangan.ts`): satu angka untuk tiap batas hujan 24 jam yang terlewati (20, 50, 100 mm), ditambah satu untuk debit di atas biasanya dan satu lagi kalau jauh di atasnya. Satu angka berarti kecil, dua atau tiga sedang, empat atau lebih besar. Kecamatan yang lahan landainya di bawah 5% selalu nol. Aturan ini buatan sendiri dan belum dicocokkan dengan kejadian banjir nyata. Kalau hujan 24 jamnya di bawah 20 mm, angka debitnya dikurangi satu, karena pada musim hujan debit sering di atas biasanya.
- **Himawari 30 hari ke belakang:** daftar waktu NASA tersedia untuk rentang itu, tiap 10 menit. Awan hari lampau diminta langsung dari NASA, bukan dari arsip sendiri.
- **Simpanan peta luring:** 483 berkas, 13,5 MB, diukur 27 Desember 2026. Bagian terbesarnya medan 3D. [Syarat OpenFreeMap](https://openfreemap.org/tos/) membolehkan unduhan luring oleh pengunjung dengan batas di tabel atas. Mapterhorn tidak menulis batas. Ubin TomTom tidak pernah disimpan.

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
