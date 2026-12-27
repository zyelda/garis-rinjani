import { h } from "./dom";
import { ASAL } from "./ubin-lombok";
import { tanggalWita } from "./waktu";
import { BATAS_ZONA, kolomUbin, letakUbin } from "./zona";

// Nama wadah dan bentuk kuncinya harus sama dengan yang dibaca sw.js.
const WADAH = "peta-tersimpan";
const PETA_JALAN = "https://tiles.openfreemap.org/planet";
const HURUF = ["0-255", "256-511"].map((r) => `https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/${r}.pbf`);
const ZOOM = [7, 8, 9, 10, 11, 12];
// OpenFreeMap mengizinkan paling banyak empat permintaan sekaligus untuk unduhan seperti ini.
const SEKALIGUS = 4;
const PERCOBAAN = 2;
const CATATAN = "garis-rinjani-luring";
// Diukur 27 Desember 2026: 483 berkas, 13,5 MB. Sebagian besarnya medan.
const KIRA_KIRA_MB = 14;

interface Berkas {
  kunci: string;
  alamat: string;
}

function daftarBerkas(alamatJalan: string): Berkas[] {
  const berkas: Berkas[] = HURUF.map((alamat) => ({ kunci: alamat, alamat }));
  for (const z of ZOOM) {
    const [x0, y0, x1, y1] = kolomUbin(BATAS_ZONA, z);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (const jenis of ["citra", "medan"] as const) {
          const alamat = new URL(ASAL[jenis](z, x, y), location.origin).href;
          if (letakUbin(jenis, z, x, y) !== "luar") berkas.push({ kunci: alamat, alamat });
        }
        berkas.push({ kunci: `${PETA_JALAN}/${z}/${x}/${y}.pbf`, alamat: alamatJalan.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y)) });
      }
    }
  }
  return berkas;
}

type Keadaan = { langkah: "baca" | "kosong" | "berjalan" | "sebagian" | "tersimpan" | "tidak-bisa"; selesai: number; jumlah: number; bita: number; pada: string | null; kabar: string };
const kini: Keadaan = { langkah: "baca", selesai: 0, jumlah: 0, bita: 0, pada: null, kabar: "" };
let berhenti: AbortController | null = null;
let gambar = () => {};

function bacaCatatan(): Partial<Keadaan> {
  try {
    return JSON.parse(localStorage.getItem(CATATAN) ?? "{}") as Partial<Keadaan>;
  } catch {
    return {};
  }
}
function tulisCatatan(): void {
  try {
    localStorage.setItem(CATATAN, JSON.stringify({ jumlah: kini.jumlah, bita: kini.bita, pada: kini.pada }));
  } catch {
    // Tanpa catatan, petanya tetap tersimpan dan hanya tanggalnya yang tidak bisa ditulis.
  }
}

async function periksa(): Promise<void> {
  if (!("caches" in globalThis) || !("serviceWorker" in navigator)) {
    kini.langkah = "tidak-bisa";
    return gambar();
  }
  const { jumlah = 0, bita = 0, pada = null } = bacaCatatan();
  const ada = await caches.has(WADAH).then(async (n) => (n ? (await (await caches.open(WADAH)).keys()).length : 0)).catch(() => 0);
  Object.assign(kini, { selesai: ada, jumlah, bita, pada, langkah: !ada ? "kosong" : jumlah && ada >= jumlah ? "tersimpan" : "sebagian" });
  gambar();
}

async function simpanSatu(wadah: Cache, { kunci, alamat }: Berkas, signal: AbortSignal): Promise<void> {
  // "force-cache" memakai ubin yang sudah pernah diunduh, dan menjadi tanda bagi sw.js untuk tidak menyimpannya dua kali.
  const respons = await fetch(alamat, { cache: "force-cache", signal });
  if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
  const isi = await respons.arrayBuffer();
  await wadah.put(kunci, new Response(isi, { headers: { "Content-Type": respons.headers.get("Content-Type") ?? "application/octet-stream" } }));
  kini.selesai++;
  kini.bita += isi.byteLength;
}

