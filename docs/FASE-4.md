# Fase 4

Diuji 27 Desember 2026. Situs: https://garis-rinjani.pages.dev

## Yang jadi

| Fitur | Hasil | Catatan |
|---|---|---|
| Mesin waktu | LULUS | Pilihan hari di bawah Garis Rinjani: 29 hari ke belakang sampai lusa. Hari lampau berisi rekaman, hari depan berisi prakiraan dan model |
| Arsip 30 hari | LULUS, lihat "Belum terbukti" | Cuaca, peringatan, gempa, ombak, udara, titik panas, berita, papan bandara, dan bahan genangan. Jam yang tidak terekam dibiarkan kosong |
| Awan dan cahaya malam hari lampau | LULUS | Diambil langsung dari arsip NASA, jadi ada juga untuk hari sebelum arsip kita mulai |
| Potensi genangan (indikatif) | LULUS | Dinyalakan sendiri dari mode Bencana. Gabungan model hujan 24 jam, debit sungai, dan lahan landai. Tanpa alarm dan tanpa warna peringatan resmi |
| Peta tanpa sinyal | LULUS | Tombol di Setelan. 483 berkas, 13,5 MB. Bisa dihentikan, dilanjutkan, dan dihapus |
| Peringatan lapisan terlalu banyak | LULUS | Muncul di Setelan kalau lebih dari 4 lapisan menyala |
| Tombol penghenti gerak | LULUS | Hujan dan pesawat bisa dimatikan di Setelan |

## Pengukuran

| Yang diukur | Hasil | Target | Status |
|---|---|---|---|
| Tes logika (Vitest) | 121 dari 121 | semua | LULUS |
| Tes browser (Playwright) di 360x800, 390x844, 1440x900 | 180 tes: 177 lulus, 3 dilewati, 0 gagal | semua | LULUS |
| JavaScript awal, sudah dikompresi | 439 KB | 450 KB | LULUS |
| Peta siap pada 4G tiruan, prosesor diperlambat 4 kali | 2,9 sampai 3,5 detik, lima kali ukur | 5 detik | LULUS |
| Kelancaran di laptop, prosesor diperlambat 4 kali, layar HP | median 36 sampai 58 fps di tiga putaran, dengan genangan 41 sampai 52 fps | median 30 | LULUS |
| Memori | 8,5 MB saat dibuka, lalu naik ke 13,6 MB dan datar pada putaran 32 sampai 40 (4,4 menit) | tidak naik terus | LULUS |
| Kelancaran versi ini di HP asli | belum | median 30 | BELUM DIUKUR |

10% bingkai paling lambat berada di 16 sampai 38 fps. Mediannya lulus, tetapi sendatan sesekali masih ada saat peta digerakkan jauh. Rentangnya lebar karena laptopnya juga dipakai program lain.

Yang dilewati: HP mendatar di layar desktop, dan sorotan tetikus di dua layar HP.

Isi memori dibandingkan dengan potret heap. Dari putaran 8 sampai 40, data milik situs hanya bertambah sekitar 7 KB. Kenaikan di menit awal berasal dari kode yang diterjemahkan mesin JavaScript, 605 KB lalu 150 KB, dan berhenti sendiri.

### Situs online

Dicoba 27 Desember 2026 pukul 17.08 sampai 17.55 WITA dengan Chromium di laptop, lewat internet yang saat itu hanya 1,5 sampai 2,6 Mbps. 4G biasa sekitar 9 Mbps.

| Yang dicoba | Hasil |
|---|---|
| Peta siap, ukuran HP (0,9 MB) | 2,5 sampai 5,2 detik, lima kali ukur. Yang 5,2 detik tepat setelah versi baru dipasang |
| Peta siap, ukuran desktop (1,7 MB) | 4,8 sampai 12,2 detik, sembilan kali ukur. Mengikuti kecepatan internet, dan di jaringan selambat itu melewati 5 detik |
| Galat konsol dan alamat gagal | Tidak ada di pemeriksaan terakhir. Dalam uji memori pertama ada dua jawaban 404 yang alamatnya tidak sempat tercatat, dan tidak muncul lagi di tiga pemeriksaan berikutnya |
| Kemarin, 26 Des | "Belum ada rekaman untuk tanggal ini. Arsip mulai merekam Minggu, 27 Des, 05.30 WITA." |
| Besok | Prakiraan tampil, dengan keterangan bahwa semua angkanya prakiraan atau model |
| Potensi genangan | Wanasaba indikasi besar: hujan 126 mm, debit 27,8 m³/s. Beberapa kecamatan lain sedang, terbanyak di Lombok Timur |
| Simpan peta Lombok | 13,5 MB dalam 56 dan 59 detik |
| Jaringan diputus lalu halaman dimuat ulang | Peta dan data tetap tampil, dengan tulisan "Tidak ada koneksi" |
| Arsip ombak dan udara | Terisi sejak ronde 17.00 WITA |

