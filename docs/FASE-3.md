# Fase 3

Diuji 27 Desember 2026. Situs: https://garis-rinjani.pages.dev

## Yang jadi

| Fitur | Hasil | Catatan |
|---|---|---|
| Ikon baru, pop up, dan gerak kecil | LULUS | Permintaan sebelum Fase 3. Tiap gerak punya alasan di DESIGN.md dan mati pada setelan kurangi gerak |
| Berita | LULUS | Enam media lewat RSS resmi. Judul, media, waktu, daerah, dan tautan asli. Tanpa salinan isi dan tanpa gambar |
| Lokasi berita | LULUS | Perkiraan dari kamus nama tempat, dengan tingkat desa, kecamatan, atau kabupaten. Yang tidak diketahui hanya masuk daftar |
| Laporkan lokasi salah | LULUS | Pin langsung hilang di perangkat pelapor, dan hilang untuk semua orang setelah tiga laporan |
| Video berita | LULUS | Pemutar resmi YouTube untuk lima kanal, dimuat setelah dipilih |
| Lalu lintas | LULUS | TomTom, dengan ringkasan Mataram, Praya, dan Selong. Berhenti sendiri di 180.000 dari 200.000 ubin per bulan |
| Papan Bandara Lombok | LULUS | Kedatangan dan keberangkatan dari papan resmi bandara |
| Posisi pesawat langsung | LULUS sebagai fitur, datanya kosong | Belum ada penerima ADS-B yang menjangkau langit Lombok. Lihat "Belum terbukti" |

## Pengukuran

| Yang diukur | Hasil | Target | Status |
|---|---|---|---|
| Tes logika (Vitest) | 109 dari 109 | semua | LULUS |
| Tes browser (Playwright) di 360x800, 390x844, 1440x900 | 140 lulus, 0 gagal, 1 dilewati (uji HP mendatar, tidak berlaku di desktop) | semua | LULUS |
| JavaScript awal, sudah dikompresi | 437 KB | 450 KB | LULUS |
| Berkas berita, pesawat, dan lalu lintas, dimuat setelah peta siap | 8 KB | tanpa target | dicatat |
| Peta siap pada 4G tiruan, prosesor diperlambat 4 kali | 3,2 detik | 5 detik | LULUS |
| Kelancaran di laptop, prosesor diperlambat 4 kali, layar HP | median Harian 48, Bencana 43, Wisata 40, Malam 52 fps | median 30 | LULUS |
| Memori | 12 sampai 14 MB sejak menit pertama sampai menit ke-9, 96 putaran ganti mode, jam, bandara, dan video | tidak naik terus | LULUS |
| Kelancaran versi ini di HP asli | belum | median 30 | BELUM DIUKUR |

### Situs online

Diperiksa dari laptop di Lombok pada 27 Desember 2026, 14.53 sampai 15.10 WITA, tanpa simpanan browser.

| Layar | Putaran 1 | Putaran 2 |
|---|---|---|
| HP 390x844 | 2,8 detik | 6,4 detik |
| Desktop 1440x900 | 4,8 detik | 7,1 detik |

- Kecepatan internet naik turun. Sesudah putaran kedua terukur sekitar 183 KB per detik. Target 5 detik tercapai pada 4G tiruan dan pada putaran pertama, belum pada internet selambat itu.
- Data asli yang tampil: 51 berita, 53 baris papan bandara, dan ringkasan lalu lintas ketiga kota. Semua alamat `/api` menjawab 200.
- Posisi pesawat: 0, dengan keterangan "Belum ada posisi pesawat di sekitar Lombok".
- Tepat setelah pengiriman versi baru, satu berkas gaya sempat dijawab 404 dan halaman yang dibuka saat itu tidak selesai memuat. Sesaat kemudian ke-13 berkas menjawab 200 dan halaman terbuka tanpa galat.

### Jam sibuk

Belum ada catatan. Bagian server terpasang setelah pukul 12.00, jadi catatan pertama masuk pukul 17.00 WITA, dan 27 Desember 2026 hari Minggu. Di luar jam sibuk, pukul 14.53 WITA, TomTom memberi data untuk ketiga kota: Mataram 13 ruas, Praya 7 ruas, Selong 15 ruas.

## Cacat yang ditemukan saat pengujian

| Cacat | Perbaikan | Tes |
|---|---|---|
| Video terputus sendiri setelah beberapa detik, karena lembarnya disusun ulang saat data lain tiba | Lembar video tidak lagi mengikuti data lain | Ada |
| Setelan menutupi pulau di HP, jadi akibat menyalakan lapisan tidak terlihat | Pulau digeser setelah isi Setelan masuk | Ada |
| Peta tersendat setelah lapisan bertambah: median 38 sampai 41 fps di laptop uji | Sumber titik dibatasi sampai zoom 9, karena MapLibre menghitung ubin tiap sumber di setiap bingkai | Diukur berselang-seling |
| Laporan yang gagal terkirim akan tercatat terkirim setelah halaman dimuat ulang | Statusnya ikut disimpan, dan yang gagal bisa dikirim ulang | Ada, untuk kirim ulang |
| Pin berita menutupi ikon cuaca di titik yang sama | Pin digeser ke kiri atas dan mengalah pada label cuaca | Dicek lewat gambar |
| Garis "lancar" hampir tidak terlihat di HP kecil | Garisnya ditebalkan | Dicek lewat gambar |
| Lokasi yang sudah dilaporkan bisa muncul lagi lewat berita kembarannya | Laporan diterapkan setelah berita mirip digabung | Ada |