async function simpan(): Promise<void> {
  if (kini.langkah === "berjalan") return;
  berhenti = new AbortController();
  const { signal } = berhenti;
  Object.assign(kini, { langkah: "berjalan", kabar: "", jumlah: 0 });
  gambar();
  let gagal = 0;
  let penuh = false;
  try {
    // Meminta browser tidak menghapus simpanan ini sendiri saat ruang HP menipis.
    void navigator.storage?.persist?.().catch(() => {});
    const wadah = await caches.open(WADAH);
    const info = await fetch(PETA_JALAN, { signal });
    if (!info.ok) throw new Error(`HTTP ${info.status}`);
    const isiInfo = await info.text();
    const semua = daftarBerkas((JSON.parse(isiInfo) as { tiles: string[] }).tiles[0]!);
    await wadah.put(PETA_JALAN, new Response(isiInfo, { headers: { "Content-Type": "application/json" } }));
    const sudah = new Set((await wadah.keys()).map((r) => r.url));
    const antre = semua.filter((b) => !sudah.has(b.kunci));
    Object.assign(kini, { jumlah: semua.length + 1, selesai: sudah.size });
    gambar();
    const pekerja = async () => {
      for (let b = antre.shift(); b && !signal.aborted && !penuh; b = antre.shift()) {
        for (let ke = 1; ke <= PERCOBAAN; ke++) {
          try {
            await simpanSatu(wadah, b, signal);
            break;
          } catch (galat) {
            penuh ||= (galat as Error).name === "QuotaExceededError";
            if (signal.aborted || penuh) break;
            if (ke === PERCOBAAN) gagal++;
          }
        }
        gambar();
      }
    };
    await Promise.all(Array.from({ length: SEKALIGUS }, pekerja));
  } catch {
    gagal++;
  }
  kini.langkah = kini.jumlah > 0 && kini.selesai >= kini.jumlah ? "tersimpan" : kini.selesai ? "sebagian" : "kosong";
  kini.pada = new Date().toISOString();
  kini.kabar = penuh ? "Ruang penyimpanan perangkat ini tidak cukup." : gagal ? "Sebagian berkas gagal diambil. Periksa koneksi, lalu lanjutkan." : "";
  tulisCatatan();
  gambar();
}

async function hapus(): Promise<void> {
  await caches.delete(WADAH).catch(() => false);
  Object.assign(kini, { langkah: "kosong", selesai: 0, bita: 0, pada: null, kabar: "Peta tersimpan sudah dihapus dari perangkat ini." });
  tulisCatatan();
  gambar();
}

const mb = (bita: number) => `${(bita / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;

function teks(): string {
  const berkas = `${kini.selesai} dari ${kini.jumlah} berkas`;
  switch (kini.langkah) {
    case "baca":
      return "Memeriksa peta tersimpan";
    case "tidak-bisa":
      return "Browser ini tidak bisa menyimpan peta. Coba Chrome atau Safari, dan jangan memakai mode penyamaran.";
    case "kosong":
      return kini.kabar || "Belum ada peta yang disimpan di perangkat ini.";
    case "berjalan":
      return kini.jumlah ? `Menyimpan ${berkas}, ${mb(kini.bita)}` : "Menyiapkan daftar berkas peta";
    case "sebagian":
      return `Baru tersimpan ${kini.jumlah ? berkas : `${kini.selesai} berkas`}. ${kini.kabar}`.trim();
    case "tersimpan":
      return `Tersimpan ${kini.pada ? `${tanggalWita(new Date(kini.pada))}, ` : ""}${mb(kini.bita)}.`;
  }
}

export function bagianLuring(): HTMLElement {
  const kabar = h("p", { id: "kabar-luring", class: "kabar-luring", role: "status" });
  const batang = h("progress", { id: "maju-luring", "aria-label": "Kemajuan menyimpan peta" });
  const mulai = h("button", { id: "simpan-peta", type: "button", class: "tombol", click: () => void simpan() });
  const henti = h("button", { id: "berhenti-simpan", type: "button", class: "tombol", click: () => berhenti?.abort() }, "Berhenti menyimpan");
  const buang = h("button", { id: "hapus-peta", type: "button", class: "tombol", click: () => void hapus() }, "Hapus peta tersimpan");
  gambar = () => {
    const jalan = kini.langkah === "berjalan";
    // Fokus dipindah sebelum tombolnya hilang, supaya pengguna keyboard tidak terlempar ke awal lembar.
    const fokus = [mulai, henti, buang].includes(document.activeElement as HTMLButtonElement);
    kabar.textContent = teks();
    batang.hidden = !jalan;
    batang.max = kini.jumlah || 1;
    if (kini.jumlah) batang.value = kini.selesai;
    mulai.textContent = kini.langkah === "sebagian" ? "Lanjutkan menyimpan" : `Simpan peta Lombok, sekitar ${KIRA_KIRA_MB} MB`;
    mulai.hidden = !["kosong", "sebagian"].includes(kini.langkah);
    henti.hidden = !jalan;
    buang.hidden = !["sebagian", "tersimpan"].includes(kini.langkah);
    if (fokus && (document.activeElement === document.body || (document.activeElement as HTMLElement).hidden)) [mulai, henti, buang].find((t) => !t.hidden)?.focus({ preventScroll: true });
  };
  if (kini.langkah !== "berjalan") void periksa();
  gambar();
  return h(
    "section",
    { class: "bagian tumpuk" },
    h("h3", {}, "Peta tanpa sinyal"),
    h("p", {}, "Simpan seluruh Lombok sebelum melaut atau mendaki. Citra, medan, jalan, dan nama tempat tetap tampil tanpa internet."),
    h("p", { class: "meta" }, "Cuaca, peringatan, dan data lain tetap butuh internet. Tanpa sinyal, yang tampil adalah data terakhir beserta jamnya. Saat didekatkan, citranya kurang tajam."),
    kabar,
    batang,
    mulai,
    henti,
    buang,
  );
}
