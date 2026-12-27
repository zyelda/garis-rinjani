const VERSI = "__VERSI__";
const BERKAS = __BERKAS__;
const KERANGKA = `kerangka-${VERSI}`;
const DATA = "data-terakhir";

self.addEventListener("install", (e) => {
  // Satu berkas yang belum tersebar di server menggagalkan pemasangan, lalu browser mencobanya lagi di kunjungan berikutnya.
  // "no-cache" menanyakan versi terbaru ke server, tetapi tidak mengunduh ulang berkas yang masih sama.
  const segar = BERKAS.map((b) => new Request(b, { cache: "no-cache" }));
  e.waitUntil(caches.open(KERANGKA).then((c) => c.addAll(segar)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nama) => Promise.all(nama.filter((n) => n !== KERANGKA && n !== DATA).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const SABAR_MS = 4000;

// Di sinyal lemah, simpanan dipakai setelah 4 detik. Jawaban yang datang belakangan tetap disimpan untuk kunjungan berikutnya.
async function jaringanDulu(permintaan, wadah, kunci = permintaan) {
  const simpanan = await caches.open(wadah);
  const lama = await simpanan.match(kunci, { ignoreVary: true });
  const baru = fetch(permintaan).then(async (respons) => {
    if (respons.ok) await simpanan.put(kunci, respons.clone());
    return respons;
  });
  if (!lama) return baru;
  const batas = new Promise((selesai) => setTimeout(selesai, SABAR_MS, lama));
  return Promise.race([baru.catch(() => lama), batas]);
}

// Ubin peta dan data langsung BMKG sengaja dibiarkan lewat, hanya milik situs ini yang disimpan.
self.addEventListener("fetch", (e) => {
  const alamat = new URL(e.request.url);
  if (e.request.method !== "GET" || alamat.origin !== location.origin || alamat.pathname.startsWith("/citra/")) return;
  if (alamat.pathname.startsWith("/api/")) {
    // Ubin lalu lintas hanya berlaku semenit, dan TomTom tidak mengizinkannya disimpan lebih lama.
    if (alamat.pathname !== "/api/uji" && !alamat.pathname.startsWith("/api/lalin")) e.respondWith(jaringanDulu(e.request, DATA));
  } else if (e.request.mode === "navigate") {
    const kunci = alamat.pathname.startsWith("/sumber") ? "/sumber" : "/";
    e.respondWith(jaringanDulu(e.request, KERANGKA, kunci));
  } else {
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then((ada) => ada ?? fetch(e.request)));
  }
});
