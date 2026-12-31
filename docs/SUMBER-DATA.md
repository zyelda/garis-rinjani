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

## Uji sumber Fase 5

Diuji 31 Desember 2026 dari laptop, sebelum ada kode Fase 5. Belum diuji dari Worker atau GitHub Actions.

| Sumber | Status | Isi yang terbaca | Lisensi dan atribusi |
|---|---|---|---|
| USGS, rangkaian 2018 | LULUS, 1,7 detik | 175 gempa, M 4,0 sampai 6,9 | tanpa key, sebut USGS |
| USGS, sejarah M 5 ke atas | LULUS, 2,0 detik | 70 gempa, yang tertua 1930 | sama |
| Kontur Population Indonesia | LULUS, 66 MB, versi 1 Desember 2026 | 5.806 heksagon H3 resolusi 8 di Lombok | CC BY |
| Hansen GFC v1.13 | LULUS, jendela Lombok 11 sampai 22 detik per layer | 163.414 piksel hilang, 12.485 hektare, 2001 sampai 2025 | CC BY 4.0, teks wajib: "Source: Hansen/UMD/Google/USGS/NASA" |
| NOAA Coral Reef Watch, `dhw_5km` | LULUS, empat variabel sekali minta 2,1 detik | 846 kotak laut, data 28 Desember 2026 | bebas dipakai, sebut NOAA Coral Reef Watch |
| Allen Coral Atlas | BELUM, menunggu unduhan manual | | CC BY 4.0 menurut katalog Google Earth Engine |
| GitHub Pages untuk PMTiles | LULUS di Chromium, dengan berkas contoh milik proyek PMTiles | jawaban 206, CORS terbuka, cache 10 menit | |

- **USGS, kedalaman:** 121 dari 175 gempa 2018 tertulis tepat 10 km. Itu angka bawaan saat kedalamannya tidak bisa dihitung, bukan hasil ukur.
- **Kontur lebih rendah dari data resmi:** jumlahnya 3,02 juta untuk Lombok, sedangkan tabel penduduk 2020 per kabupaten di HDX (`cod-ps-idn`) 3,66 juta. Jumlah nasionalnya wajar, 284 juta. Jadi pakai untuk pola padat dan jarang, bukan jumlah jiwa.
- **NOAA:** `upwell.pfeg.noaa.gov` mengalihkan ke `pae-paha.pacioos.hawaii.edu`. Kedua urutan lintang diterima, dan kurung siku harus ditulis `%5B` dan `%5D`.
- **NOAA, tingkat peringatan:** `CRW_BAA_7D_MAX` berhenti di 4, padahal ada kotak dengan tekanan panas di atas 12. Tingkat 3 sampai 5 yang baru tidak ada di dataset ini.
- **NOAA, riwayat:** 30 hari untuk satu kotak butuh 20 detik, dan 365 hari tidak dijawab dalam 55 detik. Penggantinya `coralreefwatch.noaa.gov/product/vs/data/west_nusa_tenggara.txt`: harian sejak 1985, 1,3 MB, tetapi satu angka untuk seluruh NTB, termasuk Sumbawa. Data sebelum 2002 memakai OSTIA yang syaratnya lebih ketat, jadi jangan dipakai.
- **Hansen, beda metode:** data 2011 ke atas sudah diolah ulang, data sebelumnya belum. Situsnya meminta keduanya dibandingkan dengan hati-hati.
- **GitHub Pages dan gzip:** kalau peminta mengirim `Accept-Encoding: gzip`, potongan yang dikirim adalah potongan berkas terkompresi, jadi isinya tidak cocok. Chromium tidak terkena. Safari belum diuji.
- **Longsor 2018:** ada dua inventaris (`Ferrario_2019a` dan `Ferrario_2019b`) dan batas wilayah pemetaannya, semuanya EPSG:4326. ScienceBase mengumumkan akan ditutup Juni 2027.

## Uji ide tambahan: CCTV, peta dekat, dan pilihan tampilan

Diuji 31 Desember 2026 dari laptop, tanpa mengubah kode proyek.

