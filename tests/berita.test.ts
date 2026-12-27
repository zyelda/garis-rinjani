import { describe, expect, it } from "vitest";
import { MEDIA, gabungMirip, perluDilindungi, uraiRss } from "../bersama/berita";
import { cariLokasi } from "../bersama/tempat";
import type { Berita } from "../bersama/tipe";

const letak = (judul: string, uraian = "", kategori: string[] = []) => {
  const { lokasi, luar } = cariLokasi(judul, uraian, kategori);
  return luar ? "luar" : lokasi ? `${lokasi.tingkat} ${lokasi.nama}` : "tidak diketahui";
};

// Judulnya diambil dari RSS asli tanggal 21 sampai 27 Desember 2026.
describe("kamus tempat", () => {
  it.each([
    ["Kapolres Lombok Timur pantau pengamanan Natal di Pelabuhan Kayangan", "desa Labuhan Lombok"],
    ["Polda NTB mendeteksi penyalahgunaan narkotika di BIZAM", "desa Bandara Lombok"],
    ["PUPR-PKP NTB tuntaskan perbaikan jalan longsor di Selong Belanak-Kuta", "desa Selong Belanak"],
    ["Ironi Tambang Ilegal Sekotong, Warga Pertanyakan Solusi Lapangan Kerja", "kecamatan Sekotong"],
    ["Dikbud Lombok Tengah Apresiasi Bimtek PID Himpaudi Praya Barat", "kecamatan Praya Barat"],
    ["SPAM Mandalika Tunggu Uji Alir, Dinas PUPR Loteng Masih Dibebani PR", "kecamatan Mandalika, Pujut"],
    ["Balai TNGR uji kompetensi pemandu pendakian Gunung Rinjani", "kabupaten Gunung Rinjani"],
    ["Dinkes Mataram siagakan tim medis & ambulans selama libur Nataru 2026", "kabupaten Kota Mataram"],
    ["Bupati Dompu ajak masyarakat perkuat toleransi agar daerah harmonis", "luar"],
    ["Rokok ilegal senilai Rp4,25 miliar ditindak aparat di Sumbawa", "luar"],
    ["29 napi di NTB terima remisi Natal, satu napi langsung bebas", "tidak diketahui"],
  ])("%s", (judul, harapan) => expect(letak(judul)).toBe(harapan));

  it("membedakan Kuta di Lombok dan Kuta di Bali", () => {
    expect(letak("Pantai Kuta dipadati wisatawan", "Pantai Kuta di Lombok Tengah ramai pengunjung")).toBe("desa Kuta");
    expect(letak("Pantai Kuta dipadati wisatawan", "Pantai Kuta di Badung, Bali ramai pengunjung")).toBe("luar");
    expect(letak("Pantai Kuta dipadati wisatawan")).toBe("tidak diketahui");
  });

  it("tidak salah membaca kata biasa sebagai nama kecamatan", () => {
    expect(letak("Pemenang lomba cerdas cermat NTB menerima 100 Lembar piagam")).toBe("tidak diketahui");
    expect(letak("Warga di Pemenang keluhkan air bersih")).toBe("kecamatan Pemenang");
    expect(letak("Warga di Tanjung Karang keluhkan air bersih")).toBe("tidak diketahui");
  });

  it("tidak menunjuk satu tempat untuk berita seluruh NTB, dua kabupaten, atau perkara di Kejari Mataram", () => {
    expect(letak("Polda NTB siapkan 29 pos pengamanan Natal dan Tahun Baru", "Operasi Lilin Rinjani 2026 digelar serentak")).toBe("tidak diketahui");
    expect(letak("BMKG tetapkan peringatan banjir rob di delapan wilayah NTB", "Di antaranya Kota Mataram")).toBe("tidak diketahui");
    expect(letak("Bupati Lombok Barat dan Lombok Utara bertemu")).toBe("tidak diketahui");
    expect(letak("Kejari Mataram memberikan dana restitusi")).toBe("tidak diketahui");
  });

  it("memilih desa bernama sama lewat kabupatennya, dan melepasnya kalau tidak jelas", () => {
    expect(cariLokasi("Jalan rusak di Desa Sukarara, Lombok Timur", "").lokasi?.kode).toBe("52.03.19");
    expect(cariLokasi("Jalan rusak di Desa Sukarara, Lombok Tengah", "").lokasi?.kode).toBe("52.02.02");
    expect(letak("Jalan rusak di Desa Sukarara")).toBe("tidak diketahui");
  });

  it("memakai kategori medianya bila judul tidak menyebut tempat", () => {
    expect(letak("Kelompok usaha warga beromzet puluhan juta", "", ["LOMBOK BARAT", "HEADLINE"])).toBe("kabupaten Lombok Barat");
  });
});

const suara = MEDIA.find((m) => m.nama === "Suara NTB")!;
const item = (judul: string, uraian = "", tautan = "https://suarantb.com/a", pubDate = "Sun, 27 Dec 2026 05:05:15 +0000") =>
  `<item><title>${judul}</title><link>${tautan}</link><pubDate>${pubDate}</pubDate><category><![CDATA[NTB]]></category><description><![CDATA[<img src="https://x/y.jpg">${uraian}]]></description></item>`;
