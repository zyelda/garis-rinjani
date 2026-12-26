# Fase 1

Diuji 27 Desember 2026, 04.50 sampai 06.16 WITA. Situs: https://garis-rinjani.pages.dev

## Yang jadi

| Fitur | Hasil | Catatan |
|---|---|---|
| Peta 3D, siang dan malam | LULUS | Cahaya mengikuti matahari. Bulan menambah sedikit terang saat malam |
| Prakiraan cuaca 54 kecamatan | LULUS | Per tiga jam dari BMKG, dengan jam hitung dan jam ambil |
| Gempa | LULUS | Radius 500 km, tiga gelombang di episentrum. Diam bila gerak dikurangi |
| Peringatan dini | LULUS | Wilayah di peta, daftar kecamatan, dan bunyi asli BMKG |
| Kartu kecamatan | LULUS | Dibuka dari peta, daftar, pencarian, atau peringatan |
| Garis Rinjani | LULUS | Terisi, titik renggang, dan garis putus membedakan arsip, tanpa arsip, dan prakiraan |
| Arsip 30 hari | LULUS | Merekam tiap 15 menit sejak 05.30 WITA. Lengkap 54 kecamatan pukul 06.15, setelah 12 permintaan ke BMKG gagal di ronde 06.00 dan terambil di ronde berikutnya. Penghapusan setelah 30 hari belum bisa dibuktikan |
| PWA dan luring | LULUS | Aplikasi dan data terakhir tetap terbuka tanpa jaringan. Ubin peta luring bagian Fase 4 |
| Halaman sumber data | LULUS | Semua atribusi dan lisensi di `/sumber` |

## Pengukuran

| Uji | Hasil | Target |
|---|---|---|
| Tes logika | 36 lolos dari 36 | semua |
| Tes browser di 360x800, 390x844, 1440x900 | 61 lolos dari 62. Satu gagal karena koneksi ke luar terputus, lalu lolos 6 dari 6 saat diulang | semua |
| JavaScript awal | sekitar 415 KB gzip | 450 KB |
| Font | 93 KB | 120 KB |
| 4G tiruan, CPU diperlambat 4x | angka cuaca pertama 1,9 detik, peta siap 3,4 detik | 5 detik |
| fps ukuran HP, CPU diperlambat 4x, kualitas sedang | median 47 sampai 52, 10% paling lambat 25 sampai 29 | median 30 |
| Situs online dari laptop | ukuran HP 4,7 dan 4,8 detik, desktop 5,2 dan 6,2 detik, dua kali ukur | 5 detik |
| Memori 10 menit dipakai terus, 115 putaran | 10,9 MB di menit 1, 11,5 MB di menit 10, antara 11,0 dan 11,6 MB di sela itu | tidak naik terus |
| fps di HP asli | BELUM DIUKUR untuk versi ini | median 30 |

Memori diukur sebelum perbaikan ketukan, kamera, dan HP mendatar di bawah.

fps turun dari Fase 0 (56 dan 35). Mematikan semua lapisan data hanya mengubah 1 sampai 2 fps, jadi penyebabnya bukan lapisan itu dan belum ditemukan.

## Cacat yang ditemukan saat pengujian akhir

| Cacat | Perbaikan | Tes |
|---|---|---|
| Setelah kartu ditutup di HP, pulau tampil lebih kecil dari awal | Sisa ruang lembar tidak lagi ikut dihitung | Ada |
| Kartu yang dibuka tepat setelah Escape langsung tertutup lagi | Riwayat peramban ditunggu tanpa menutup kartu baru | Ada |
| Ketukan sebelum batas kecamatan tergambar tidak membuka apa pun | Kecamatan dihitung dari koordinat ketukan | Ada |
| Di HP mendatar (844x390) halaman setinggi 523 px, jadi garis waktu ada di luar layar | Dua kolom, garis waktu selebar layar | Ada |
| Alasan prakiraan gagal diambil server tidak tercatat | Dicatat di `/api/arsip`, dan ronde berhenti bila BMKG menolak | Ada |
| Kartu mengulang jam yang sama di "Prakiraan berikutnya" | Daftar mulai dari jam sesudahnya | Tidak ada tes khusus |

