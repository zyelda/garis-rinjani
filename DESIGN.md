---
version: alpha
name: Garis Rinjani
description: Peta hidup Pulau Lombok yang digerakkan matahari, cuaca, dan kejadian nyata.
colors:
  day:
    surface: "#E9ECE7"
    surface-raised: "#F6F7F3"
    ink: "#14231F"
    muted: "#4F5F59"
    line: "#B9C2BB"
    accent: "#1B6470"
    on-accent: "#F6F7F3"
    waspada: "#7A5400"
    siaga: "#9A3F00"
    awas: "#A32018"
  night:
    surface: "#101B1A"
    surface-raised: "#1A2826"
    ink: "#DDE5DF"
    muted: "#9AABA4"
    line: "#34443F"
    accent: "#7CC4C9"
    on-accent: "#101B1A"
    waspada: "#F2C14E"
    siaga: "#F58A3C"
    awas: "#FF6B57"
typography:
  place:
    fontFamily: Archivo
    fontSize: 24px
    fontWeight: 650
    lineHeight: 1.15
    fontVariation: '"wdth" 112'
  reading:
    fontFamily: Archivo
    fontSize: 32px
    fontWeight: 500
    lineHeight: 1
    fontFeature: '"tnum" 1'
    fontVariation: '"wdth" 88'
  body:
    fontFamily: Archivo
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Archivo
    fontSize: 14px
    fontWeight: 550
    lineHeight: 1.3
  meta:
    fontFamily: Archivo
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: '"tnum" 1'
rounded:
  none: 0px
  control: 8px
  sheet: 14px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 20px
  xl: 32px
  touch: 48px
motion:
  tap:
    duration: 120ms
    timingFunction: ease-out
  sheet:
    duration: 220ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  light:
    duration: 900ms
    timingFunction: linear
components:
  sheet-day:
    backgroundColor: "{colors.day.surface}"
    textColor: "{colors.day.ink}"
    rounded: "{rounded.sheet}"
    padding: "{spacing.lg}"
  sheet-night:
    backgroundColor: "{colors.night.surface}"
    textColor: "{colors.night.ink}"
    rounded: "{rounded.sheet}"
    padding: "{spacing.lg}"
  action-day:
    backgroundColor: "{colors.day.accent}"
    textColor: "{colors.day.on-accent}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "{spacing.touch}"
  action-night:
    backgroundColor: "{colors.night.accent}"
    textColor: "{colors.night.on-accent}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "{spacing.touch}"
---

# Garis Rinjani

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2

## Overview

Pulau adalah tokoh utamanya. Antarmuka adalah alat baca di tepi peta, seperti legenda pada peta lapangan yang dipakai orang sebelum melaut atau mendaki. Kepribadiannya tenang, teliti, lokal, dan jujur soal apa yang tidak diketahui.

Motif identitas: Garis Rinjani. Kontrol waktu di bawah layar berbentuk penampang ketinggian asli Lombok dari barat ke timur, dihitung dari data elevasi. Sumbu datarnya adalah 24 jam. Matahari atau bulan bergerak di atas punggungan mengikuti ketinggian sebenarnya, dan pengguna menggesernya untuk menjelajah waktu. Kejadian muncul sebagai goresan pada jamnya. Hari lain dipilih di bawahnya: masa lalu berisi rekaman, garisnya putus di jam yang tidak terekam, dan hari esok seluruhnya bergaris prakiraan. Bentuk ini khas Lombok dan sekaligus berfungsi. Pakai hanya sebagai kontrol waktu dan ikon aplikasi, jangan disebar sebagai hiasan.

Yang harus terasa: membuka jendela ke pulau yang sedang hidup.
Yang harus dihindari: ruang kendali militer, dasbor kripto, brosur wisata.

## Colors

Warna netral diambil dari batu apung dan pasir vulkanik. Satu aksen, Segara, diambil dari air Danau Segara Anak.

Aturan utama: warna hangat hanya milik bahaya dan cahaya. Kuning, jingga, dan merah dipakai untuk tingkat bahaya, titik panas, matahari, dan lampu malam. Tombol, tautan, dan pilihan aktif selalu memakai Segara. Dengan begitu, warna hangat selalu berarti. Satu pengecualian: garis jalan yang padat dan macet memakai kuning dan merah yang sama, karena keduanya hambatan nyata. Jalan lancar berwarna Segara muda dan jalan ramai krem, dan garisnya makin tebal saat makin tersendat. Potensi genangan memakai tiga tingkat biru dan namanya selalu ditulis, supaya tidak terbaca sebagai peringatan resmi.

Bahaya selalu disertai kata dan bentuk ikon, tidak pernah warna saja. Tema mengikuti matahari di Lombok, dengan pilihan Otomatis, Terang, dan Gelap. Teks minimal 4.5:1, batas kontrol minimal 3:1. Verifikasi dengan skrip, jangan dikira-kira.

## Typography

