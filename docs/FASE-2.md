# Fase 2

Diuji 27 Desember 2026. Situs: https://garis-rinjani.pages.dev

## Yang jadi

| Fitur | Hasil | Catatan |
|---|---|---|
| Empat mode: Harian, Bencana, Wisata, Malam | LULUS | Ada di Menu. Masing-masing mengganti lapisan, bacaan utama, dan urutan isi. Pilihan tersimpan |
| Awan satelit | LULUS | Himawari tiap 10 menit, jam citranya selalu tertulis di peta. Bisa diputar 3 jam terakhir |
| Cahaya malam | LULUS | VIIRS sekitar 500 m, dirapikan mengikuti jalan, dengan tanggal datanya. Malam yang datanya bolong dilewati |
| Titik panas | LULUS | NASA FIRMS, 24 jam sebelum jam yang dipilih. Tidak pernah disebut kebakaran |
| Ombak dan angin laut | LULUS | Delapan titik di laut, model Open-Meteo, kategori BMKG |
| Kualitas udara | LULUS | PM2,5 rata-rata 24 jam untuk empat wilayah besar, model CAMS |
| Status Rinjani | LULUS | Diisi manual dari MAGMA. Setelah 7 hari tanpa pengecekan tampil "Belum diperbarui, cek MAGMA Indonesia" |
| Pemberitahuan lebih dari 4 lapisan | LULUS | Muncul di Menu dan Setelan |
| Pemberitahuan gempa baru | LULUS | Muncul di semua mode selama satu jam, untuk gempa M5 ke atas atau dalam 150 km |

Lalu lintas, berita, dan pesawat ada di daftar isi mode Harian, Wisata, dan Malam pada rencana awal. Ketiganya bagian Fase 3, jadi belum tampak dan tidak ada tombol kosongnya.

## Pengukuran

| Yang diukur | Hasil | Target | Status |
|---|---|---|---|
| Tes logika (Vitest) | 66 dari 66 lulus | semua | LULUS |
| Tes browser (Playwright) di 360x800, 390x844, 1440x900 | 107 lulus, 0 gagal, 1 dilewati (HP mendatar tidak berlaku di desktop) | semua | LULUS |
| JavaScript awal, sudah dikompresi | 436 KB (aplikasi 292 KB, pekerja MapLibre 144 KB) | 450 KB | LULUS |
| Font | 93 KB, satu berkas | 120 KB | LULUS |
| Peta siap pada 4G tiruan, prosesor diperlambat 4 kali, tiga kali ukur | 3,2 sampai 3,3 detik. Citra awan menyusul di 5,3 detik | 5 detik | LULUS |
| Data yang diunduh sampai peta siap | HP 724 KB, desktop 1.414 KB | tanpa target | dicatat |
| Kelancaran di laptop, prosesor diperlambat 4 kali, layar HP | Harian 58, Malam 59, Wisata 56, Bencana 56 fps (median). 10% bingkai paling lambat 29 sampai 42 fps | median 30 | LULUS |
| Memori 9 menit, 104 putaran mode dan lembar | 11,1 MB di menit 1, 12,1 MB di menit 9, puncak 13,2 MB. Jumlah elemen tetap | tidak naik terus | LULUS |
| Kelancaran versi ini di HP asli | belum | median 30 | BELUM DIUKUR |

Kelancaran mode Malam, Wisata, dan Bencana serta memori diukur sebelum ubin citra dipindah ke situs sendiri. Kode penggambarannya tidak berubah, dan mode Harian sudah diukur ulang sesudahnya.

### Situs online

Diukur dari laptop di Lombok pada 27 Desember 2026, 12.43 sampai 12.45 WITA, tanpa simpanan browser. Kecepatan internetnya naik turun, jadi ditulis di sebelahnya.

| Kecepatan internet | HP 390x844 | Desktop 1440x900 |
|---|---|---|
| Sesudah semua perbaikan, sekitar 185 KB per detik | 7,4 detik | 12,7 detik |
| Sesudah semua perbaikan, 561 KB per detik | 3,6 detik | tidak diukur |
| Sesudah semua perbaikan, kecepatan tidak dicatat | 2,2 detik | 4,6 detik |
| Sebelum pemasangan luring ditunda, sekitar 183 KB per detik | 8,0 detik | 14,2 detik |

- Target 5 detik tercapai pada 4G. Pada internet 1,5 Mbps ke bawah belum, karena desktop mengunduh 1,4 MB dan HP 0,7 MB sebelum peta siap.
- Keempat mode dibuka di situs online pada ukuran HP dan desktop, tanpa galat di konsol.
- Ombak, udara, titik panas, gempa, peringatan, dan prakiraan berstatus "terbaru" di server. FIRMS menjawab dari Cloudflare.
- BMKG sempat menjawab 429 ke server pada 12.15 WITA dan pulih pada 12.30. Selama itu browser tetap mengambil langsung dari BMKG.
- Tepat setelah pengiriman versi baru, dua berkas sempat dijawab 404 sekali. Jawaban itu tidak disimpan browser, dan ke-55 ubin citra kemudian menjawab 200.

## Cacat yang ditemukan saat pengujian