| Sumber | Status | Isi yang terbaca | Batas dan lisensi |
|---|---|---|---|
| CCTV Dishub Kota Mataram, `cctv.mataramkota.go.id` | LULUS, 4 kamera berputar dari halaman lain di Chromium | 22 dari 28 alamat video menjawab, enam menjawab 404 (portalnya menulis 28 dari 30 menyala, 18 simpang). Video HLS di `relay-cctv.mataramkota.go.id`, CORS terbuka | tertulis "CCTV Publik", tetapi syarat menyematkan di situs lain tidak ditemukan. Minta izin Dishub |
| TomTom citra satelit | LULUS sampai zoom 19 di Mataram, Gili, dan Sembalun | rumah dan pohon terlihat, tanggal pemotretan tidak disebut | 200.000 ubin raster gratis per bulan, tanpa kartu |
| Bangunan OpenStreetMap lewat OpenFreeMap | LULUS, tampil 3D | 11.343 bangunan di satu ubin zoom 14 pusat Mataram | hampir semua bertinggi bawaan 5 m, jadi tingginya bukan hasil ukur |
| Gaya klasik OpenFreeMap | LULUS | jalan, gang, nama tempat | sama dengan sumber jalan sekarang |
| Sentinel-2 L2A di AWS (Earth Search) | LULUS tanpa akun, 10 m | terbaru 27 Desember 2026, tertutup awan. Yang cukup cerah di Mataram 17 Desember | Copernicus Sentinel |
| HLS 30 m di NASA GIBS | daftar waktunya terisi sampai 28 Desember 2026, gambarnya belum dilihat | | NASA GIBS |

- **Citra 5 m yang langsung tidak ada yang gratis.** Program NICFI (4,77 m, bulanan) berakhir Januari 2025. Yang gratis paling rapat 10 m, tiap beberapa hari, dan sering tertutup awan: di petak satelit Lombok bagian barat 30 dari 91 citra 2026 berawan di bawah 20%, dan tidak satu pun dari Januari sampai Maret.
- **DEMNAS** (medan sekitar 8 m) perlu akun Ina-Geoportal. Lisensinya belum dipastikan.
- **CCTV di luar Mataram** yang resmi dibuka untuk umum tidak ditemukan. Kamera Lombok Utara hanya untuk pusat kendali.
- **Status "Lancar" dan "LIVE"** di portal CCTV jangan dipakai. Asal "Lancar" tidak jelas, dan kamera yang mati pun ditulis "LIVE". Status kamera harus dicek dari videonya.
- **CCTV, pemakaian data:** sekitar 0,5 Mbps per kamera, kecuali Simpang Kamboja 4,4 Mbps. Potongan video terbaru berumur di bawah 5 detik. Pemutarnya (`hls.js` versi ringan) 120 KB gzip.
- **Kamera pantai:** siaran YouTube Gerupuk yang masih dicantumkan situs webcam sudah mati.

## Uji sepuluh usulan data langsung

Diuji 31 Desember 2026 sekitar pukul 03.00 WITA di Chromium dari alamat situs lain, tanpa kunci API. Semuanya bisa diambil langsung oleh browser. Belum diuji di Safari.

