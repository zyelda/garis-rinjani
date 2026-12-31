# Garis Rinjani

Peta web 3D Pulau Lombok yang mengikuti waktu dan cuaca nyata. Antarmukanya berbahasa Indonesia, dan semua waktu ditampilkan dalam WITA.

**Situs:** https://garis-rinjani.pages.dev

## Isi peta

- Cuaca, gempa, dan peringatan dini dari BMKG
- Ombak, angin, kualitas udara, dan titik panas
- Awan dan cahaya malam dari citra satelit NASA
- Berita daerah, papan jadwal Bandara Lombok, dan lalu lintas
- Rekaman hari sebelumnya, disimpan 30 hari
- Jelajah: gempa 2018, kepadatan penduduk, dan tutupan pohon yang hilang

## Batasan

- Potensi genangan adalah hasil hitungan yang belum dicocokkan dengan kejadian nyata. Peta tidak menampilkannya sebagai peringatan. Untuk keputusan keselamatan, ikuti BMKG dan BPBD.
- Belum ada penerima ADS-B yang menjangkau Lombok, jadi posisi pesawat sering kosong. Jadwal bandara tidak pernah diubah menjadi titik di peta.
- Kualitas udara hanya tersedia untuk empat wilayah besar, karena modelnya memberi satu angka per kotak sekitar 45 km.

## Menjalankan di komputer

CI proyek ini memakai Node.js 24.

```bash
npm install
cp .env.example .env   # isi key yang diperlukan
npm run dev            # situs saja
```

Untuk menjalankan situs beserta Worker:

```bash
npm run build
npx wrangler dev --port 8787 --test-scheduled
```

## Pengujian

```bash
npm test               # tes logika, Vitest
npm run uji:layar      # tes browser, Playwright; perlu wrangler dev di port 8787
npm run typecheck
npm run cek:kontras    # rasio kontras warna
```

## Cara kerja

Situsnya ditulis dengan TypeScript dan MapLibre tanpa framework UI, lalu disajikan lewat Cloudflare Pages. Browser mengambil gempa dan peringatan langsung dari BMKG. Cloudflare Worker mengumpulkan data lain secara berkala dan menyimpannya di Durable Object. Key layanan pihak ketiga hanya ada di server.

Alasan tiap keputusan ada di [docs/KEPUTUSAN.md](docs/KEPUTUSAN.md), dan arah desainnya di [DESIGN.md](DESIGN.md).

## Sumber data dan lisensinya

Proyek ini nonkomersial. Sebagian sumbernya membatasi pemakaian komersial, termasuk citra EOX (CC BY-NC-SA 4.0). Daftar lengkap sumber, batas pemakaian, dan atribusinya ada di [docs/SUMBER-DATA.md](docs/SUMBER-DATA.md).
