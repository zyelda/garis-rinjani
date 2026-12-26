import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";

const { TOMTOM_KEY, FIRMS_MAP_KEY, GITHUB_STEP_SUMMARY } = process.env;
const AGEN = "peta-nonkomersial/0.1";
const JEDA_BMKG_MS = 1300;
const BATAS_TUNGGU_MS = 20_000;

const menitSejak = (tanggal) => {
  const selisih = (Date.now() - new Date(tanggal).getTime()) / 60_000;
  return Number.isFinite(selisih) ? Math.round(selisih) : null;
};
const json = (isi) => JSON.parse(isi.toString("utf8"));
const teks = (isi) => isi.toString("utf8");

function ubin(bujur, lintang, z) {
  const n = 2 ** z;
  const r = (lintang * Math.PI) / 180;
  return {
    z,
    x: Math.floor(((bujur + 180) / 360) * n),
    y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n),
  };
}
const RINJANI = [116.457, -8.411];
const MATARAM = [116.1165, -8.5833];
const PRAYA = [116.27, -8.705];

const gambar = (isi) => {
  if (isi.length < 100) throw new Error("berkas gambar kosong");
  return { isi: `${Math.round(isi.length / 1024)} KB` };
};
const rss = (isi) => {
  const badan = teks(isi);
  const jumlah = badan.split("<item>").length - 1;
  if (!jumlah) throw new Error("tidak ada berita");
  return { isi: `${jumlah} berita`, umur: menitSejak(badan.match(/<item>[\s\S]*?<pubDate>([^<]+)/)?.[1]) };
};
const pesawat = (isi) => {
  const badan = json(isi);
  const daftar = badan.ac ?? badan.states ?? [];
  return { isi: `${daftar.length} pesawat` };
};
const cuaca = (isi) => {
  const badan = json(isi);
  const jam = badan.data[0].cuaca.flat();
  return { isi: `${badan.lokasi.desa}, ${jam.length} langkah waktu`, umur: menitSejak(`${jam[0].analysis_date}Z`) };
};
const domainGibs = (isi) => {
  const akhir = [...teks(isi).matchAll(/\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\dZ)?(?=\/P)/g)].map((m) => m[0]).sort().at(-1);
  if (!akhir) throw new Error("tidak ada waktu tersedia");
  return { isi: `terakhir ${akhir}`, umur: menitSejak(akhir) };
};
const openMeteo = (kunci) => (isi) => {
  const badan = json(isi);
  const nilai = badan.current?.[kunci] ?? badan.daily?.[kunci]?.[0];
  if (nilai === undefined || nilai === null) throw new Error(`${kunci} kosong`);
  return { isi: `${kunci} ${nilai}`, umur: badan.current ? menitSejak(`${badan.current.time}Z`) : null };
};

const dem = ubin(...RINJANI, 12);
const citra = ubin(...RINJANI, 14);
const gibs = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0";
const hariIni = new Date().toISOString().slice(0, 10);
const kemarin = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
const antara = (nama) => `https://mataram.antaranews.com/rss/${nama}.xml`;
const lalin = ([bujur, lintang]) => {
  const t = ubin(bujur, lintang, 12);
  return `https://api.tomtom.com/traffic/map/4/tile/flow/relative0/${t.z}/${t.x}/${t.y}.png?key=${TOMTOM_KEY}`;
};

const SUMBER = [
  ["Medan Mapterhorn z12", `https://tiles.mapterhorn.com/${dem.z}/${dem.x}/${dem.y}.webp`, gambar],
  ["Citra EOX z14", `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/${citra.z}/${citra.y}/${citra.x}.jpg`, gambar],
  ["Jalan OpenFreeMap", "https://tiles.openfreemap.org/planet", (isi) => ({ isi: `zoom maks ${json(isi).maxzoom}` })],
  ["BMKG gempa", "https://www.bmkg.go.id/publik/gempa", (isi) => {
    const g = json(isi).Infogempa.gempa;
    return { isi: `M${g.Magnitude}, ${g.Jam}`, umur: menitSejak(g.DateTime) };
  }],
  ["BMKG gempa dirasakan", "https://www.bmkg.go.id/publik/gempa/dirasakan", (isi) => ({ isi: `${json(isi).Infogempa.gempa.length} gempa` })],
  ["BMKG peringatan dini", "https://www.bmkg.go.id/alerts/nowcast/id", (isi) => ({ isi: `${teks(isi).split("<item>").length - 1} peringatan nasional` })],
  ["BMKG cuaca Mataram", "https://www.bmkg.go.id/publik/cuaca/52.71.02.1001", cuaca],
  ["BMKG cuaca Lombok Utara", "https://www.bmkg.go.id/publik/cuaca/52.08.01.2001", cuaca],
  ["Awan Himawari", `${gibs}/Himawari_AHI_Band13_Clean_Infrared/default/GoogleMapsCompatible_Level6/all/${kemarin}--${hariIni}T23:59:59Z.xml`, domainGibs],
  ["Cahaya malam NOAA-20", `${gibs}/VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance/default/GoogleMapsCompatible_Level8/all/${kemarin}--${hariIni}.xml`, domainGibs],
  ["Ombak Open-Meteo", "https://marine-api.open-meteo.com/v1/marine?latitude=-8.95&longitude=116.3&current=wave_height", openMeteo("wave_height")],
  ["Udara Open-Meteo", "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=-8.58&longitude=116.1&current=pm2_5", openMeteo("pm2_5")],
  ["Debit sungai Open-Meteo", "https://flood-api.open-meteo.com/v1/flood?latitude=-8.58&longitude=116.1&daily=river_discharge&forecast_days=3", openMeteo("river_discharge")],
  ["Pesawat adsb.fi", "https://opendata.adsb.fi/api/v3/lat/-8.65/lon/116.32/dist/60", pesawat],
  ["Pesawat adsb.lol", "https://api.adsb.lol/v2/point/-8.65/116.32/60", pesawat],
  ["Pesawat OpenSky", "https://opensky-network.org/api/states/all?lamin=-9.65&lomin=115.31&lamax=-7.65&lomax=117.33", pesawat],
  ["Berita ANTARA NTB", antara("kabar-ntb"), rss],
  ["Berita ANTARA terkini", antara("terkini"), rss],
  ["Berita Lombok Barat", antara("kabar-ntb-lombok-barat"), rss],
  ["Berita Lombok Tengah", antara("kabar-ntb-lombok-tengah"), rss],
  ["Berita Lombok Timur", antara("kabar-ntb-lombok-timur"), rss],
  ["Berita Lombok Utara", antara("kabar-ntb-lombok-utara"), rss],
  ["Lalu lintas Mataram", TOMTOM_KEY ? lalin(MATARAM) : null, gambar],
  ["Lalu lintas Praya", TOMTOM_KEY ? lalin(PRAYA) : null, gambar],
  ["Titik panas FIRMS", FIRMS_MAP_KEY
    ? `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${FIRMS_MAP_KEY}/VIIRS_NOAA20_NRT/115.80,-8.97,116.75,-8.20/2`
    : null, (isi) => {
    const baris = teks(isi).trim().split("\n");
    if (!baris[0].startsWith("latitude")) throw new Error(baris[0].slice(0, 80));
    return { isi: `${baris.length - 1} titik dalam 2 hari` };
  }],
].map(([nama, url, periksa]) => ({ nama, url, periksa }));