| Usulan | Sumber | Isi yang terbaca | Batas dan lisensi |
|---|---|---|---|
| Pasang surut | IOC Sea Level Monitoring, stasiun `lemba`, sensor `rad` | tiap menit, umur 7 menit, naik turun 0,84 m dalam 26 jam | nonkomersial, sebut VLIZ dan IOC. Pemakai layanannya diminta mendaftar |
| Gempa kecil | BMKG InaTEWS, `live30event.xml` | 200 gempa se-Indonesia, terbaru berumur 25 menit, termasuk M 2,8 dekat Lombok | sebut BMKG. Jamnya UTC |
| Cuaca bandara | laporan METAR WADL lewat Iowa Environmental Mesonet | pukul 02.00 WITA: 26 derajat, jarak pandang 7 km | sebut sumbernya |
| Laporan warga | PetaBencana.id | satu laporan di NTB dalam 7 hari: pohon tumbang di Praya | CC BY-NC 4.0 |
| Puncak Rinjani | Open-Meteo, ketinggian 3.726 m | 4,1 derajat, hembusan 18 km/jam | CC BY 4.0, model |
| Siklon tropis | GDACS | 15 siklon, tidak ada yang aktif di empat data teratas | jawaban 12 detik, jadi lebih baik lewat Worker |
| Awan siang | NASA GIBS, `Himawari_AHI_Band3_Red_Visible_1km` | gambar terisi untuk pukul 09.00 dan 12.00 WITA | NASA GIBS |
| Satelit melintas | CelesTrak dan pustaka `satellite.js` (MIT) | lintasan ISS 48 jam ke depan terhitung | jangan mengunduh lebih sering dari 2 jam |
| Satwa | iNaturalist | 95 temuan berfoto dalam 7 hari | lisensi foto berbeda-beda, kebanyakan CC BY-NC |
| Radio | alamat dari Radio Browser | Insania FM, Mandalika Radio Lombok, dan Mataram Radio City berputar | siaran langsung dari server stasiunnya |

- **Pasang surut, arah angka:** angka sensor yang membesar berarti air naik. Dicocokkan dengan model Open-Meteo, waktu pasang dan surutnya sejalan.
- **Dicoba dan tidak dipakai:** radar BMKG dan API maritim BMKG (menolak permintaan otomatis), RainViewer (Lombok di luar cakupan radarnya), sensor udara warga sensor.community (tidak ada di Lombok), seismogram GEOFON (403), klorofil dan SO2 satelit (kosong atau tertutup awan), banjir satelit VIIRS (sebagian besar bidangnya abu-abu).

## Uji enam pengganti usulan

Diuji 31 Desember 2026 sekitar pukul 03.30 WITA, tanpa kunci API. Belum diuji di HP dan Safari.

| Usulan | Sumber | Hasil | Batas dan lisensi |
|---|---|---|---|
| Angin bergerak | Open-Meteo, kisi 42 titik dalam satu permintaan | 700 garis bergerak di atas MapLibre, 2,2 milidetik per gambar di laptop | CC BY 4.0, model |
| Jalur pendakian | OpenStreetMap lewat Overpass, disimpan sebagai berkas sendiri | Sembalun, Senaru, Torean, Timbanuh, dan puncak tergambar di medan 3D. Posisi baru diuji dengan lokasi tiruan | ODbL. OSM menulis "Timbaluh" |
| Langit malam | `astronomy-engine` 2.1.19 (MIT, 47 KB gzip) dan data bintang d3-celestial (BSD) | 2.599 bintang, 89 rasi, dan Saturnus tergambar untuk 31 Desember 20.30 WITA | bintang 34 KB dan rasi 7 KB gzip. Bima Sakti 173 KB dan di purwarupa bentuknya masih salah di dekat cakrawala, jadi perlu digambar ulang |
| Getaran bumi | GEOFON, gambar stasiun `GE.PLAI` | gambar tampil dari situs lain, umur 3 menit, diperbarui tiap 10 menit | CC BY 4.0, DOI 10.14470/TR560404. Tanpa CORS: hanya bisa ditampilkan sebagai gambar |
| Gelombang azan | `adhan` 4.4.6 (MIT, 5 KB gzip) | 305 hari-kabupaten dicocokkan: jadwal Kemenag selalu 1 sampai 3 menit lebih lambat. Magrib melintasi Lombok dalam 248 detik | tambahkan selisih itu. Pembanding: equran.id |
| Bumi dari satelit | CIRA SLIDER, Himawari GeoColor | gambar tampil dari situs lain, umur 36 menit, tiap 10 menit | kredit CSU/CIRA dan JMA/JAXA. Syarat memasangnya di situs lain tidak ditemukan. Tanpa CORS |