const KINI = Date.parse("2026-12-27T06:00:00Z");
const baca = (...isi: string[]) => uraiRss(`<rss><channel><title>SUARANTB.com</title>${isi.join("")}</channel></rss>`, suara, KINI);

describe("pembaca RSS", () => {
  it("mengambil judul, waktu, dan tautan tanpa menyalin isi atau gambar", () => {
    const [b] = baca(item("Penumpang di Pelabuhan Lembar naik &#8220;tajam&#8221; &amp; ramai", "Giri Menang (Suara NTB) \u2013 Isi berita"));
    expect(b).toEqual({ judul: "Penumpang di Pelabuhan Lembar naik \u201ctajam\u201d & ramai", media: "Suara NTB", waktu: "2026-12-27T05:05:15.000Z", tautan: "https://suarantb.com/a", lokasi: expect.objectContaining({ nama: "Lembar", tingkat: "desa" }), dilindungi: false, lain: [] });
  });

  it("menolak tautan ke situs lain, waktu yang rusak, dan berita dari masa depan", () => {
    expect(baca(item("Lombok ramai", "", "https://palsu-suarantb.com/a"), item("Lombok ramai", "", "javascript:alert(1)"), item("Lombok ramai", "", undefined, "kemarin"), item("Lombok ramai", "", undefined, "Tue, 29 Dec 2026 05:05:15 +0000"))).toEqual([]);
  });

  it("membuang berita nasional dan luar Lombok", () => {
    expect(baca(item("BRI Kukuhkan Penyuluh Antikorupsi", "Jakarta \u2013 Bank"), item("Tebu Dompu, HGU dan Hak Rakyat"))).toEqual([]);
  });

  it("gagal dengan jelas kalau jawabannya bukan RSS", () => expect(() => uraiRss("<html>blokir</html>", suara)).toThrow("tidak ada berita"));

  it("tidak memetakan korban anak dan kekerasan seksual", () => {
    const [b] = baca(item("Bocah di Desa Kuta Lombok Tengah tewas tenggelam"));
    expect(b).toMatchObject({ lokasi: null, dilindungi: true });
    for (const judul of ["Pencabulan santriwati di Lombok Timur", "Pelecehan di hotel Senggigi", "Perundungan Siswa SMP Loteng Berujung Damai"]) expect(perluDilindungi(judul)).toBe(true);
    for (const judul of ["Siswa Lombok Barat pecahkan rekor", "Dinas awasi anak selama libur"]) expect(perluDilindungi(judul)).toBe(false);
  });

  it("menaikkan perkara kejahatan dari desa ke kecamatan, supaya rumah orang tidak ketahuan", () => {
    expect(baca(item("Pencuri motor di Desa Selong Belanak Lombok Tengah ditangkap"))[0]!.lokasi).toMatchObject({ nama: "Praya Barat", tingkat: "kecamatan" });
  });
});

const berita = (judul: string, media: string, jam: string, tambahan: Partial<Berita> = {}): Berita => ({ judul, media, waktu: `2026-12-25T${jam}:00.000Z`, tautan: `https://${media}/${jam}`, lokasi: null, dilindungi: false, lain: [], ...tambahan });

describe("penggabung berita mirip", () => {
  it("menyatukan kabar yang sama dari media berbeda", () => {
    const hasil = gabungMirip([
      berita("Perayaan Natal, PLN UIW NTB pastikan pasokan listrik andal di 37 gereja", "ANTARA NTB", "12:00"),
      berita("Perayaan Natal Berlangsung Khidmat, PLN Pastikan Pasokan Listrik Andal di 37 Gereja di NTB dengan Menyiagakan 1.989 Personel", "Radar Lombok", "11:46"),
      berita("Pemkot Mataram siapkan Rp34 Miliar untuk jaminan kesehatan warga", "ANTARA NTB", "11:40"),
    ]);
    expect(hasil.map((b) => [b.media, b.lain.map((l) => l.media)])).toEqual([["Radar Lombok", ["ANTARA NTB"]], ["ANTARA NTB", []]]);
  });

  it("memisahkan judul serupa dengan angka berbeda", () => {
    expect(gabungMirip([berita("Gempa magnitudo 4,2 guncang Lombok Utara, warga keluar rumah", "A", "01:00"), berita("Gempa magnitudo 5,1 guncang Lombok Utara, warga keluar rumah", "B", "09:00")])).toHaveLength(2);
  });

  it("ikut melindungi gabungannya kalau salah satu perlu dilindungi", () => {
    const lokasi = cariLokasi("Kejadian di Sekotong", "").lokasi;
    const [b] = gabungMirip([berita("Warga Sekotong temukan jasad di pantai utara", "A", "01:00", { lokasi }), berita("Warga Sekotong temukan jasad anak di pantai utara", "B", "02:00", { dilindungi: true })]);
    expect(b).toMatchObject({ lokasi: null, dilindungi: true });
  });
});
