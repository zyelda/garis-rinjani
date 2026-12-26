# Fase 0, uji kelayakan

Status per 27 Desember 2026: **selesai**, disetujui pemilik proyek untuk lanjut ke Fase 1. Key pesawat dan lalu lintas jam sibuk menyusul.

## Hasil

| Yang diuji | Hasil | Bukti |
|---|---|---|
| Medan 3D dan citra | LULUS | Tampil di 360x800, 390x844, 768x1024, dan 1440x900 |
| Matahari yang bisa digeser | LULUS | Arah, tinggi, dan fase diuji untuk Maret, Juni, dan Desember |
| fps di laptop | LULUS | Median 60, 10% paling lambat 54, kualitas tinggi, AMD Radeon Graphics |
| fps di HP tiruan, CPU diperlambat 4x | LULUS | Median 56, 10% paling lambat 35, kualitas sedang. GPU tetap GPU laptop |
| fps di HP asli | LULUS | Mali-G720 MC7, Chrome 159. Median 60 di semua kualitas. 10% paling lambat: tinggi 48, sedang 53, ringan 53. Siap 2,3 detik. HP yang lebih lemah belum diuji |
| Situs online, ukuran HP di laptop | LULUS, waktu siap perlu dipantau | Median 60, 10% paling lambat 53 sampai 55, tanpa galat konsol. Siap 3,9 detik lewat workers.dev dan 5,7 detik lewat pages.dev, masing-masing satu kali ukur |
| Alamat publik | LULUS lewat pages.dev | DNS laptop membelokkan workers.dev ke 108.137.176.189 dan 16.78.17.99. pages.dev terbuka lewat DNS biasa |
| Siap di 4G tiruan | LULUS | 3,5 detik, batas 5 detik |
| JavaScript awal | LULUS, sisa tipis | Sekitar 414 KB gzip, batas 450 KB |
| Font | LULUS | 93 KB, batas 120 KB |
| Worker dan pencatat uji | LULUS | Putaran terjadwal pertama di Cloudflare tercatat 04.30 WITA, 7 sumber |
| Pesawat dari Worker yang di-deploy | PERLU ALTERNATIF | Tiga kali uji, hasilnya sama: adsb.fi 403 dari halaman blokir Cloudflare, adsb.lol 429, OpenSky tidak menjawab dalam 8 detik. Usulan: key gratis adsb.lol |
| BMKG dari Worker | LULUS | Gempa dan peringatan menjawab 200 pada putaran terjadwal pertama |
| Alur kerja GitHub Actions | LULUS | Jalan pertama selesai 04.31 WITA. Hasil per sumber dibaca mulai putaran berikutnya |
| BMKG dari GitHub Actions | BELUM DIBACA | Menunggu hasil per sumber |
| BMKG, Open-Meteo, GIBS, OpenFreeMap, EOX, Mapterhorn | LULUS | Lihat SUMBER-DATA.md |
| RSS ANTARA per kabupaten | PERLU ALTERNATIF | 404. Pengganti: `kabar-ntb.xml` dan kamus nama tempat |
| Lalu lintas Mataram dan Praya | LULUS, jam sibuk belum | Ubin zoom 11 dan 13 berisi jalan untuk kedua kota, diuji sekitar 04.20 WITA |
| Titik panas FIRMS | LULUS | 1 titik panas dalam 5 hari dari NOAA-21. Satu dari dua kali uji sempat lewat 20 detik |

## Delivery Gate antislop, prototipe

Bukti gambar ada di `laporan/layar/`, dibuat ulang oleh `npm run uji:layar`. Folder itu tidak ikut di-commit.

Dibaca sebagai: alat uji peta lapangan untuk warga dan pendaki Lombok, tenang dan teliti, dial 2/2/2.

| Aturan | Hasil | Bukti |
|---|---|---|
| R-02 em dash | PASS | Pencarian di seluruh sumber: nol |
| R-03 HP | PASS | Tidak ada geser samping di 320, 360, 390, 768, 1440. Semua kontrol minimal 48px |
| R-17, R-36, R-38 data | PASS | Semua angka di layar dihitung atau diukur, tidak ada angka contoh |
| R-23 aset | PASS | Ikon aplikasi belum dibuat, tidak ada pengganti yang menyamar |
| R-25 kontras | PASS | 26 pasangan warna lulus 4,5:1 lewat `npm run cek:kontras` |
| R-26, R-35 kontrol | PASS | Diklik otomatis: penggeser, Sekarang, empat pilihan kualitas, zoom, kompas, panel, Ukur kelancaran. Tidak ada galat konsol |
| R-26 Salin hasil, Muat ulang | PASS | Diklik otomatis di situs online: hasil masuk papan klip, peta pulih setelah dimuat ulang |
| R-27 keadaan | PASS | Memuat, gagal sesaat, gagal terus, dan tanpa WebGL2 diuji |
| R-32 keyboard | PASS | Urutan Tab sesuai tampilan, semua punya garis fokus, panah menggeser waktu |
| R-33 tambalan skrip | PASS | Semua gaya ada di sumber, tidak ada skrip penambal di repo |
| R-34 tema | PASS | Siang dan malam diperiksa di tiga ukuran |
| R-39, R-40 semantik dan muat | PASS | Elemen asli, label terlihat, `lang` dan judul ada, tanpa skrip pihak ketiga |
| Kejutan gerak | PASS | Peta bergerak sendiri hanya setelah tombol ukur ditekan |
| Titik fokus dan aksen | PASS | Pulau jadi pusat, aksen Segara hanya pada kontrol |

Mode offline belum ada di prototipe. PWA dikerjakan di Fase 1.
