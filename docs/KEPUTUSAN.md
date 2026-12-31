# Keputusan

| Tanggal | Keputusan | Alasan |
|---|---|---|
| 27 Des 2026 | Tanpa framework UI | Kontrolnya sedikit, dan jatah JavaScript hampir habis oleh peta. |
| 27 Des 2026 | MapLibre dikunci di 6.23.1 | Versi 6 mengubah banyak API, jadi pembaruan harus disengaja. |
| 27 Des 2026 | Fitur setelah peta inti dimuat dengan `import()` | MapLibre dan worker-nya sudah memakai sekitar 414 KB dari batas 450 KB gzip. |
| 27 Des 2026 | Gempa dan peringatan diambil browser langsung dari BMKG, salinan server jadi cadangan | BMKG mengizinkan akses browser, dan jadwal GitHub Actions bisa telat. |
| 27 Des 2026 | Data pesawat dijaga satu Durable Object, bukan Cache API atau KV | Cache API tidak berfungsi di workers.dev, dan KV gratis hanya 1.000 tulis per hari. |
| 27 Des 2026 | Berita daerah memakai `kabar-ntb.xml` dan kamus nama tempat | Empat RSS kabupaten ANTARA menjawab 404. |
| 27 Des 2026 | Yang dibatasi adalah titik pusat kamera, bukan `maxBounds` | Di layar tegak, `maxBounds` memaksa zoom mendekat sampai pulau terpotong. |
| 27 Des 2026 | Zoom minimal 7,5, bukan 8 | Layar 360px perlu zoom di bawah 8 supaya seluruh Lombok terlihat. |
| 27 Des 2026 | Token `line` hanya untuk pemisah, batas kontrol memakai `muted` | Kontras `line` hanya 1,49 sampai 1,71, di bawah batas 3:1 milik DESIGN.md. |
| 27 Des 2026 | Kualitas otomatis hanya turun, tidak naik lagi | Mencegah peta bolak-balik berganti mutu. |
| 27 Des 2026 | Ubin yang gagal dicoba ulang dua kali sebelum ada pesan | Kegagalan sesaat biasa terjadi di jaringan seluler. |
| 27 Des 2026 | Situs publik memakai alamat pages.dev, API tetap di Worker | DNS di jaringan pemilik proyek membelokkan semua alamat workers.dev, dan pages.dev tidak. |
| 27 Des 2026 | Worker mendukung key adsb.lol | Tanpa key, kuota dihitung per IP, dan IP Worker dipakai bersama. |
| 27 Des 2026 | Arsip disimpan di SQLite milik Durable Object, bukan D1 | Gratis, tidak perlu pengaturan tambahan, dan satu tempat dengan pencatatnya. Isinya disimpan 30 hari. |
| 27 Des 2026 | Garis Rinjani memakai titik tertinggi di tiap bujur | Bentuknya jadi garis langit Lombok dari barat ke timur, dan puncak Rinjani tetap terbaca. |
| 27 Des 2026 | Pesawat berhenti diperiksa terjadwal sampai key adsb.lol ada | Tiga sumber sudah terbukti menolak Worker, jadi mencoba terus hanya membebani mereka. |
| 27 Des 2026 | Peringatan aktif selalu mengikuti jam nyata, walau penggeser dipindah | Peringatan yang sedang berlaku tidak boleh hilang karena pengunjung melihat jam lain. |
| 27 Des 2026 | Label cuaca menggantikan nama kota dari OSM selama lapisannya aktif | Dua label untuk tempat yang sama saling menutupi di layar HP. |
| 27 Des 2026 | Kartu punya langkah riwayat browser sendiri | Tombol Kembali di Android menutup kartu, bukan situsnya. |
| 27 Des 2026 | Mode luring menyimpan aplikasi dan data terakhir, belum ubin peta | Diganti di Fase 4, lihat baris tentang peta tersimpan. |
| 27 Des 2026 | Di atas peta hanya ada ikon Menu, Cari, dan Setelan | Permintaan pemilik proyek, karena kontrol Fase 1 terlalu banyak menutupi peta. Peringatan aktif dan tombol kembali ke sekarang muncul hanya saat dibutuhkan. |
| 27 Des 2026 | Garis Rinjani pindah ke dalam Menu | Kontrol waktu tetap ada, dan pulau masih terlihat di atas lembar saat jamnya digeser. |
| 27 Des 2026 | Tombol perbesar, perkecil, dan arah utara pindah ke Setelan | Di HP cukup dicubit, tetapi yang tidak bisa mencubit tetap punya tombol. |
| 27 Des 2026 | Atribusi satu baris, teks lengkapnya terbuka saat diketuk | CC BY-NC-SA membolehkan tautan ke keterangan lengkap, dan nama sumbernya tetap selalu terlihat. |
| 27 Des 2026 | Bali, Nusa Penida, dan Sumbawa tidak digambar | Permintaan pemilik proyek. Unduhan peta di layar HP turun dari 314 KB ke 164 KB. |
| 27 Des 2026 | Pulau tetangga dibuang lewat protokol ubin sendiri, bukan ditutup lapisan | Ubinnya tidak diunduh, dan gunung di Bali tidak menonjol dari laut sebagai medan 3D. |
| 27 Des 2026 | Awan dan cahaya malam diambil browser langsung dari NASA GIBS, bukan lewat GitHub Actions | GIBS mengizinkan akses browser. Tidak ada berkas citra di repo, dan awan tidak bergantung pada jadwal Actions yang bisa telat. |
| 27 Des 2026 | Citra awan yang kosong ditolak dan diganti citra terakhir yang terisi | Gambar bening tampak sama dengan langit cerah, jadi menyesatkan. |
| 27 Des 2026 | Cahaya malam memakai malam terakhir yang datanya utuh, diukur dari jalan utama yang gelap | Sebagian malam berlubang walau sudah dibersihkan NASA. Tanggal yang dipakai selalu ditulis. |
| 27 Des 2026 | Mode Malam memindahkan jam peta ke 20.00 WITA kalau dipilih saat terang, lalu mengembalikannya | Tanpa itu mode Malam di siang hari tampak kosong. Perpindahannya diberi tahu di bawah tombol mode. |
| 27 Des 2026 | Pemilih mode ada di Menu, bukan di atas peta | Mengikuti permintaan pemilik proyek supaya peta lega. |
| 27 Des 2026 | Gempa di bawah satu jam muncul sebagai bilah di semua mode, bila M5 ke atas atau dalam 150 km | Lapisan gempa hanya menyala di mode Bencana, dan gempa baru tidak boleh terlewat. |
| 27 Des 2026 | Ombak, angin, dan udara diambil Worker tiap 55 menit, titik panas tiap 25 menit | Sekitar 80 panggilan Open-Meteo per hari dari batas 10.000. Key FIRMS tetap di server. |
| 27 Des 2026 | Kualitas udara tampil untuk empat wilayah besar | Model CAMS hanya punya satu angka per kotak sekitar 45 km. Angka per kecamatan akan tampak lebih teliti dari kenyataannya. |
| 27 Des 2026 | Ubin citra zoom 7 sampai 12 disimpan di situs sendiri | Server EOX jauh dan hanya melayani 6 ubin sekaligus, sehingga medan ikut mengantre. Lisensi nonkomersialnya membolehkan. |
| 27 Des 2026 | Mode luring dipasang setelah peta siap, paling lambat 30 detik | Sebelumnya pemasangannya berebut jaringan dengan peta dan menggandakan unduhan kunjungan pertama. |
| 27 Des 2026 | Menu, Cari, dan Setelan membuka pop up, bukan panel samping atau lembar bawah | Permintaan pemilik proyek. Peta tetap terlihat di sekelilingnya. |
| 27 Des 2026 | Ketiga ikon saling menggantikan, dan ikon yang aktif berubah menjadi tanda silang | Satu tombol cukup untuk membuka dan menutup, dan tombol kembali tidak menumpuk pop up. |
| 27 Des 2026 | Gerak kecil hanya sekali jalan dan mati pada setelan kurangi gerak | Tiap gerak punya alasan tertulis di DESIGN.md. Tidak ada yang berputar terus, jadi baterai tidak terpakai. |
| 27 Des 2026 | Papan resmi Bandara Lombok menjadi isi utama fitur pesawat | Belum ada penerima ADS-B yang menjangkau Lombok. Posisi langsung tetap dicoba, dan jadwal tidak pernah diubah menjadi titik di peta. |
| 27 Des 2026 | Ubin TomTom diambil lewat Worker, bukan langsung dari browser | Key tidak terlihat pengunjung, satu jatah dihitung di satu tempat, dan lapisannya bisa dimatikan otomatis di 180.000 ubin per bulan. |
| 27 Des 2026 | Garis lalu lintas memakai kuning dan merah milik tingkat bahaya | Pengecualian dari aturan warna hangat, karena padat dan macet adalah hambatan nyata. Lancar dan ramai tetap netral, dan lebar garisnya ikut membesar supaya terbaca tanpa warna. |
| 27 Des 2026 | Lalu lintas hanya tampil untuk saat ini. Posisi pesawat jam lampau diambil dari arsip sejak Fase 4 | Lalu lintas tidak punya arsip. Yang digambar hanya posisi yang benar tercatat dalam 5 menit sebelumnya, tanpa mengisi celahnya. |
| 27 Des 2026 | Pin berita dikumpulkan per lokasi dan kalah ruang dari label cuaca | Lokasinya hanya perkiraan. Semua berita tetap ada di Menu. |
| 27 Des 2026 | Laporan lokasi salah langsung menyembunyikan pin di perangkat pelapor, dan untuk semua orang setelah tiga laporan | Kesalahan cepat hilang tanpa moderator, dan satu orang tidak bisa menghapus pin sendirian. |
| 27 Des 2026 | Ringkasan berita otomatis tidak dipasang (`SUMMARY_PROVIDER=none`) | Nilai bawaan dari rencana. Judul dan tautan sudah cukup, dan tidak ada isi berita yang disalin. |
| 27 Des 2026 | Video hanya lewat pemutar resmi YouTube, dan baru dimuat setelah dipilih | robots.txt YouTube melarang RSS videonya. Pengunjung yang tidak menonton tidak terhubung ke YouTube. |
| 27 Des 2026 | Berita, pesawat, dan lalu lintas ada di satu berkas yang dimuat setelah peta siap | Jatah JavaScript awal hampir habis. |
| 27 Des 2026 | Sumber titik dibatasi sampai zoom 9 | MapLibre menghitung ubin tiap sumber di setiap bingkai. Ketelitiannya tetap sekitar 10 m, dan petanya lebih lancar. |
| 27 Des 2026 | Pilihan hari ada di Menu, di bawah Garis Rinjani, dari 29 hari lalu sampai lusa | Garisnya tetap 24 jam sesuai rencana. Kotak pilihan bawaan browser bisa dipakai dengan layar sentuh, keyboard, dan pembaca layar. |
| 27 Des 2026 | Hari tanpa rekaman tetap bisa dipilih dan diberi tanda "belum terekam" | Pengunjung melihat sendiri bahwa datanya kosong, dan tahu sejak kapan arsip berjalan. |
| 27 Des 2026 | Hari lampau memakai satu jawaban `/api/hari/TANGGAL` | Satu permintaan untuk semua jenis data, dan bisa disimpan browser karena isinya tidak berubah lagi. |
| 27 Des 2026 | Bilah peringatan dan gempa tetap tentang saat ini walau petanya di hari lain, diawali "Saat ini" | Peringatan yang sedang berlaku tidak boleh hilang atau tertukar dengan rekaman. |
| 27 Des 2026 | Potensi genangan dibagi tiga tingkat biru, dari tua ke terang | Kuning, jingga, dan merah dipakai peringatan resmi. Tingkatnya juga ditulis di peta dan di daftar. |
| 27 Des 2026 | Potensi genangan tidak menyala sendiri di mode apa pun dan tidak pernah menjadi bilah peringatan | Hitungannya belum dicocokkan dengan kejadian nyata, jadi tidak boleh terbaca sebagai alarm. |
| 27 Des 2026 | Genangan dihitung di browser dari hujan 24 jam, debit, dan lahan landai per kecamatan | Server cukup menyimpan bahannya, dan hasilnya ikut jam yang dipilih. |
| 27 Des 2026 | Ubin yang pernah dilihat disimpan sampai 600 berkas, dan seluruh Lombok bisa disimpan lewat Setelan | Nelayan dan pendaki sering tanpa sinyal. Unduhan 14 MB tidak pantas dimulai tanpa diminta. |
| 27 Des 2026 | Peta tersimpan berhenti di zoom 12 | Zoom 13 menambah sekitar 640 ubin. Di atas zoom 12 citranya diperbesar, jadi kurang tajam tetapi tetap terbaca. |
| 27 Des 2026 | Debit tinggi tanpa hujan setempat dihitung setingkat lebih rendah | Pada musim hujan debit di atas biasanya itu lumrah. Dengan data asli 27 Desember pukul 16.30, aturan lama menandai 41 dari 54 kecamatan, aturan baru 13. |
| 27 Des 2026 | Bidang peringatan BMKG di luar Lombok tidak digambar | Satu peringatan mencakup seluruh NTB, sedangkan pemilik proyek meminta pulau tetangga tidak tampil. Daftar kecamatannya sejak awal hanya Lombok. |
| 27 Des 2026 | Hujan dan pesawat punya satu sakelar gerak di Setelan | Keduanya bergerak lebih dari lima detik, jadi harus bisa dihentikan tanpa mematikan lapisannya. |
| 31 Des 2026 | Fase 5 berisi 18 fitur dikerjakan sekaligus | Permintaan pemilik proyek. Commit dan deploy tetap menunggu perintah tersendiri. |
| 31 Des 2026 | Tampilan peta dipilih di Menu, dan disimpan di perangkat | Di atas peta tetap hanya ada tiga ikon. |
| 31 Des 2026 | Citra dekat TomTom lewat Worker, dengan jatah 90.000 ubin sebulan dan 6.000 sehari | Key tidak terlihat pengunjung, dan citra paling banyak memakai separuh jatah bersama sehingga lalu lintas tetap kebagian. Kalau habis, citra 10 meter tetap tampil dan sebabnya ditulis. |
| 31 Des 2026 | Kamera lalu lintas hanya menautkan ke portal Dishub | Menampilkan videonya di situs ini perlu izin Dinas Perhubungan Kota Mataram. |
| 31 Des 2026 | Awan siang 1 km dipakai mulai matahari 20 derajat | Di bawah itu citranya gelap dan berbintik. Kalau gagal, inframerah jam yang sama yang tampil. |
| 31 Des 2026 | Batas lapisan menyala naik dari 4 ke 5 | Laporan warga masuk ke mode Bencana, dan mode itu tidak boleh langsung menampilkan peringatan terlalu banyak lapisan. |
| 31 Des 2026 | Hujan satelit hanya menyala kalau diminta | Datanya telat sekitar enam jam, jadi pada jam sekarang selalu kosong. Ada tombol untuk pindah ke jam terbarunya. |
| 31 Des 2026 | satellite.js hanya diimpor bagian hitungnya | Jalan masuk utamanya membawa WASM yang tidak dipakai dan menggagalkan build. |
| 31 Des 2026 | Data Jelajah berupa berkas statis bernama versi, dibuat `jelajah/siapkan.py` | Tidak ada server baru, aman disimpan browser selamanya, dan data yang tidak lolos pemeriksaan tidak menimpa versi lama. |
| 31 Des 2026 | Petak vektor Jelajah satu berkas per petak, bukan PMTiles | Tidak bergantung pada unduhan sebagian, dan daftar petaknya ada di manifest sehingga petak kosong tidak diminta. |
| 31 Des 2026 | Cahaya peta tetap selama cerita Jelajah terbuka | Di siang hari citra yang terang menenggelamkan data hutan dan gempa. |
| 31 Des 2026 | Penduduk ditampilkan sebagai urutan, bukan jumlah jiwa | Jumlah jiwa Kontur untuk Lombok lebih rendah dari data resmi. |
| 31 Des 2026 | Bidang hutan dan longsor ditebalkan saat peta jauh | Satu bidang lebih kecil dari satu titik layar. Penebalannya hilang di zoom 12 dan dijelaskan di bawah legendanya. |
| 31 Des 2026 | Pop up pindah ke tengah layar dan peta di belakangnya diburamkan. Menggantikan pop up di bawah ikon dan larangan blur | Permintaan pemilik proyek, supaya isinya lebih luas. Blur hanya di satu lapisan itu. |
| 31 Des 2026 | Cerita Jelajah tetap di tepi tanpa blur, dan blur terangkat sebentar saat jam, mode, atau tampilan diubah | Yang dibaca di sana adalah petanya. |
| 31 Des 2026 | Detail tempat mendapat tombol "Lihat di peta" | Pop up di tengah menutupi tempat yang sedang dibahas. |
