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
| 27 Des 2026 | Mode luring menyimpan aplikasi dan data terakhir, belum ubin peta | Ubin peta butuh pengaturan ruang simpan. Itu bagian Fase 4. |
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
| 27 Des 2026 | Ubin citra zoom 7 sampai 11 disimpan di situs sendiri | Server EOX jauh dan hanya melayani 6 ubin sekaligus, sehingga medan ikut mengantre. Lisensi nonkomersialnya membolehkan. |
| 27 Des 2026 | Mode luring dipasang setelah peta siap, paling lambat 30 detik | Sebelumnya pemasangannya berebut jaringan dengan peta dan menggandakan unduhan kunjungan pertama. |
| 27 Des 2026 | Menu, Cari, dan Setelan membuka pop up, bukan panel samping atau lembar bawah | Permintaan pemilik proyek. Peta tetap terlihat di sekelilingnya. |
| 27 Des 2026 | Ketiga ikon saling menggantikan, dan ikon yang aktif berubah menjadi tanda silang | Satu tombol cukup untuk membuka dan menutup, dan tombol kembali tidak menumpuk pop up. |
| 27 Des 2026 | Gerak kecil hanya sekali jalan dan mati pada setelan kurangi gerak | Tiap gerak punya alasan tertulis di DESIGN.md. Tidak ada yang berputar terus, jadi baterai tidak terpakai. |
