# Garis Rinjani

Peta web 3D Pulau Lombok yang mengikuti waktu dan cuaca nyata. Nonkomersial, tanpa server sendiri, tanpa kartu kredit.
Bahasa antarmuka Indonesia. Semua waktu ditampilkan dalam WITA.

Untuk pekerjaan UI, baca DESIGN.md untuk arah, lalu jalankan /antislop sebagai filter.
Mode antislop: DURING. Setelah Fase 4: AFTER.

## Perintah

- `npm run dev`: situs saja, bisa dibuka dari HP di Wi-Fi yang sama
- `npx wrangler dev --port 8787 --test-scheduled`: situs hasil build beserta Worker
- `npm test`: tes logika (Vitest)
- `npm run uji:layar`: tes browser (Playwright), butuh wrangler dev di port 8787
- `npm run typecheck`, `npm run build`
- `npm run cek:kontras`: rasio kontras token DESIGN.md
- `npm run uji:sumber`: panggil semua sumber data, hasil di `laporan/`
- `npm run deploy`: build lalu kirim ke Cloudflare

## Struktur

- `src/`: aplikasi. `main.ts` merangkai, `peta.ts` MapLibre, `matahari.ts` cahaya, `ubin.ts` coba ulang, `kualitas.ts` dan `fps.ts` kelancaran
- `worker/`: API perantara dan pencatat uji sumber (Durable Object)
- `scripts/`: uji sumber dan cek kontras
- `tests/`: tes logika. `tests/layar/`: tes browser
- `docs/SUMBER-DATA.md`: status, batas, dan lisensi tiap sumber
- `docs/KEPUTUSAN.md`: keputusan dan alasannya
- `docs/FASE-0.md`: hasil uji kelayakan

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