Satu keluarga variabel, Archivo, disimpan sendiri dan dipotong ke karakter Latin. Alasannya: sumbu lebarnya memberi dua suara dari satu berkas ringan. Nama tempat lebih lebar, angka pengukuran lebih rapat. Angka memakai lebar tetap supaya tidak bergeser saat diperbarui.

Huruf kalimat biasa di semua tempat. Tidak ada kapital semua dengan jarak huruf renggang, dan tidak ada monospace sebagai gaya. Ukuran terkecil 13px.

## Layout

HP dirancang lebih dulu, 360px ke atas. Peta memenuhi layar, dan yang menetap di atasnya hanya:

1. Kanan atas: satu baris berisi tiga ikon, yaitu Menu, Cari, dan Setelan.
2. Kanan bawah: satu baris atribusi yang bisa dibuka.

Yang lain muncul hanya saat dibutuhkan: peringatan aktif dan gempa baru di bawah ikon, tombol kembali ke jam sekarang saat peta menampilkan jam lain, dan satu baris jam citra di atas atribusi saat awan atau cahaya malam tampak.

Empat mode, tiga tampilan peta (Satelit, Klasik, Lalu lintas), Garis Rinjani, ringkasan data, dan empat cerita Jelajah ada di Menu. Semuanya, termasuk detail tempat, muncul pada satu pop up di tengah layar, dan hilang seluruhnya saat ditutup. Tidak boleh ada dua pop up bertumpuk.

Pop up berdiri di tengah, di atas peta yang diburamkan dan diredupkan, supaya isinya lapang dan perhatian tidak terbagi. Ikon, peringatan, dan atribusi tetap tajam dan tidak pernah tertutup. Di HP tegak lebarnya selebar layar dikurangi tepi 8px, tingginya paling banyak 76 persen layar. Di layar lebar lebarnya 672px. Di HP mendatar ia berdiri di samping ikon dengan sisi kiri yang disisakan sama lebar. Pop up ditutup lewat ikonnya sendiri, tombol Tutup, Escape, tombol Kembali HP, atau ketukan di luar kotaknya.

Dua hal menjaga peta tetap berguna. Buramnya terangkat sebentar saat jam, mode, tampilan, atau letak peta diubah dari pop up. Detail yang punya letak punya tombol "Lihat di peta", yang menutup pop up dan membiarkan kamera di tempat itu.

Cerita Jelajah pengecualian: pop up-nya di tepi dan petanya tidak diburamkan, karena isi ceritanya adalah peta itu sendiri. Lebarnya 384px di layar lebar dan setinggi setengah layar di HP.

Hanya Pulau Lombok dan gili-gilinya yang digambar. Laut di sekitarnya polos.

Selama cerita Jelajah terbuka, hanya data ceritanya yang tampil. Cahayanya tidak mengikuti jam: peta diredupkan di belakang data, dan memakai cahaya siang untuk citra dan bangunan. Isinya bukan tentang jam ini, dan data harus sama terbacanya siang maupun malam.

Kartu kecamatan disusun seperti catatan lapangan: satu bacaan utama besar, lalu baris-baris berpembatas tipis. Bukan kisi kotak statistik seragam. Bacaan utama mengikuti mode: suhu pada Harian, peringatan pada Bencana, ombak pada Wisata pesisir.

Hormati safe area. Semua sasaran sentuh minimal 48px.

## Elevation & Depth

Kedalaman datang dari medan peta, bukan dari antarmuka. Panel berwarna padat, tanpa kaca buram, supaya teksnya terbaca di luar ruangan. Satu-satunya blur adalah peta di belakang pop up, atas permintaan pemilik proyek, untuk memisahkan yang dibaca dari latarnya. Pada setelan kurangi transparansi, blur diganti peredup yang lebih pekat. Pemisah berupa garis 1px. Satu bayangan lembut hanya untuk pop up, karena hanya ia yang mengambang di atas peta.

## Shapes

Kontrol bersudut 8px. Pop up dan baris ikon bersudut 14px, karena keduanya mengambang dan harus terlihat sepasang. Tidak ada kapsul. Lingkaran hanya untuk matahari, bulan, dan episentrum. Pesawat, titik panas, gempa, dan berita punya siluet berbeda supaya terbaca tanpa warna: pesawat dilihat dari atas dan menghadap arah terbangnya, bandara berupa menara, dan berita berupa selembar kertas. Ikon digambar satu gaya, garis 1.75px. Tiga ikon utama tanpa teks atas permintaan pemilik proyek, jadi masing-masing wajib punya nama untuk pembaca layar dan keterangan saat ditunjuk tetikus. Bentuknya lembut dan sederhana: garis menu dengan baris terakhir pendek, kaca pembesar bergagang pendek, dan roda gigi enam lekuk. Ikon yang aktif berlatar Segara dan berubah menjadi silang.

## Motion & Micro-interaction

