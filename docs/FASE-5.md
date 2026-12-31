# Fase 5

Diuji 31 Desember 2026 di laptop, lalu online di hari yang sama di https://garis-rinjani.pages.dev. Belum di-commit.

## Yang jadi

| No | Fitur | Hasil | Catatan |
|---|---|---|---|
| 1 | Tampilan Satelit, Klasik, Lalu lintas | LULUS | Di Menu, di bawah pilihan hari. Pilihannya tersimpan |
| 2 | Peta 3D dekat | LULUS, belum diukur di HP | Citra TomTom lewat Worker dan bangunan OpenStreetMap |
| 3 | CCTV Mataram | LULUS sebagian | Titik kamera membuka portal Dishub. Video di dalam situs menunggu izin |
| 4 | Laporan warga | LULUS | Kosong ditulis "bukan berarti tidak ada kejadian" |
| 5 | Awan siang | LULUS | Pagi, sore, dan malam tetap inframerah |
| 6 | Satelit melintas | LULUS | Dihitung di perangkat dari orbit CelesTrak |
| 7 | Radio Lombok | LULUS | Tiga stasiun, baru tersambung setelah ditekan |
| 8 | Fondasi Jelajah | LULUS | Satu perintah: `python jelajah/siapkan.py` |
| 9 | Gempa 2018 dan sejarahnya | LULUS | Tidak berputar sendiri |
| 10 | Kepadatan penduduk | LULUS | Urutan jarang ke padat, tanpa jumlah jiwa |
| 11 | Tutupan pohon hilang | LULUS | 2001 sampai 2025, dengan batas metode di 2011 |
| 12 | Suhu laut dan tekanan panas karang | LULUS | Data harian NOAA |
| 13 | Peta karang | BELUM | Kodenya ada, datanya menunggu unduhan manual. Pilihannya disembunyikan sampai datanya ada |
| 14 | Longsor 2018 | LULUS | 1.077 hektare |
| 15 | Citra sebelum dan sesudah | LULUS | Empat wilayah |
| 16 | Hujan satelit | LULUS | Telat sekitar enam jam, ada tombol ke jam terbarunya |
| 17 | Pertumbuhan 2016 sampai 2023 | LULUS | 2016 dan 2017 ditandai kurang andal |
| 18 | Bangunan 3D Mataram | LULUS, belum diukur di HP | 38.411 bangunan, tinggi perkiraan |

## Pengukuran

| Yang diukur | Hasil | Target | Status |
|---|---|---|---|
| Tes logika (Vitest) | 150 dari 150 | semua | LULUS |
| Tes browser di 360x800, 390x844, 1440x900 | 237 tes: 232 lulus, 5 dilewati, 0 gagal | semua | LULUS |
| JavaScript awal, sudah dikompresi | 443 KB | 450 KB | LULUS |
| Kontras token, siang dan malam | terendah 5,45 | 4,5 | LULUS |
| Memori, empat cerita dibuka dan ditutup 28 kali | 14,4 lalu datar di 15,0 sampai 15,8 MB | tidak naik terus | LULUS |
| Lima titik acak untuk enam data Jelajah | semua cocok | cocok | LULUS. Tinggi bangunan hanya diperiksa masuk akal |
| Bangunan 3D digeser 30 detik di laptop, layar HP, prosesor diperlambat 4 kali | median 60 fps | median 30 | LULUS di laptop. Kartu grafisnya tidak ikut diperlambat |
| Bangunan 3D di HP asli | belum | median 30 | BELUM DIUKUR |

Lima tes yang dilewati: tiga hanya berlaku untuk ukuran layar lain, dan uji memori cukup dijalankan di desktop (dilewati di dua ukuran HP).

## Kesalahan yang ditemukan dan dibetulkan

- Luas longsor semula tertulis 1.514 hektare, karena bidang yang ada di dua pemetaan dihitung dua kali. Yang benar 1.077 hektare.
- Pilihan tampilan peta mendorong penggeser jam keluar layar saat HP mendatar. Letaknya dipindah ke bawah pilihan hari.
- Pemeriksa titik acak bisa memilih gempa yang sama dua kali. Sekarang selalu lima gempa berbeda.

## Belum terbukti

- Kelancaran bangunan 3D dan citra dekat di HP asli.
- Safari dan iPhone.
- Kelancaran blur di belakang pop up pada HP lama.

## Setelah online

- NOAA menjawab Worker. CelesTrak hanya mengirim satu dari tiga satelit, dua lainnya kehabisan waktu. Sekarang server menggabungkan hasil baru dengan yang lama dan mencoba lagi setelah 125 menit, dan browser mengambil sendiri yang kurang. Ketiganya sudah tampil di situs online.
- Pop up pindah ke tengah dengan peta buram di belakangnya, atas permintaan pemilik proyek. Rinciannya di DESIGN.md.

| Yang diukur setelah pop up baru | Hasil |
|---|---|
| Tes logika | 151 dari 151 |
| Tes browser di tiga ukuran | 240 tes: 235 lulus, 5 dilewati, 0 gagal tersisa. Satu uji laptop semula gagal karena beda 5 piksel, pembandingnya diganti, lalu lulus di semua ukuran |
| Situs online, laptop dan ukuran HP | pop up di tengah, blur aktif, lima bagian baru dan cerita Kota terbuka, tanpa galat konsol |

Delivery Gate untuk pop up baru:

- R-03 PASS: tidak ada luberan di 320, 360, 390, mendatar, dan teks 200%. Atribusi tidak tertutup.
- R-10 PASS: blur hanya di satu lapisan, untuk memisahkan bacaan dari peta. Diminta pemilik proyek.
- R-19 dan R-39 PASS: tirai hanya memudar sekali, dan gerak serta blur mengikuti setelan kurangi gerak dan kurangi transparansi.
- R-25 PASS: token warna tidak berubah, dan panelnya tetap padat.
- R-26, R-32, dan R-35 PASS: ketuk di luar kotak, Escape, Tutup, tombol Kembali, dan "Lihat di peta" diuji sampai efeknya terjadi.
- Blok lain tidak tersentuh perubahan ini.

## Delivery Gate antislop

Design Read: peta lapangan untuk warga dan pengunjung Lombok di HP, bergaya catatan lapangan, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

### Hard Gate

| Aturan | Hasil | Bukti |
|---|---|---|
| R-02 | PASS | pencarian em dash di situs, kode, dan dokumen: nol |
| R-03 | PASS | tes luberan di 360, 390, mendatar, dan 320px lulus |
| R-17 | PASS | semua angka dari manifest atau sumber yang disebut di lembarnya |
| R-18 | PASS | tidak ada testimoni |
| R-23 | PASS | tidak ada logo, foto, atau ilustrasi baru |
| R-24 | PASS | cerita di Menu semuanya terbuka. Karang disembunyikan sampai datanya ada |
| R-25 | PASS | `npm run cek:kontras`, terendah 5,45 |
| R-26 | PASS | tampilan, tab, penggeser, putar, pembanding, radio, dan tautan diuji sampai efeknya terjadi |
| R-27 | PASS | memuat, kosong, gagal, dan offline diuji untuk cerita, laporan, orbit, hujan, dan suhu laut |
| R-28 | PASS | tidak ada FAQ |
| R-32 | PASS | urutan Tab diuji, penggeser dan pembanding jalan dengan panah keyboard |
| R-33 | PASS | tidak ada skrip penambal di repo, saat build, atau saat berjalan. Catatan: teks atribusi di `sumber.html` dan `index.html` serta satu kalimat di lembar longsor disunting dengan skrip sekali pakai. Hasilnya langsung ada di sumber dan sudah diuji |
| R-34 | PASS | tema siang dan malam dipotret dan kontrasnya diuji |
| R-35 | PASS | dibangun, dijalankan, 232 tes browser lulus tanpa galat konsol |
| R-36 | PASS | tidak ada klaim tanpa sumber |
| R-37 | PASS | mengikuti DESIGN.md |
| R-38 | PASS | data contoh hanya di tes |
| R-39 | PASS | tombol asli, label terlihat, gerak berhenti pada setelan kurangi gerak, tahun yang berputar bisa dijeda |
| R-40 | PASS | fitur baru dimuat setelah peta siap. Angka kinerja di atas semuanya hasil ukur |

### Purpose-Gate

| Aturan | Hasil | Bukti |
|---|---|---|
| R-01 | PASS | gradasi hanya di legenda, untuk membaca nilai data |
| R-04 | PASS | ikon baru hanya kamera, laporan, putar, dan jeda, sesuai isinya |
| R-06 | PASS | tetap Archivo, tanpa huruf mono dan label berjarak lebar |
| R-07 | PASS | tidak ada pola latar |
| R-08 | PASS | tidak ada panah hiasan. Panah hanya untuk pindah hari |
| R-09 | PASS | lencana hanya untuk status data |
| R-10 | PASS | tanpa kaca buram |
| R-12 | PASS | satu bayangan, untuk pop up yang mengambang |
| R-13 | PASS | tanpa pendar |
| R-14 | PASS | cerita berupa baris, bukan kartu seragam |
| R-19 | PASS | gerak baru hanya tahun yang diputar pengguna |
| R-22 | PASS | tidak ada ilustrasi |

### Liveliness

| Pertanyaan | Hasil | Bukti |
|---|---|---|
| Dial ditetapkan | PASS | ENERGY 2 / RHYTHM 2 / MOTION 2 di DESIGN.md |
| Hasil sesuai dial | PASS | tiap cerita punya susunan sendiri: penggeser, pembanding, peta 3D, kisi |
| Satu pusat perhatian | PASS | peta, lalu satu bacaan besar di kepala lembar |
| Ruang kosong terstruktur | PASS | bagian dipisah garis tipis dan jarak, tanpa kotak di dalam kotak |
| Satu aksen | PASS | Segara untuk yang aktif |
| Motif identitas | PASS | Garis Rinjani khusus 24 jam, penggeser tahun sengaja berbeda bentuk |
| Design Read ditulis | PASS | di atas |

### Craftsmanship dan Quality Locks

| Aturan | Hasil | Bukti |
|---|---|---|
| C-1 dan R-31 | PASS | alasan tiap keputusan di DESIGN.md dan KEPUTUSAN.md |
| C-2 | PASS | sama dengan R-26 |
| C-3 dan R-05 | PASS | bagian mengikuti datanya, bukan pola halaman promosi |
| C-4 | PASS | semua keadaan, dua tema, tiga ukuran layar, dan keyboard diuji |
| C-5 | PASS | keterbatasan data tertulis di tiap cerita |
| R-11 | PASS | sudut 8px dan 14px, tanpa kapsul |
| R-15 dan R-16 | PASS | label tombol menyebut tindakannya, tanpa kata promosi |
| R-20 dan R-30 | PASS | bentuk dan bahasa khas peta Lombok, tidak meniru produk lain |
| R-21 | PASS | tema mengikuti jam dan bisa dipilih sendiri |
| R-29 | PASS | warna data punya aturan sendiri di DESIGN.md |
