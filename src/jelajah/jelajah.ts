import { penafian } from "../bagian";
import type { IdCerita } from "../cerita";
import { h } from "../dom";
import type { Tingkat } from "../kualitas";
import { pilihDari } from "./komponen";
import { Papan, type Bagian, type Cerita, type Kait, type Konteks } from "./tipe";

const PEMUAT: Record<IdCerita, () => Promise<{ bagian: Bagian[]; pengantar?: { isi: string; tombol: string } }>> = {
  kota: () => import("./kota"),
  ingatan: () => import("./ingatan"),
  hutan: () => import("./hutan"),
  laut: () => import("./laut").then(async (m) => ({ bagian: await m.daftarBagian() })),
};

function buatCerita(id: IdCerita, konteks: Konteks): Cerita {
  const { wadah } = konteks;
  let papan: Papan | null = null;
  let kait: Kait = {};
  let batal: AbortController | null = null;
  let tingkat = konteks.tingkat;
  let tahun = konteks.awal.tahun;

  const lepasBagian = () => {
    batal?.abort();
    papan?.lepas();
    papan = null;
    kait = {};
  };

  async function buka(b: Bagian, isi: HTMLElement): Promise<void> {
    lepasBagian();
    const ini = (batal = new AbortController());
    const milik = (papan = new Papan(konteks.peta));
    konteks.kepala("", "");
    konteks.simpan(b.id);
    konteks.cahaya(b.siang ?? false);
    isi.replaceChildren(h("p", { class: "kosong bagian", role: "status" }, `Mengambil data ${b.nama.toLowerCase()}`));
    const baru = h("div", {});
    try {
      const hasil = await b.pasang({ papan: milik, isi: baru, signal: ini.signal, tingkat, tahun, konteks });
      if (ini.signal.aborted) return milik.lepas();
      kait = hasil ?? {};
      isi.replaceChildren(baru);
    } catch (galat) {
      milik.lepas();
      if (ini.signal.aborted) return;
      console.warn(`Cerita ${id}/${b.id} gagal dimuat`, galat);
      konteks.kepala("", "Belum ada data");
      isi.replaceChildren(
        h("div", { class: "bagian tumpuk" }, h("p", { role: "status" }, navigator.onLine ? `Data ${b.nama.toLowerCase()} gagal diambil. Periksa koneksi, lalu coba lagi.` : `Tidak ada koneksi, jadi data ${b.nama.toLowerCase()} belum bisa diambil.`), h("button", { type: "button", class: "tombol", click: () => void buka(b, isi) }, "Coba lagi")),
      );
    }
    // Tahun dari alamat hanya untuk pembukaan pertama.
    tahun = undefined;
  }

  return {
    id,
    async muat(_, signal) {
      const { bagian, pengantar } = await PEMUAT[id]();
      if (signal.aborted) return;
      const pertama = bagian.find((b) => b.id === konteks.awal.bagian) ?? bagian[0]!;
      const isi = h("div", {});
      const mulai = async () => {
        wadah.replaceChildren(pilihDari("Bagian cerita", bagian, pertama.id, (ke) => void buka(bagian.find((b) => b.id === ke)!, isi)), isi, penafian());
        await buka(pertama, isi);
      };
      if (!pengantar) return mulai();
      wadah.replaceChildren(h("div", { class: "bagian tumpuk" }, h("p", {}, pengantar.isi), h("button", { type: "button", class: "tombol utama", click: () => void mulai() }, pengantar.tombol)), penafian());
    },
    aturWaktu: (nilai) => kait.aturWaktu?.(nilai),
    aturKualitas(baru) {
      tingkat = baru;
      kait.aturKualitas?.(baru);
    },
    ketuk: (titik) => kait.ketuk?.(titik),
    lepas: lepasBagian,
  };
}

let aktif: { cerita: Cerita; konteks: Konteks; batal: AbortController } | null = null;

export async function bukaCerita(id: IdCerita, konteks: Konteks): Promise<void> {
  tutupCerita();
  const ini = (aktif = { cerita: buatCerita(id, konteks), konteks, batal: new AbortController() });
  await ini.cerita.muat(konteks.peta, ini.batal.signal);
}

export function tutupCerita(): void {
  aktif?.batal.abort();
  aktif?.cerita.lepas(aktif.konteks.peta);
  aktif = null;
}

export const aturKualitasCerita = (tingkat: Tingkat) => aktif?.cerita.aturKualitas(tingkat);
export const ketukCerita = (titik: { x: number; y: number }) => aktif?.cerita.ketuk?.(titik);
