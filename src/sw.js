const VERSI = "__VERSI__";
const BERKAS = __BERKAS__;
const KERANGKA = `kerangka-${VERSI}`;
const DATA = "data-terakhir";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(KERANGKA).then((c) => c.addAll(BERKAS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nama) => Promise.all(nama.filter((n) => n !== KERANGKA && n !== DATA).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function jaringanDulu(permintaan, wadah, kunci = permintaan) {
  const simpanan = await caches.open(wadah);
  try {
    const respons = await fetch(permintaan);
    if (respons.ok) await simpanan.put(kunci, respons.clone());
    return respons;
  } catch (galat) {
    const lama = await simpanan.match(kunci);
    if (lama) return lama;
    throw galat;
  }
}

// Ubin peta dan data langsung BMKG sengaja dibiarkan lewat, hanya milik situs ini yang disimpan.
self.addEventListener("fetch", (e) => {
  const alamat = new URL(e.request.url);
  if (e.request.method !== "GET" || alamat.origin !== location.origin) return;
  if (alamat.pathname.startsWith("/api/")) {
    if (alamat.pathname !== "/api/uji") e.respondWith(jaringanDulu(e.request, DATA));
  } else if (e.request.mode === "navigate") {
    const kunci = alamat.pathname.startsWith("/sumber") ? "/sumber" : "/";
    e.respondWith(jaringanDulu(e.request, KERANGKA, kunci));
  } else {
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then((ada) => ada ?? fetch(e.request)));
  }
});