Tes ketukan di peta gagal dua kali saat laptop sedang berat, dan penyebab pastinya tidak tertangkap. Tiga perbaikan pertama dibuat setelah itu. Tiga peramban sekaligus juga menghabiskan memori laptop penguji (7,4 GB), jadi tes browser sekarang memakai dua.

## Delivery Gate antislop

Dibaca sebagai: peta lapangan untuk warga, wisatawan, nelayan, dan pendaki Lombok, tenang dan teliti, dial 2/2/2. Gambar dibuat ulang oleh `npm run uji:layar` ke `laporan/layar/`.

| Aturan | Hasil | Bukti |
|---|---|---|
| R-02 em dash | PASS | Pencarian di sumber, dokumen, dan halaman: nol |
| R-03, R-35 HP | PASS | Tidak ada geser samping di 320, 360, 390, 768, 1024, 1440, HP mendatar, dan teks 200%. Semua kontrol minimal 48px |
| R-17, R-36, R-38 data | PASS | Angka hanya dari BMKG atau hitungan. Data contoh hanya di `tests/` |
| R-18, R-28 testimoni, FAQ | PASS | Tidak ada |
| R-23 aset | PASS | Ikon aplikasi dari Garis Rinjani, sesuai izin di DESIGN.md |
| R-24, R-26 kontrol | PASS | Lihat daftar klik di bawah |
| R-25 kontras | PASS | 26 pasangan warna lulus 4,5:1. Label peta memakai garis tepi gelap |
| R-27 keadaan | PASS | Memuat, kosong, gagal, terlambat, luring, tanpa WebGL2, dan 404 diuji |
| R-32 keyboard | PASS | Urutan Tab sesuai tampilan, Escape menutup kartu, fokus kembali ke tombol asal |
| R-33 tambalan skrip | PASS dengan catatan | Tidak ada skrip penambal di repo. Sebagian suntingan saat pengerjaan memakai skrip ganti teks, hasilnya diperiksa dan tersimpan di sumber |
| R-34 tema | PASS | Pagi, siang, senja, dan malam diperiksa di tiga ukuran, tema manual tersimpan |
| R-37 arah | PASS | DESIGN.md |
| R-39, R-40 semantik dan muat | PASS | Elemen asli, label terlihat, landmark lengkap, tanpa skrip pihak ketiga |
| R-01, R-10, R-12, R-13 efek | PASS | Tanpa gradien, kaca, dan pendar. Bayangan hanya pada lembar, karena ia menutupi peta |
| R-04, R-11 ikon dan sudut | PASS | Ikon cuaca digambar sendiri dan sesuai isi. Sudut 4px untuk kontrol, 10px untuk lembar |
| R-05, R-14, R-20 susunan | PASS | Peta, satu lembar, dan satu kontrol waktu. Tidak ada kartu dalam kartu |
| R-15, R-16 teks | PASS | Tombol menyebut tindakannya. Kata "aman" tidak pernah muncul, diuji otomatis |
| R-19 gerak | PASS | Gelombang gempa tiga kali lalu berhenti. Hujan hanya saat prakiraan hujan. Keduanya mati bila gerak dikurangi |
| R-29 warna | PASS | Netral, satu aksen Segara, dan tiga warna bahaya yang selalu disertai kata |
| Hidup | PASS | Pulau jadi pusat perhatian, Garis Rinjani jadi motif identitas |

### Daftar klik

Penggeser waktu (panah, geser tetikus), Sekarang, pegangan lembar (ketuk, Enter, geser), Perbesar, Perkecil, Hadapkan ke utara, bilah peringatan, tombol kecamatan, daftar kabupaten, gempa, Cari (ketik, Enter, tidak ketemu), Setelan (tiga lapisan, tiga tema, empat kualitas), Ukur kelancaran, Salin hasil, Muat ulang peta, Tutup, Escape, tombol Kembali, ketukan di peta, Sumber data, Kembali ke peta, Buka peta Lombok. Tidak ada galat konsol. Tautan ke situs luar diperiksa alamatnya, tidak diklik otomatis.

## Belum terbukti

- fps versi ini di HP asli, terutama HP yang lebih lemah dari Mali-G720.
- Pemasangan ke layar utama HP belum dicoba di perangkat asli.
- Peringatan dini asli baru terlihat satu kali, dini hari 27 Desember, di server lokal.
- Pesawat, berita, dan lalu lintas adalah bagian Fase 3. Key adsb.lol ditunda atas permintaan pemilik proyek.