## Cacat yang ditemukan saat pengujian

| Cacat | Perbaikan | Tes |
|---|---|---|
| Menyalakan genangan memunculkan pesan "sebagian peta gagal" | Penyaring kosongnya ditulis ulang, karena MapLibre membacanya sebagai bentuk lama | Ada |
| Lembar pesawat tertinggal satu langkah dari penggeser jam | Isinya memakai jam yang sedang dipilih | Ada |
| Hari kemarin yang dibuka sebelum tengah malam bisa tidak lengkap seterusnya | Rekaman hari yang belum selesai diambil ulang setelah 5 menit | Ada |
| Pengunjung pertama yang langsung kehilangan sinyal punya peta tanpa cuaca | Data pertama ikut disimpan saat mode luring dipasang | Ada |
| Bilah peringatan hari ini tetap tampil tanpa keterangan saat melihat hari lain | Diberi awalan "Saat ini" | Ada |
| Garis tepi genangan terlalu tipis di layar desktop | Ditebalkan | Ada |
| Peringatan BMKG yang mencakup Sumbawa ikut digambar di laut timur. Terlihat di situs online dengan data asli | Hanya bidang di Lombok yang digambar | Ada |
| Potensi genangan menandai 41 dari 54 kecamatan padahal banyak yang hujannya hanya 2 mm | Debit tinggi tanpa hujan setempat dihitung setingkat lebih rendah. Dengan data yang sama hasilnya 13 kecamatan | Ada |
| Saat melihat 26 Des tertulis "Arsip mulai merekam 05.30 WITA" tanpa tanggal | Tanggalnya selalu ditulis | Dicek di situs online |
| Ketukan di Menu bisa hilang kalau data baru tiba tepat saat jari masih menekan. Ketahuan dari satu tes yang gagal sekali | Isi pop up baru diganti setelah jari diangkat | Ada, dan gagal tanpa perbaikannya |
| Tombol "Putar awan 3 jam terakhir" mati seterusnya, dan awan berhenti berganti, kalau mode diganti saat citranya masih diunduh. Hanya terjadi di internet lambat | Putaran lama dibatalkan saat lapisannya dimatikan | Ada, dan gagal tanpa perbaikannya |
| Arsip berhenti merekam sampai ronde berikutnya setiap kali BMKG menolak server | Server mencoba lagi dua kali di ronde yang sama | Ada, dan gagal tanpa perbaikannya |
| Jumlah jam terekam per hari di `/api/arsip` selalu 1. Tidak tampil di situs, karena situs menghitung dari rekamannya | Pembagian harinya dibulatkan | Ada, dan gagal tanpa perbaikannya |
| Nama hari yang belum terekam terpotong di HP | Keterangannya hanya di dalam daftar dan di bawahnya | Ada |
| Hujan bergerak terus dan tidak bisa dihentikan | Ada sakelar "Gerak di peta" di Setelan | Ada |
| Sorotan tetikus pada baris daftar hanya mengganti warna | Garisnya ikut menebal | Ada |

## Delivery Gate antislop

Dibaca sebagai: peta lapangan untuk warga, wisatawan, nelayan, dan pendaki Lombok, tenang dan teliti, dial 2/2/2. Gambar dibuat ulang oleh `npm run uji:layar` ke `laporan/layar/`.