- **Kapal langsung gugur.** Open Waters AIS memberi 28 kapal di sekitar Lombok tanpa kunci, tetapi semuanya berasal dari AISHub. Sumber itu dicabut 1 Januari 2027, begitu juga aisstream.io.
- **Kamera gunung MAGMA:** Rinjani tidak ada di daftarnya. Kamera taman nasional memakai akun masuk bersama, jadi tidak dipakai.
- **Internet NTB dari IODA:** datanya ada, tetapi hak ciptanya tertutup.
- **EMSC:** sambungan langsungnya terbuka dan mengirim gempa Kreta dalam 48 detik. Belum masuk daftar.
- **Koreksi seismogram:** yang 403 pada uji sebelumnya adalah alamat lain. Gambar `waveform/qplot/PLAI.active.png` bisa dibuka.

## Uji sumber Fase 5B dan 5C

Diuji 31 Desember 2026, sebelum diolah.

- **Hujan satelit IMERG di NASA GIBS:** terbuka, CORS `*`. Waktu terbarunya 30 Desember 21.30 WITA, telat sekitar 6 jam.
- **Garis bangunan Google Open Buildings v3:** Lombok ada di `2dd_buildings.csv.gz`, 1,86 GB. Baca bertahap, jangan disimpan di git.
- **Tinggi dan pertumbuhan, Open Buildings 2.5D Temporal:** daftar berkasnya terbuka tanpa akun, dimulai dari 2016.

## Sumber yang dipakai kode Fase 5

Diperiksa 31 Desember 2026 lewat Worker lokal dan Chromium. Belum diuji dari Worker yang online, dan belum diuji di Safari.

### Langsung

| Sumber | Jalannya | Seberapa sering | Kalau gagal |
|---|---|---|---|
| CelesTrak | Worker | tiap 6 jam, jeda coba lagi 125 menit | browser mengambil langsung ke CelesTrak |
| NOAA Coral Reef Watch | Worker | tiap 6 jam | data terakhir tetap tampil, ditulis terlambat kalau hari pengamatannya lebih dari lima hari lalu |
| TomTom citra | Worker | saat peta didekatkan. Paling banyak 90.000 ubin sebulan dan 6.000 sehari, dan bersama lalu lintas berhenti di 180.000 | citra EOX tetap tampil, sebabnya ditulis |
| PetaBencana.id | browser | saat lapisan atau lembarnya dibuka | pesan gagal, dicoba lagi otomatis |
| Himawari Band 3 dan IMERG | browser, NASA GIBS | mengikuti jam peta | awan kembali ke inframerah, hujan menulis "Belum ada data" |
| Radio | browser, server stasiun | setelah stasiunnya dipilih | pesan gagal yang menyebut stasiunnya |

### Olahan Jelajah

Dibuat `python jelajah/siapkan.py`. Semuanya di `public/jelajah/`, 14 MB.

| Data | Versi | Isi | Periode | Lima titik acak |
|---|---|---|---|---|
| gempa | fd02c693 | 175 gempa rangkaian 2018, 70 gempa M5 ke atas | sejak 1900 | cocok |
| hutan | 46e670b3 | petak tahun hilangnya tutupan pohon, hektare per kabupaten | 2001 sampai 2025 | cocok |
| longsor | 501514ae | 9.319 dan 4.823 bidang dari dua inventaris, seluruhnya di darat Lombok | Agustus 2018 | cocok |
| citra | 90341562 | empat wilayah, beberapa tanggal, 10 meter | 2018 sampai 2026 | cocok, selisih warna kecil karena kompresi |
| bangunan | a74c8443 | 38.411 bangunan Mataram | denah sampai Mei 2023, tinggi 2023 | letaknya cocok. Tingginya hanya diperiksa masuk akal, tidak dibandingkan dengan ukuran lapangan |
| penduduk | ca71892a | 7.474 heksagon, urutan padat dan luas bangunan per tahun | penduduk 2026, bangunan 2016 sampai 2023 | cocok |
| karang | belum ada | menunggu unduhan manual | | |

- **Longsor, tumpang tindih:** dua inventaris digabung, jadi sebagian bidang bisa bertumpuk. Luas yang ditampilkan, 1.077 hektare, dihitung setelah keduanya disatukan. Kalau hanya dijumlahkan hasilnya 1.514 hektare, dan itu terlalu besar.
- **satellite.js:** paket utamanya memuat WASM. Yang dipakai hanya berkas hitungnya, lewat `src/satelit-js.ts`.
