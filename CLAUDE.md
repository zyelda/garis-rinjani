# Garis Rinjani

Peta web 3D Pulau Lombok yang mengikuti waktu dan cuaca nyata. Nonkomersial, tanpa server sendiri, tanpa kartu kredit.
Bahasa antarmuka Indonesia. Semua waktu ditampilkan dalam WITA.

Untuk pekerjaan UI, baca DESIGN.md untuk arah, lalu jalankan /antislop sebagai filter.
Mode antislop: DURING. Setelah Fase 4: AFTER.

## Perintah

- `npm run dev`: situs saja, bisa dibuka dari HP di Wi-Fi yang sama
- `npx wrangler dev --port 8787 --test-scheduled`: situs hasil build beserta Worker
- `npm test`: tes logika (Vitest)
- `npm run uji:layar`: tes browser (Playwright). Butuh wrangler dev di port 8787, atau `ALAMAT=http://127.0.0.1:4173` dengan `npm run pratinjau`
- `npm run typecheck`, `npm run build`
- `npm run cek:kontras`: rasio kontras token DESIGN.md
- `npm run uji:sumber`: panggil semua sumber data, hasil di `laporan/`
- `python jelajah/siapkan.py`: olah semua data Jelajah dari nol, atau sebut idnya untuk satu data. Perlu `pip install -r jelajah/requirements.txt`
- `python jelajah/periksa_titik.py`: bandingkan lima titik acak tiap data Jelajah dengan sumbernya
- `npm run deploy`: build lalu kirim ke Cloudflare

## Struktur

- `src/`: aplikasi. `main.ts` merangkai, `peta.ts` dan `lapisan.ts` MapLibre, `data.ts` pengambilan data, `panel.ts` isi lembar, `lembar.ts` letak dan gerak pop up, `garis.ts` kontrol waktu, `hari.ts` pilihan hari, `luring.ts` peta tersimpan, `matahari.ts` cahaya, `ubin-lombok.ts` memotong ubin ke zona Lombok, `sw.js` mode luring
- `src/` untuk lapisan: `mode.ts` empat mode, `citra.ts` mengatur `awan.ts` dan `cahaya-malam.ts` (keduanya membaca `gibs.ts`), `panel-lingkungan.ts` lembar laut, udara, titik panas, dan Rinjani
- `src/gerak.ts` memuat `pergerakan.ts` setelah peta siap. Isinya `berita.ts`, `lalin.ts`, `genangan.ts`, `pesawat.ts` (dibantu `lintasan.ts`), `cctv.ts`, `laporan.ts`, `hujan-satelit.ts`, `orbit.ts`, dan `radio.ts`, masing-masing mengurus lapisan dan lembarnya sendiri
- `src/tampilan.ts`: tampilan Satelit, Klasik, dan Lalu lintas, citra dekat, dan bangunan 3D
- `src/cerita.ts` nama dan alamat cerita, `src/jelajah/` isinya: `jelajah.ts` membuka dan melepas, `manifest.ts`, `petak.ts` protokol `jelajah://`, `komponen.ts` penggeser tahun dan legenda, lalu satu berkas per cerita
- `jelajah/`: pengolah data (Python). Data mentahnya di `jelajah/unduhan/`, tidak ikut git. Hasilnya di `public/jelajah/`, bernama versi
- `data/rinjani.json`: status Rinjani, diisi manual. Caranya di `docs/SUMBER-DATA.md`
- `bersama/`: tipe, pembaca BMKG, pembaca Open-Meteo dan FIRMS (`lingkungan.ts`), berita (`berita.ts`, `tempat.ts` kamus nama tempat), papan bandara (`penerbangan.ts`), ubin TomTom (`lalin.ts`), hitungan genangan (`genangan.ts` dan `genangan.json`), dan daftar kecamatan. Dipakai situs dan Worker
- `worker/`: API, arsip 30 hari, dan pencatat uji sumber (Durable Object). `pergerakan.ts` berita, laporan lokasi, papan bandara, dan jatah TomTom. `/api/hari/TANGGAL` berisi rekaman satu hari
- `halaman/`: Cloudflare Pages, meneruskan `/api` ke Worker
- `public/data/`: batas kecamatan dan daftar desa, dibuat `scripts/siapkan-wilayah.mjs` lalu `scripts/buat-batas.mjs`. Setelah itu `scripts/buat-zona.mjs` untuk `src/data/zona.json`. `landai.json` dan `bersama/genangan.json` dibuat `scripts/siapkan-genangan.mjs`, sekitar 9 menit dan 4.000 jatah Open-Meteo
- `public/citra/2024/`: ubin citra EOX zoom 7 sampai 12, dibuat `scripts/siapkan-citra.mjs`. Jalankan ulang kalau zona berubah
- `scripts/`: uji sumber, cek kontras, penyusun data wilayah, punggungan, jalan malam, titik laut kecamatan pesisir, dan ikon
- `tests/`: tes logika. `tests/layar/`: tes browser, data contohnya di `contoh.ts`, alat bersamanya di `alat.ts`
- `docs/SUMBER-DATA.md`: status, batas, dan lisensi tiap sumber
- `docs/KEPUTUSAN.md`: keputusan dan alasannya
- `docs/FASE-0.md` sampai `docs/FASE-5.md`: hasil uji tiap fase

## Aturan kerja