## Delivery Gate antislop

Dibaca sebagai: peta lapangan untuk warga, wisatawan, nelayan, dan pendaki Lombok, tenang dan teliti, dial 2/2/2. Gambar dibuat ulang oleh `npm run uji:layar` ke `laporan/layar/`.

| Aturan | Hasil | Bukti |
|---|---|---|
| R-02 em dash | PASS | Pencarian karakternya di semua berkas repo: nol |
| R-03, R-35 HP | PASS | Tanpa geser samping di 320, 360, 390, 1440, HP mendatar, dan teks 200%. Tombol, judul berita, dan baris daftar minimal 48px. Tautan di dalam kalimat dilonggarkan barisnya |
| R-17, R-36, R-38 data | PASS | Semua angka dari sumber yang disebut di lembarnya. Data contoh hanya di `tests/` |
| R-18, R-22, R-28 testimoni, ilustrasi, FAQ | PASS | Tidak ada |
| R-23 aset | PASS | Tidak ada logo atau foto media yang dibuat atau disalin |
| R-24, R-26 kontrol | PASS | Lihat daftar klik di bawah |
| R-25 kontras | PASS | 26 pasangan token lulus 4,5:1. Lima warna garis lalu lintas 5,8 sampai 16:1 terhadap tepi gelapnya |
| R-27 keadaan | PASS | Memuat, kosong, gagal, jatah habis, terlambat, dan bagian yang gagal diunduh diuji |
| R-32, R-39 keyboard dan nama | PASS | Tombol memakai `aria-expanded` dan `aria-pressed`, status laporan memakai `role="status"`, pemutar video punya judul |
| R-33 tambalan skrip | PASS dengan catatan | Tidak ada skrip penambal di repo. Sebagian suntingan saat pengerjaan memakai skrip ganti teks, hasilnya tersimpan di sumber |
| R-34 tema | PASS | Harian, Bencana, dan Wisata digambar siang dan malam di tiga ukuran layar |
| R-37, R-31 arah dan alasan | PASS | DESIGN.md dan `docs/KEPUTUSAN.md` |
| R-40 muat | PASS | Pemutar video punya ukuran tetap, dan tidak ada skrip luar sebelum dipilih |
| R-01, R-10, R-12, R-13 efek | PASS | Tanpa gradien, kaca, dan pendar. Kuning dan merah di jalan padat dan macet adalah pengecualian tertulis di DESIGN.md |
| R-04, R-11 ikon dan sudut | PASS | Pesawat dari atas, menara bandara, dan lembar kertas berita. Siluetnya berbeda dari gempa dan titik panas |
| R-05, R-14, R-20 susunan | PASS | Isi lembar mengikuti mode, tanpa kisi kartu |
| R-15, R-16 teks | PASS | Tombol menyebut tindakannya. Kata "aman" tidak pernah muncul, diuji otomatis |
| R-19 gerak | PASS | Pesawat hanya bergerak di antara dua posisi yang tercatat, paling lama 60 detik. Tidak ada gerak tanpa henti |
| R-29 warna | PASS | Tidak ada warna baru di antarmuka. Garis jalan memakai warna yang sudah ada, ditambah krem untuk ramai |
| Hidup | PASS | Pulau jadi pusat perhatian, Garis Rinjani jadi motif identitas |

### Daftar klik

Empat mode, dua belas lapisan di Setelan, Tampilkan lalu lintas, Tampilkan berita lain dan Ringkas, judul berita di Menu, pin berita di peta, Laporkan lokasi salah dan Kirim ulang, Video, lima baris media, Papan Bandara Lombok, menara bandara di peta, baris pesawat, Muat ulang bagian yang gagal, Kembali, Tutup, dan Escape. Kontrol Fase 1 dan 2 diuji ulang oleh suite yang sama. Tautan luar diperiksa alamatnya, tidak diklik otomatis.

## Belum terbukti

- **Pesawat langsung.** Kodenya diuji dengan data contoh, dan server menjawab, tetapi belum pernah ada satu pesawat pun di atas Lombok pada tiga sumber yang diizinkan. Itu akan berubah kalau ada yang memasang penerima ADS-B di Lombok dan mengirim datanya ke adsb.fi atau adsb.lol.
- **Lalu lintas jam sibuk hari kerja.** 27 Desember 2026 hari Minggu. Server mencatat sendiri pukul 07.00, 12.00, dan 17.00 WITA, hasilnya di `/api/uji`.
- **Ketepatan lokasi berita.** Kamusnya disesuaikan dengan judul asli hari ini, tetapi belum diukur untuk waktu yang lebih lama.
- **Syarat TomTom** tentang penyimpanan ubin tidak terbaca penuh. Yang dipakai batas `Expires` dari jawabannya.
- **Video Radar Lombok** yang terbaru dibatasi umur oleh YouTube, jadi pemutarnya hanya menampilkan tautan ke YouTube.
- **fps versi ini di HP asli.** Caranya: buka situs di HP, tekan Setelan, lalu "Ukur kelancaran" pada mode Harian dan Wisata.