| Cacat | Perbaikan | Tes |
|---|---|---|
| Citra awan terbaru dari NASA kadang masih kosong, sehingga langit tampak cerah | Citra kosong ditolak, dipakai citra terakhir yang terisi | Ada |
| Tombol putar awan berhenti di tulisan "Memutar" setelah putarannya selesai | Keterangannya diperbarui setelah citra terakhir | Ada |
| Kembali dari mode Malam bisa berhenti di tengah jalan kalau ada data baru yang tiba | Gerak jam dipisah dari penggambaran biasa | Ada |
| Setelah peta diperbesar dengan roda tetikus, menutup lembar mengembalikan pandangan lama | Zoom roda dihitung sebagai gerak pengunjung | Ada |
| Label kualitas udara hilang di HP kecil karena bertabrakan dengan label laut | Label laut diringkas saat pulau tampak utuh | Dicek lewat gambar |
| Panah Selat Alas terpotong tepi layar HP | Titiknya digeser ke barat, sel datanya sama | Dicek lewat gambar |
| Peta lama terbuka karena server citra EOX hanya melayani 6 ubin sekaligus, dan medan ikut mengantre | Ubin zoom 7 sampai 11 disimpan di situs sendiri | Ada |
| Pemasang mode luring mengunduh ulang semua berkas situs, 645 KB, bersamaan dengan peta | Pemasangan menunggu peta siap dan memakai ulang berkas yang sudah ada | Ada |
| MapLibre mengunduh ubin medan zoom 5 dan 6 yang hampir seluruhnya di luar Lombok | Sumber medan dibatasi mulai zoom 7, data medan di HP turun dari 320 ke 211 KB | Pandangan terjauh dibandingkan lewat gambar, sama |

## Delivery Gate antislop

Dibaca sebagai: peta lapangan untuk warga, wisatawan, nelayan, dan pendaki Lombok, tenang dan teliti, dial 2/2/2. Gambar dibuat ulang oleh `npm run uji:layar` ke `laporan/layar/`.

| Aturan | Hasil | Bukti |
|---|---|---|
| R-02 em dash | PASS | Pencarian di sumber, dokumen, dan halaman: nol |
| R-03, R-35 HP | PASS | Tanpa geser samping di 320, 360, 390, 1440, HP mendatar, dan teks 200% dengan empat tombol mode. Semua kontrol minimal 48px |
| R-17, R-36, R-38 data | PASS | Semua angka dari BMKG, Open-Meteo, NASA, atau MAGMA. Data contoh hanya di `tests/` |
| R-18, R-22, R-28 testimoni, ilustrasi, FAQ | PASS | Tidak ada. Cahaya malam adalah ilustrasi dari data dan diberi label |
| R-24, R-26 kontrol | PASS | Lihat daftar klik di bawah |
| R-25 kontras | PASS | 26 pasangan warna lulus 4,5:1. Label peta memakai garis tepi gelap |
| R-27 keadaan | PASS | Memuat, kosong, gagal, terlambat, luring, dan pulih sendiri diuji untuk sumber baru |
| R-32, R-39 keyboard dan nama | PASS | Urutan Tab sesuai tampilan, tombol mode memakai `aria-pressed`, tombol putar awan tetap memegang fokus |
| R-33 tambalan skrip | PASS dengan catatan | Tidak ada skrip penambal di repo. Sebagian suntingan saat pengerjaan memakai skrip ganti teks, hasilnya diperiksa dan tersimpan di sumber |
| R-34 tema | PASS | Harian, Bencana, dan Wisata diuji dan digambar siang dan malam di tiga ukuran layar. Mode Malam selalu memakai jam malam dan tema gelap |
| R-37, R-31 arah dan alasan | PASS | DESIGN.md dan `docs/KEPUTUSAN.md` |
| R-40 muat | PASS | Pengolah awan dan cahaya baru diunduh saat lapisannya menyala, setelah peta siap |
| R-01, R-10, R-12, R-13 efek | PASS | Tanpa gradien, kaca, dan pendar di antarmuka. Warna hangat hanya untuk bahaya dan lampu malam |
| R-04, R-11 ikon dan sudut | PASS | Gempa, titik panas, dan Rinjani punya siluet berbeda. Sudut 4px dan 10px |
| R-05, R-14, R-20 susunan | PASS | Isi lembar mengikuti mode, tanpa kisi kartu. Yang tidak dipakai mode itu dilipat di "Data lain" |
| R-15, R-16 teks | PASS | Tombol menyebut tindakannya. Kata "aman" tidak pernah muncul, diuji otomatis |
| R-19 gerak | PASS | Awan hanya berputar kalau ditekan, sekali jalan sekitar 4 detik, dan dimatikan bila gerak dikurangi |
| R-29 warna | PASS | Netral, satu aksen Segara, dan tiga warna bahaya yang selalu disertai kata |
| Hidup | PASS | Pulau jadi pusat perhatian, Garis Rinjani jadi motif identitas |

### Daftar klik

Empat tombol mode, sembilan lapisan di Setelan, Putar awan, Tampilkan awan, Tampilkan cahaya malam, delapan titik laut, empat wilayah udara, titik panas, Rinjani, bilah gempa baru, bilah peringatan, Kembali, Tutup, Escape, ikon laut, udara, titik panas, dan Rinjani di peta, geser, roda tetikus, dan cubitan dua jari. Kontrol dari Fase 1 diuji ulang oleh suite yang sama. Tautan ke situs luar diperiksa alamatnya, tidak diklik otomatis.

## Belum terbukti

- Sekali dari belasan pengukuran, halaman di browser uji mati saat laptop baru selesai menjalankan 102 tes. Sebelas pemuatan ulang, dua di antaranya didiamkan 40 detik, tidak mengulanginya. Penyebabnya belum diketahui.
- fps versi ini di HP asli. Caranya: buka situs di HP, tekan Setelan, lalu "Ukur kelancaran" pada mode Harian dan mode Malam.
- Awan rendah yang hangat bisa tidak tampak, karena citranya inframerah.
- Ombak dan kualitas udara adalah hitungan model. Belum dibandingkan dengan alat ukur di Lombok.
- Status Rinjani bergantung pada pengecekan manual tiap minggu.
