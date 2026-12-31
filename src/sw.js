const VERSI = "__VERSI__";
const BERKAS = __BERKAS__;
const KERANGKA = `kerangka-${VERSI}`;
const DATA = "data-terakhir";
// Disimpan pengunjung lewat Setelan, diisi oleh luring.ts.
const PETA = "peta-tersimpan";
// Ubin yang pernah tampil, supaya peta tetap terbuka tanpa sinyal walau belum pernah disimpan.
const DILIHAT = "peta-dilihat";
const DILIHAT_MAKS = 600;
const PANGKAS_TIAP = 100;
const ARSIP_MS = 30 * 24 * 60 * 60 * 1000;
const DATA_AWAL = ["prakiraan", "peringatan", "gempa", "laut", "udara", "panas", "berita", "penerbangan", "arsip"].map((n) => `/api/${n}`);

// Data kunjungan pertama diambil halaman sebelum berkas ini bekerja. Tanpa ini, yang tersimpan hanya petanya.
async function simpanDataAwal() {
  const wadah = await caches.open(DATA);
  if ((await wadah.keys()).length) return;
  await Promise.all(DATA_AWAL.map((a) => wadah.add(a).catch(() => {})));
}

self.addEventListener("install", (e) => {
  // Satu berkas yang belum tersebar di server menggagalkan pemasangan, lalu browser mencobanya lagi di kunjungan berikutnya.
  // "no-cache" menanyakan versi terbaru ke server, tetapi tidak mengunduh ulang berkas yang masih sama.
  const segar = BERKAS.map((b) => new Request(b, { cache: "no-cache" }));
  e.waitUntil(Promise.all([caches.open(KERANGKA).then((c) => c.addAll(segar)), simpanDataAwal()]).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nama) => Promise.all(nama.filter((n) => ![KERANGKA, DATA, PETA, DILIHAT].includes(n)).map((n) => caches.delete(n))))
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

const ASAL_PETA = ["https://tiles.openfreemap.org", "https://tiles.mapterhorn.com", "https://tiles.maps.eox.at"];
// OpenFreeMap menulis tanggal data di alamat ubinnya. Tanggal itu dibuang, supaya simpanan tetap cocok setelah datanya diperbarui.
const kunciPeta = (alamat) => alamat.origin + alamat.pathname.replace(/^\/planet\/[^/]+_pt\//, "/planet/");

let ditambah = 0;
async function simpanDilihat(wadah, kunci, respons) {
  await wadah.put(kunci, respons);
  if (++ditambah % PANGKAS_TIAP) return;
  const semua = await wadah.keys();
  await Promise.all(semua.slice(0, Math.max(0, semua.length - DILIHAT_MAKS)).map((k) => wadah.delete(k)));
}

async function ubinPeta(e, kunci) {
  // Daftar ubin selalu ditanyakan dulu, karena alamat di dalamnya berganti tiap minggu.
  const daftarUbin = kunci.endsWith("/planet");
  const tersimpan = await caches.open(PETA).then((c) => c.match(kunci));
  if (tersimpan && !daftarUbin) return tersimpan;
  const wadah = await caches.open(DILIHAT);
  const lama = tersimpan ?? (await wadah.match(kunci, { ignoreVary: true }));
  const baru = fetch(e.request).then((respons) => {
    if (respons.ok && (!lama || daftarUbin)) e.waitUntil(simpanDilihat(wadah, kunci, respons.clone()).catch(() => {}));
    return respons.ok ? respons : (lama ?? respons);
  });
  if (!lama) return baru;
  return Promise.race([baru.catch(() => lama), new Promise((selesai) => setTimeout(selesai, SABAR_MS, lama))]);
}

// Rekaman hari yang sudah keluar dari arsip 30 hari ikut dihapus dari perangkat.
async function pangkasArsip() {
  const wadah = await caches.open(DATA);
  for (const k of await wadah.keys()) {
    const hari = k.url.split("/api/hari/")[1];
    if (hari && Date.now() - Date.parse(hari) > ARSIP_MS) await wadah.delete(k);
  }
}

// Data langsung BMKG, NASA, dan ubin TomTom sengaja dibiarkan lewat.
self.addEventListener("fetch", (e) => {
  const alamat = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const milikSendiri = alamat.origin === location.origin;
  // Berkas Jelajah punya nama versi, jadi yang pernah dibuka aman dipakai lagi tanpa sinyal.
  if (ASAL_PETA.includes(alamat.origin) || (milikSendiri && /^\/(citra\/|jelajah\/[a-z]+\/)/.test(alamat.pathname))) {
    if (e.request.cache !== "force-cache") e.respondWith(ubinPeta(e, kunciPeta(alamat)));
    return;
  }
  if (!milikSendiri) return;
  if (alamat.pathname.startsWith("/api/")) {
    if (alamat.pathname.startsWith("/api/hari/")) e.waitUntil(pangkasArsip());
    // Ubin lalu lintas dan citra dekat berasal dari TomTom, yang tidak mengizinkannya disimpan.
    if (alamat.pathname !== "/api/uji" && !/^\/api\/(lalin|citra)/.test(alamat.pathname)) e.respondWith(jaringanDulu(e.request, DATA));
  } else if (alamat.pathname === "/jelajah/manifest.json") {
    e.respondWith(jaringanDulu(e.request, DATA));
  } else if (e.request.mode === "navigate") {
    const kunci = alamat.pathname.startsWith("/sumber") ? "/sumber" : "/";
    e.respondWith(jaringanDulu(e.request, KERANGKA, kunci));
  } else {
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then((ada) => ada ?? fetch(e.request)));
  }
});