1. Kerjakan per fase. Di akhir fase: uji, laporkan bukti, berhenti, tunggu persetujuan.
2. Lihat respons asli sebelum menulis parser. Kalau berbeda dari dokumen, ikuti kenyataan dan catat di SUMBER-DATA.md.
3. Jangan mengarang data. Data contoh hanya di tes.
4. Jangan memakai layanan yang meminta kartu kredit. Kalau tidak ada jalan lain, berhenti dan tanya.
5. Rahasia hanya di `.env`, GitHub Secrets, atau Cloudflare Secrets.
6. Kalau satu sumber gagal, cari penggantinya. Jangan menghapus fitur diam-diam.
7. Jelaskan ke pemilik proyek dengan bahasa sederhana. Untuk akun atau key, beri langkah satu per satu.
8. Commit kecil dengan pesan jelas.

## Yang mudah salah

- BMKG menulis jam gempa dalam WIB. Pakai `DateTime` (UTC), lalu ubah ke WITA.
- BMKG: jeda minimal 1,2 detik antar permintaan.
- Prakiraan BMKG disebut "prakiraan", bukan "cuaca saat ini". FIRMS disebut "titik panas", bukan "kebakaran".
- Cache API Cloudflare tidak berfungsi di `workers.dev`. Pakai Durable Object.
- DNS di jaringan pemilik proyek membelokkan `workers.dev`. Situs publik memakai `pages.dev`.
- Medan Mapterhorn di Lombok hanya sampai zoom 12.
- MapLibre dan worker-nya memakai sekitar 414 KB dari batas 450 KB gzip. Fitur baru dimuat dengan `import()`.
- Token warna `line` hanya untuk pemisah. Batas kontrol memakai `muted`.
- Data kosong ditulis "Belum ada data", jangan "Aman".
- `cameraForBounds` ikut menghitung ruang lembar yang tersisa. Pakai `absolutePadding`.
- Di atas peta hanya ada ikon Menu, Cari, dan Setelan. Fitur baru masuk ke pop up (`#lembar`), bukan panel tetap atau panel samping.
- Pop up di tengah menutup peta yang diburamkan (`#tirai`). Kontrol yang mengubah peta memanggil `intip()`, dan cerita Jelajah memakai letak `tepi`. Tes yang memotret peta menyembunyikan `.tirai`.
- Laptop pengembang punya 7,4 GB RAM. Tes browser paling banyak dua pekerja, lebih dari itu peramban mati.
- Wrangler dev bisa kehilangan `dist/` setelah build ulang dan menjawab 404. Nyalakan ulang wrangler.
- Daftar waktu NASA bisa menyebut citra awan yang gambarnya masih kosong. `awan.ts` menolaknya, jangan dihapus.
- Ombak dan udara dari Open-Meteo adalah model, jadi ditulis "model" dan bukan "pengamatan".
- Service worker dipasang setelah peta siap. Unduhannya tidak terlihat di tes lokal, jadi ukur juga situs online.
- MapLibre tidak mengirim `originalEvent` untuk zoom lewat roda tetikus.
- `bersama/tempat.ts` dan `bersama/berita.ts` hanya untuk Worker. Mengimpornya di `src/` menyeret kamus nama tempat ke browser.
- Protokol `lalin://` tidak boleh melempar galat, karena `ubin.ts` akan menampilkan pesan peta gagal. Jawab dengan ubin kosong dan catat sebabnya.
- Jadwal penerbangan tidak boleh diubah menjadi posisi pesawat di peta.
- Lembar video tidak boleh disusun ulang saat data lain tiba, karena videonya mulai dari awal.
- `keadaan` di `data.ts` adalah yang ditampilkan dan bisa berasal dari arsip. Untuk hal yang harus tentang saat ini, pakai `keadaanKini`.
- Filter MapLibre `["==", 1, 0]` dibaca sebagai bentuk lama dan ditolak, lalu muncul pesan peta gagal.
- Tes layar mematikan service worker, karena permintaan lewat service worker tidak melewati data contoh. Hanya `luring.spec.ts` yang menyalakannya.
- Nama wadah dan bentuk kunci di `luring.ts` dan `sw.js` harus sama. Ubin TomTom tidak boleh ikut tersimpan.
- Potensi genangan bukan peringatan: tanpa warna kuning, jingga, merah, dan tanpa bilah di atas peta.
- Satu peringatan BMKG berisi bidang untuk seluruh NTB. Gambar lewat `bidangLombok`, supaya Sumbawa tidak ikut tampil.
- `satellite.js` diimpor lewat `satelit-js.ts`. Jalan masuk utamanya membawa WASM dan menggagalkan build.
- Lapisan dan sumber peta milik cerita dipasang lewat `Papan`, supaya semuanya terlepas saat cerita ditutup.
- Folder `public/jelajah/` jangan diubah dengan tangan. Tes membandingkan isinya dengan sidik di manifest.
- Dua langkah `siapkan.py` jangan dijalankan bersamaan, karena keduanya menulis manifest.
- Tes mode luring memakai Worker sungguhan. Kalau `/api/prakiraan` masih kosong, panggil `/__scheduled?cron=*/15+*+*+*+*` tiga kali dulu.
- Kedalaman gempa tepat 10 km adalah angka bawaan USGS, jadi ditulis tidak pasti.
- Peta karang diunduh manual oleh pemilik proyek. Jangan membuat pengunduhnya.
- Cloudflare mengalihkan `/sumber.html` ke `/sumber`. Tautan dan service worker harus memakai `/sumber`.
