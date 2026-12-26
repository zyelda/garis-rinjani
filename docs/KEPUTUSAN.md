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