Gerak hanya terjadi bila ada yang berubah di dunia nyata atau pengguna menyentuh sesuatu. Cahaya bergeser halus saat waktu diubah. Gempa baru menyebar tiga gelombang lalu diam. Pesawat meluncur di antara dua posisi yang tercatat, paling lama 60 detik, lalu diam, memudar, dan ditulis "posisi terakhir". Awan maju per citra. Hujan turun hanya saat prakiraan titik yang dilihat memang hujan. Hujan dan pesawat adalah dua gerak yang berlangsung lama, jadi keduanya bisa dimatikan di Setelan. Tahun di Jelajah hanya berjalan setelah tombol Putar ditekan, berhenti di tahun terakhir, dan bisa dijeda.

Gerak kecil dan alasannya. Semuanya sekali jalan dan paling lama 450ms:

| Gerak | Alasan |
|---|---|
| Pop up tumbuh dari tombol atau titik peta yang disentuh | memperlihatkan dari mana asalnya |
| Ikon berubah menjadi silang | memberi tahu bahwa tekanan berikutnya menutup |
| Isi masuk dari kanan, atau dari kiri saat mundur | memperlihatkan tingkatnya, searah tombol Kembali |
| Garis penanda mode bergeser ke mode baru | menunjukkan apa yang berganti |
| Batas kecamatan mulai tebal lalu mengecil | membuat kecamatan terpilih langsung ketemu di peta |
| Peringatan dan gempa baru turun ke tempatnya | menarik mata sekali ke hal yang baru terjadi |
| Garis jam menebal selama digeser | letaknya tetap terbaca di balik ibu jari |
| Ikon mengecil saat ditekan | menjawab sentuhan |

Tidak ada layar pembuka, animasi masuk serentak, denyut tanpa henti, atau kamera berputar sendiri. Pada reduced motion, semua menjadi perubahan langsung dan hujan dimatikan.

## Voice & Content Strategy

Bahasa Indonesia sehari-hari, singkat, dan spesifik. Sebut tempat, angka, dan jam. Contoh:

- "Prakiraan hujan ringan di Sembalun, 15.00 WITA"
- "Data pesawat terakhir 14.32 WITA"
- "Belum ada data kualitas udara untuk titik ini"
- "Posisi berita ini perkiraan, dicocokkan dari nama kecamatan"

Tombol menyebut hasilnya: "Lihat di MAGMA Indonesia", "Laporkan lokasi salah". Tidak ada kata pemasaran, seruan, emoji, em dash, atau kalimat menenangkan tanpa dasar.

## Components

- Garis Rinjani: bisa digeser, dioperasikan dengan panah keyboard, dan punya tombol "Sekarang". Bagian prakiraan digambar berbeda dari masa lalu. Rentang tanpa arsip terlihat terputus.
- Baris data: nama, nilai, satuan, sumber, waktu.
- Status data: teks "terbaru", "terlambat", atau "gagal" dengan bentuk berbeda.
- Peringatan: tingkat, wilayah, masa berlaku, tautan resmi. Tidak bisa tertutup panel lain.
- Pemilih mode: empat label teks. Aktif ditandai garis tebal dan aksen. Pemilih tampilan peta dan bagian cerita memakai bentuk yang sama.
- Penggeser tahun: garis lurus dengan satu batang per tahun atau hari, jarum aksen, dan tombol Putar atau Jeda. Tinggi batang selalu punya arti yang ditulis di bawahnya. Garis bergelombang Garis Rinjani tetap khusus untuk 24 jam.
- Pembanding citra: dua tanggal digabung di peta dengan satu garis batas. Tanggalnya tertulis di kedua sisi garis dan di kepala lembar. Digeser dari lembar, juga dengan panah keyboard.
- Legenda cerita: satu baris warna dengan satuannya, atau daftar kecil bila kelasnya punya nama. Sumber dan keterbatasan ada di bagian Asal data tiap cerita.
- Warna cerita: penduduk, pertumbuhan, dan suhu laut memakai satu warna Segara dari gelap ke terang. Hutan memakai tinta netral. Gempa, longsor, dan tekanan panas boleh hangat. Ingatan 2018 dibuka dengan satu kalimat, tanpa suara, tanpa guncangan, dan tidak berputar sendiri.
- Fokus keyboard: garis luar 3px aksen dengan jarak 2px.
- Memuat: teks yang menyebut data apa yang diambil. Tanpa kerangka abu-abu berkilau.

## Do's and Don'ts

Lakukan:
- Biarkan pulau menjadi bagian paling hidup di layar.
- Tampilkan umur data di dekat angkanya.
- Uji di bawah sinar matahari dan di ruangan gelap.

Jangan:
- Memakai gradasi ungu, neon, cahaya pendar, atau kisi latar sebagai hiasan.
- Menempelkan motif tenun Sasak sebagai ornamen tanpa konteks dan izin.
- Memakai titik hijau berkedip bertuliskan LIVE.
- Menulis "realtime" untuk data prakiraan atau harian.
- Menutupi Rinjani dengan panel pada tampilan awal.