| Aturan | Hasil | Bukti |
|---|---|---|
| R-02 em dash | PASS | Pencarian karakternya di semua berkas teks repo: nol |
| R-03, R-35 HP | PASS | Tanpa geser samping di 320, 360, 390, 1440, HP mendatar, dan teks 200%. Tombol hari, simpan, dan genangan minimal 48px |
| R-17, R-36, R-38 data | PASS | Jumlah jam terekam dihitung dari arsip. Genangan selalu disertai "bukan peringatan resmi" dan bahan yang tidak dihitung. Data contoh hanya di `tests/` |
| R-18, R-22, R-28 testimoni, ilustrasi, FAQ | PASS | Tidak ada |
| R-23 aset | PASS | Tidak ada logo atau foto baru |
| R-24, R-26 kontrol | PASS | Lihat daftar klik di bawah. Tombol hari mati di ujung rentang |
| R-25 kontras | PASS | 26 pasangan token lulus 4,5:1. Tiga biru genangan lulus 3:1 terhadap tepi gelapnya, dan namanya ditulis |
| R-27 keadaan | PASS | Rekaman: memuat, kosong, sebagian, gagal. Genangan: memuat, kosong, gagal, lahan gagal. Simpanan: kosong, berjalan, sebagian, selesai, gagal. Kalau skrip utamanya sendiri gagal terunduh, pesannya belum tepat. Itu masuk audit |
| R-32, R-39 keyboard, nama, sorotan | PASS | Pilihan hari berlabel dan bisa dipakai dengan panah keyboard. Tombol ikon punya nama. Fokus dipindah sebelum tombolnya hilang. Sorotan tetikus diuji tidak hanya warna. Gerak panjang punya sakelar |
| R-33 tambalan skrip | PASS dengan catatan | Tidak ada skrip penambal di repo. Sebagian suntingan saat pengerjaan memakai skrip ganti teks, hasilnya tersimpan di sumber |
| R-34 tema | PASS | Mesin waktu dan genangan digambar siang dan malam |
| R-37, R-31 arah dan alasan | PASS | DESIGN.md dan `docs/KEPUTUSAN.md` |
| R-40 muat | PASS | Kode genangan dan simpan peta dimuat terpisah. Tidak ada skrip luar |
| R-01, R-10, R-12, R-13 efek | PASS | Tanpa gradien, kaca, dan pendar. Bayangan hanya di pop up |
| R-04, R-11 ikon dan sudut | PASS | Dua panah hari memakai gaya ikon yang sama |
| R-05, R-14, R-20 susunan | PASS | Fitur baru masuk ke pop up yang ada, tanpa panel baru di atas peta |
| R-15, R-16 teks | PASS | Tombol menyebut tindakannya. Kata "aman" tidak pernah muncul, diuji otomatis |
| R-19 gerak | PASS | Tidak ada gerak baru. Hujan dan pesawat bisa dimatikan |
| R-29 warna | PASS | Tiga biru genangan hanya di peta dan contoh warnanya, dengan alasan tertulis di DESIGN.md |
| Hidup | PASS | Pulau jadi pusat perhatian, Garis Rinjani jadi motif identitas dan kini memuat hari lain |

### Daftar klik

Hari sebelumnya, Hari berikutnya, daftar Hari, Coba lagi, penggeser jam dan panah keyboard, Sekarang, Tampilkan dan Sembunyikan genangan, sakelar Potensi genangan di Setelan, baris kecamatan di daftar genangan, Simpan peta Lombok, Berhenti menyimpan, Lanjutkan menyimpan, Hapus peta tersimpan, dan sakelar Gerak di peta. Kontrol Fase 1 sampai 3 diuji ulang oleh suite yang sama. Tautan luar diperiksa alamatnya, tidak diklik otomatis.

## Belum terbukti

- **Ketepatan potensi genangan.** Batasnya belum dicocokkan dengan banjir yang benar terjadi di Lombok. Karena itu namanya "indikatif" dan tidak pernah menjadi peringatan.
- **Rekaman hari lampau.** Arsip baru mulai pada 27 Desember 2026, jadi hari sebelumnya memang kosong. Rekaman satu hari penuh yang pertama baru ada setelah 28 Desember berakhir.
- **Arsip yang utuh.** BMKG kadang menolak server, jadi beberapa jam bisa kosong. Pada 27 Desember sampai 17.45 WITA terekam 38 dari 50 potongan 15 menit. Setelah percobaan ulang dipasang, ronde 18.00 terekam pada 18.04, tetapi satu ronde belum cukup untuk memastikan arsipnya selalu utuh. Pengunjung yang melihat hari ini tidak terpengaruh, karena browsernya mengambil langsung dari BMKG.
- **Penghapusan setelah 30 hari.** Diuji dengan tes logika. Bukti di server baru bisa dilihat akhir Januari 2027.
- **Arsip pesawat.** Tidak lengkap, karena hanya direkam saat ada pengunjung, dan sampai kini belum ada penerima yang menjangkau Lombok.
- **Lalu lintas jam sibuk hari kerja.** Catatan pertama masuk pukul 17.00 WITA hari Minggu, 27 Desember: Mataram 17 ruas, Praya 9 ruas, Selong 10 ruas. Hari kerja baru tercatat mulai Senin 28 Desember pukul 07.00, hasilnya di `/api/uji`.
- **Peta tanpa sinyal di HP asli.** Diuji di Chromium laptop dengan jaringan dimatikan, belum di HP.
- **fps versi ini di HP asli.** Caranya ada di bawah.

### Cara menguji di HP

1. Buka situsnya di Chrome HP, lalu tekan ikon Setelan.
2. Gulir ke "Kelancaran di perangkat ini" dan tekan "Ukur kelancaran 12 detik". Jangan sentuh layar sampai hasilnya muncul.
3. Tekan "Salin hasil" dan kirim ke saya. Ulangi dengan mode Bencana setelah menyalakan potensi genangan.
4. Di Setelan, tekan "Simpan peta Lombok", tunggu sampai tertulis "Tersimpan".
5. Nyalakan mode pesawat, tutup lalu buka lagi situsnya. Petanya harus tetap tampil dan ada tulisan "Tidak ada koneksi".