async function uji({ nama, url, periksa }) {
  if (!url) return { nama, hasil: "BELUM DIUJI", kode: "", ms: "", cors: "", isi: "perlu key", umur: null };
  const mulai = performance.now();
  try {
    const respons = await fetch(url, {
      headers: { "User-Agent": AGEN, Origin: "https://contoh.example" },
      signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
    });
    const isi = Buffer.from(await respons.arrayBuffer());
    const izin = respons.headers.get("access-control-allow-origin");
    const dasar = {
      nama,
      kode: respons.status,
      ms: Math.round(performance.now() - mulai),
      cors: izin === "*" || izin === "https://contoh.example" ? "ya" : "tidak",
    };
    if (!respons.ok) return { ...dasar, hasil: "GAGAL", isi: `HTTP ${respons.status}`, umur: null };
    try {
      return { ...dasar, hasil: "LULUS", umur: null, ...periksa(isi) };
    } catch (galat) {
      return { ...dasar, hasil: "GAGAL", isi: String(galat.message).slice(0, 100), umur: null };
    }
  } catch (galat) {
    return { nama, hasil: "GAGAL", kode: 0, ms: Math.round(performance.now() - mulai), cors: "", isi: String(galat.cause?.code ?? galat.name), umur: null };
  }
}

const perHost = Map.groupBy(SUMBER, (s) => (s.url ? new URL(s.url).host : s.nama));
const hasil = (
  await Promise.all(
    [...perHost].map(async ([host, daftar]) => {
      const keluaran = [];
      for (const [i, sumber] of daftar.entries()) {
        if (i) await new Promise((lanjut) => setTimeout(lanjut, host.endsWith("bmkg.go.id") ? JEDA_BMKG_MS : 1000));
        keluaran.push(await uji(sumber));
      }
      return keluaran;
    }),
  )
).flat();

const urutan = new Map(SUMBER.map((s, i) => [s.nama, i]));
hasil.sort((a, b) => urutan.get(a.nama) - urutan.get(b.nama));

const waktu = new Date().toISOString();
const tabel = [
  `Diuji ${waktu} dari ${process.env.GITHUB_ACTIONS ? "GitHub Actions" : "komputer lokal"}`,
  "",
  "| Sumber | Hasil | Kode | ms | Bisa dari browser | Isi | Umur data (menit) |",
  "|---|---|---|---|---|---|---|",
  ...hasil.map((h) => `| ${h.nama} | ${h.hasil} | ${h.kode} | ${h.ms} | ${h.cors} | ${h.isi} | ${h.umur ?? ""} |`),
  "",
].join("\n");

console.log(tabel);
mkdirSync("laporan", { recursive: true });
writeFileSync(`laporan/uji-sumber-${waktu.replaceAll(":", "")}.json`, JSON.stringify({ waktu, hasil }, null, 2));
if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, tabel);

// Anotasi bisa dibaca lewat API publik GitHub, sedangkan log dan ringkasan butuh login.
if (process.env.GITHUB_ACTIONS) {
  const baris = hasil.map((h) => `${h.nama}: ${h.hasil} ${h.kode} ${h.isi}`).join("\n");
  const aman = [TOMTOM_KEY, FIRMS_MAP_KEY].filter(Boolean).reduce((s, kunci) => s.replaceAll(kunci, "[KEY]"), baris);
  console.log(`::notice title=Hasil uji sumber::${aman.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")}`);
}
