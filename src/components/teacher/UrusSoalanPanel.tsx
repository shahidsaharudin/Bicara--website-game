/**
 * UrusSoalanPanel.tsx — Panel Pengurusan Bank Soalan khas untuk Guru di /cikgu.
 * Membolehkan guru menambah soalan baharu, menyunting soalan sedia ada (termasuk
 * teks soalan, kehendak soalan, kosa kata & skrip 6 langkah BICARA Calon A–E),
 * memadam soalan, atau memulihkan soalan asal — disegerakkan terus ke Supabase.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { formulaByKod, URUTAN_LANGKAH } from '@/data/bicaraData';
import {
  adalahSoalanAsal,
  useQuestionBankStore,
  useSenaraiTema,
} from '@/store/useQuestionBankStore';
import { cn } from '@/lib/cn';
import type {
  ArasKesukaran,
  BicaraStepKey,
  CalonKey,
  IsiCalon,
  SoalanPermainan,
} from '@/types/bicara';

const LABEL_ARAS: Record<ArasKesukaran, string> = {
  rendah: 'Aras Rendah',
  sederhana: 'Aras Sederhana',
  tinggi: 'Aras Tinggi',
};

const URUTAN_CALON: CalonKey[] = ['Calon A', 'Calon B', 'Calon C', 'Calon D', 'Calon E'];

function ciptaIsiKosong(calon: CalonKey, prefix: string, indeks: number): IsiCalon {
  return {
    id: `${prefix}-isi-${indeks + 1}`,
    calon,
    tajukIsi: '',
    kataKunci: [],
    langkah: {
      B1: '',
      I: '',
      C: '',
      A1: '',
      R: '',
      A2: '',
    },
  };
}

function ciptaSoalanBaharu(temaId: string, nomborBerikut: number): SoalanPermainan {
  const id = `${temaId}-custom-${Date.now()}`;
  return {
    id,
    nomborSoalan: nomborBerikut,
    aras: 'rendah',
    labelAras: 'Aras Rendah',
    tajukRingkas: '',
    soalan: '',
    kehendakSoalan: '',
    kosaKata: [],
    senaraiIsi: [ciptaIsiKosong('Calon A', id, 0)],
  };
}

function salinSoalan(s: SoalanPermainan): SoalanPermainan {
  return {
    ...s,
    kosaKata: [...s.kosaKata],
    senaraiIsi: s.senaraiIsi.map((isi) => ({
      ...isi,
      kataKunci: [...isi.kataKunci],
      langkah: { ...isi.langkah },
    })),
  };
}

export function UrusSoalanPanel({ namaGuru }: { namaGuru: string }) {
  const senaraiTema = useSenaraiTema();
  const ubahSuai = useQuestionBankStore((s) => s.ubahSuai);
  const muatSoalanDariSupabase = useQuestionBankStore((s) => s.muatSoalanDariSupabase);
  const simpanSoalan = useQuestionBankStore((s) => s.simpanSoalan);
  const padamSoalan = useQuestionBankStore((s) => s.padamSoalan);
  const pulihSoalanAsal = useQuestionBankStore((s) => s.pulihSoalanAsal);

  useEffect(() => {
    void muatSoalanDariSupabase();
  }, [muatSoalanDariSupabase]);

  const [temaAktifId, setTemaAktifId] = useState<string>(senaraiTema[0]?.id ?? 'tema-1');
  const [modBaharu, setModBaharu] = useState(false);
  const [drafTemaId, setDrafTemaId] = useState<string>(senaraiTema[0]?.id ?? 'tema-1');
  const [draf, setDraf] = useState<SoalanPermainan | null>(() => {
    const awal = senaraiTema[0]?.soalan[0];
    return awal ? salinSoalan(awal) : null;
  });
  const [kosaKataTeks, setKosaKataTeks] = useState<string>(
    () => senaraiTema[0]?.soalan[0]?.kosaKata.join(', ') ?? '',
  );
  const [indeksCalon, setIndeksCalon] = useState(0);
  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [mesejStatus, setMesejStatus] = useState<{ jenis: 'ok' | 'amaran'; teks: string } | null>(
    null,
  );

  const temaAktif = useMemo(
    () => senaraiTema.find((t) => t.id === temaAktifId) ?? senaraiTema[0],
    [senaraiTema, temaAktifId],
  );

  const petaUbah = useMemo(() => {
    const m = new Map<string, (typeof ubahSuai)[number]>();
    ubahSuai.forEach((u) => m.set(u.soalanId, u));
    return m;
  }, [ubahSuai]);

  const soalanDipadamTemaIni = useMemo(
    () => ubahSuai.filter((u) => u.dipadam && u.temaId === temaAktifId),
    [ubahSuai, temaAktifId],
  );

  const pilihUntukEdit = (temaId: string, s: SoalanPermainan) => {
    setModBaharu(false);
    setDrafTemaId(temaId);
    setDraf(salinSoalan(s));
    setKosaKataTeks(s.kosaKata.join(', '));
    setIndeksCalon(0);
    setMesejStatus(null);
  };

  const mulaTambahBaharu = () => {
    const t = temaAktif ?? senaraiTema[0];
    const baru = ciptaSoalanBaharu(t.id, t.soalan.length + 1);
    setModBaharu(true);
    setDrafTemaId(t.id);
    setDraf(baru);
    setKosaKataTeks('');
    setIndeksCalon(0);
    setMesejStatus(null);
  };

  const tukarTemaPaparan = (temaId: string) => {
    setTemaAktifId(temaId);
    const t = senaraiTema.find((item) => item.id === temaId);
    if (t && t.soalan[0]) {
      pilihUntukEdit(t.id, t.soalan[0]);
    } else if (t) {
      setModBaharu(true);
      setDrafTemaId(t.id);
      setDraf(ciptaSoalanBaharu(t.id, 1));
      setKosaKataTeks('');
      setIndeksCalon(0);
    }
  };

  const isiAktif = draf?.senaraiIsi[indeksCalon] ?? draf?.senaraiIsi[0];

  const kemasKiniIsi = (ubah: (lama: IsiCalon) => IsiCalon) => {
    if (!draf || !isiAktif) return;
    setDraf({
      ...draf,
      senaraiIsi: draf.senaraiIsi.map((item, i) => (i === indeksCalon ? ubah(item) : item)),
    });
  };

  const tambahCalon = () => {
    if (!draf || draf.senaraiIsi.length >= URUTAN_CALON.length) return;
    const calonBerikut =
      URUTAN_CALON.find((c) => !draf.senaraiIsi.some((isi) => isi.calon === c)) ??
      URUTAN_CALON[draf.senaraiIsi.length];
    const baru = ciptaIsiKosong(calonBerikut, draf.id, draf.senaraiIsi.length);
    setDraf({ ...draf, senaraiIsi: [...draf.senaraiIsi, baru] });
    setIndeksCalon(draf.senaraiIsi.length);
  };

  const buangCalon = (idx: number) => {
    if (!draf || draf.senaraiIsi.length <= 1) return;
    const baki = draf.senaraiIsi.filter((_, i) => i !== idx);
    setDraf({ ...draf, senaraiIsi: baki });
    setIndeksCalon(Math.max(0, idx - 1));
  };

  const hantarSimpan = async () => {
    if (!draf) return;
    setMesejStatus(null);

    if (!draf.tajukRingkas.trim() || !draf.soalan.trim()) {
      setMesejStatus({
        jenis: 'amaran',
        teks: 'Sila isi sekurang-kurangnya Tajuk Ringkas dan Teks Soalan.',
      });
      return;
    }

    const kosaKataBersih = kosaKataTeks
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const senaraiIsiBersih: IsiCalon[] = draf.senaraiIsi.map((isi, idx) => ({
      ...isi,
      tajukIsi: isi.tajukIsi.trim() || `Isi ${idx + 1} (${isi.calon})`,
      kataKunci:
        isi.kataKunci.length > 0
          ? isi.kataKunci
          : kosaKataBersih.slice(0, 5),
      langkah: {
        B1: isi.langkah.B1.trim() || `Pada pendapat saya, ${draf.tajukRingkas.trim().toLowerCase()} amat penting untuk diberi perhatian.`,
        I: isi.langkah.I.trim() || isi.tajukIsi.trim() || draf.tajukRingkas.trim(),
        C: isi.langkah.C.trim() || 'Sebagai contoh, langkah yang sesuai boleh diamalkan dalam kehidupan seharian.',
        A1: isi.langkah.A1.trim() || 'Hal ini demikian kerana amalan tersebut memberikan kesan yang positif kepada masyarakat.',
        R: isi.langkah.R.trim() || 'Jelaslah bahawa perkara ini wajar diamalkan oleh semua pihak.',
        A2: isi.langkah.A2.trim() || 'Selain itu, apakah pandangan rakan lain tentang isu ini?',
      },
    }));

    const soalanMuktamad: SoalanPermainan = {
      ...draf,
      labelAras: LABEL_ARAS[draf.aras],
      tajukRingkas: draf.tajukRingkas.trim(),
      soalan: draf.soalan.trim(),
      kehendakSoalan:
        draf.kehendakSoalan.trim() ||
        'Nyatakan isi utama berserta contoh, alasan dan rumusan menggunakan Formula BICARA.',
      kosaKata: kosaKataBersih.length > 0 ? kosaKataBersih : ['idea utama', 'contoh', 'alasan', 'rumusan'],
      senaraiIsi: senaraiIsiBersih,
    };

    setSedangSimpan(true);
    try {
      const res = await simpanSoalan(drafTemaId, soalanMuktamad, namaGuru);
      setTemaAktifId(drafTemaId);
      setModBaharu(false);
      setDraf(salinSoalan(soalanMuktamad));
      if (res.berjaya) {
        setMesejStatus({
          jenis: 'ok',
          teks: 'Soalan berjaya disimpan ke Supabase! Murid kini boleh menjawab soalan ini dalam Kuiz Interaktif & Latihan Bertutur.',
        });
      } else {
        setMesejStatus({
          jenis: 'amaran',
          teks: res.ralat ?? 'Soalan disimpan di pelayar ini sahaja.',
        });
      }
    } finally {
      setSedangSimpan(false);
    }
  };

  const kendaliPadam = async (s: SoalanPermainan) => {
    const sah = window.confirm(
      `Adakah anda pasti mahu memadam soalan "${s.tajukRingkas}"?`,
    );
    if (!sah) return;
    const res = await padamSoalan(temaAktifId, s, namaGuru);
    setMesejStatus({
      jenis: res.berjaya ? 'ok' : 'amaran',
      teks: res.berjaya
        ? `Soalan "${s.tajukRingkas}" telah dipadam.`
        : `Dipadam setempat (${res.ralat ?? 'semak Supabase'}).`,
    });
    if (draf?.id === s.id) {
      const baki = temaAktif?.soalan.find((item) => item.id !== s.id);
      if (baki) pilihUntukEdit(temaAktifId, baki);
      else mulaTambahBaharu();
    }
  };

  const kendaliPulih = async (soalanId: string) => {
    await pulihSoalanAsal(soalanId);
    setMesejStatus({
      jenis: 'ok',
      teks: 'Soalan asal telah dipulihkan kepada versi rasmi.',
    });
  };

  return (
    <div className="space-y-5">
      {/* Bar Pilih Tema + Butang Tambah Soalan */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-parchment-border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {senaraiTema.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => tukarTemaPaparan(t.id)}
              className={cn(
                'rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition',
                temaAktifId === t.id
                  ? 'border-gold bg-royal text-gold-soft shadow-sm'
                  : 'border-parchment-border bg-parchment text-ink-soft hover:border-adventure/50 hover:text-ink',
              )}
            >
              {t.kodPin} ({t.soalan.length})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={mulaTambahBaharu}
          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-gold bg-gold px-4 py-2 text-xs font-extrabold text-royal-night shadow transition hover:bg-gold-soft"
        >
          <Plus size={15} /> Tambah Soalan Baharu
        </button>
      </div>

      {/* Susun Atur 2 Lajur: Senarai Soalan (Kiri) + Borang Edit/Tambah (Kanan) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lajur Kiri: Senarai Soalan dalam Tema */}
        <div className="rounded-3xl border-2 border-parchment-border bg-white p-4 shadow-sm lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-adventure">
                {temaAktif?.kodPin} · {temaAktif?.lokasiPeta}
              </p>
              <h2 className="font-display text-base font-extrabold text-ink">
                {temaAktif?.namaTema.replace(/^TEMA \d+:\s*/, '')}
              </h2>
            </div>
            <span className="rounded-full bg-parchment px-2.5 py-0.5 text-xs font-bold text-adventure">
              {temaAktif?.soalan.length ?? 0} soalan
            </span>
          </div>

          <div className="max-h-[640px] space-y-2.5 overflow-y-auto pr-1">
            {(temaAktif?.soalan ?? []).map((s) => {
              const aktif = !modBaharu && draf?.id === s.id;
              const asal = adalahSoalanAsal(s.id);
              const diubah = petaUbah.has(s.id);
              return (
                <div
                  key={s.id}
                  className={cn(
                    'rounded-2xl border-2 p-3.5 transition',
                    aktif
                      ? 'border-gold bg-[#EFF6FF] shadow-md'
                      : 'border-parchment-border bg-white hover:border-adventure/40',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => pilihUntukEdit(temaAktif.id, s)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-royal px-2 py-0.5 text-[10px] font-extrabold text-gold-soft">
                          S{s.nomborSoalan} · {s.labelAras}
                        </span>
                        {!asal && (
                          <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            Baharu
                          </span>
                        )}
                        {asal && diubah && (
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                            Diubah Suai
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 font-display text-sm font-extrabold text-ink">
                        {s.tajukRingkas}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-soft">{s.soalan}</p>
                      <p className="mt-1 text-[10px] font-bold text-adventure">
                        {s.senaraiIsi.length} Calon (skrip BICARA)
                      </p>
                    </button>

                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => pilihUntukEdit(temaAktif.id, s)}
                        title="Edit soalan"
                        className="rounded-lg border border-parchment-border bg-parchment p-1.5 text-royal transition hover:bg-gold/30"
                      >
                        <Pencil size={13} />
                      </button>
                      {asal && diubah && (
                        <button
                          type="button"
                          onClick={() => void kendaliPulih(s.id)}
                          title="Pulihkan teks asal"
                          className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 transition hover:bg-amber-100"
                        >
                          <RotateCcw size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void kendaliPadam(s)}
                        title="Padam soalan"
                        className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 transition hover:bg-red-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {soalanDipadamTemaIni.length > 0 && (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3">
                <p className="text-[11px] font-extrabold text-slate-600">
                  Soalan Asal Disembunyikan ({soalanDipadamTemaIni.length})
                </p>
                <div className="mt-2 space-y-1.5">
                  {soalanDipadamTemaIni.map((u) => (
                    <div
                      key={u.soalanId}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-semibold text-slate-600">
                        {u.data.tajukRingkas || u.soalanId}
                      </span>
                      <button
                        type="button"
                        onClick={() => void kendaliPulih(u.soalanId)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-royal px-2 py-1 text-[10px] font-bold text-gold-soft"
                      >
                        <RotateCcw size={11} /> Pulih
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Lajur Kanan: Borang Tambah / Edit Soalan */}
        <div className="rounded-3xl border-2 border-parchment-border bg-white p-5 shadow-sm lg:col-span-7">
          {!draf ? (
            <div className="py-16 text-center text-sm text-ink-soft">
              Pilih soalan untuk diedit atau klik <strong>Tambah Soalan Baharu</strong>.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-parchment-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-royal text-gold-soft">
                    <BookOpen size={16} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-ink">
                      {modBaharu ? 'Tambah Soalan Baharu' : `Edit Soalan (${draf.id})`}
                    </h3>
                    <p className="text-[11px] text-ink-soft">
                      Perubahan akan terus digunakan dalam Kuiz Interaktif &amp; Latihan Bertutur murid.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={sedangSimpan}
                  onClick={() => void hantarSimpan()}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-gold bg-royal px-4 py-2 text-xs font-extrabold text-white shadow transition hover:bg-adventure-dark disabled:opacity-50"
                >
                  <Save size={14} className="text-gold-soft" />
                  {sedangSimpan ? 'Menyimpan...' : 'Simpan Soalan'}
                </button>
              </div>

              {mesejStatus && (
                <div
                  className={cn(
                    'flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold',
                    mesejStatus.jenis === 'ok'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-amber-300 bg-amber-50 text-amber-900',
                  )}
                >
                  {mesejStatus.jenis === 'ok' ? (
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                  )}
                  <span>{mesejStatus.teks}</span>
                </div>
              )}

              {/* Tema & Aras */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-extrabold uppercase text-ink-soft">
                    Tema Pulau
                  </span>
                  <select
                    value={drafTemaId}
                    onChange={(e) => setDrafTemaId(e.target.value)}
                    className="w-full rounded-xl border border-parchment-border bg-parchment px-3 py-2 text-xs font-bold text-ink outline-none focus:border-adventure"
                  >
                    {senaraiTema.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.kodPin} — {t.namaTema.replace(/^TEMA \d+:\s*/, '')}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-extrabold uppercase text-ink-soft">
                    Aras Kesukaran
                  </span>
                  <select
                    value={draf.aras}
                    onChange={(e) => {
                      const aras = e.target.value as ArasKesukaran;
                      setDraf({ ...draf, aras, labelAras: LABEL_ARAS[aras] });
                    }}
                    className="w-full rounded-xl border border-parchment-border bg-parchment px-3 py-2 text-xs font-bold text-ink outline-none focus:border-adventure"
                  >
                    <option value="rendah">Aras Rendah (Skrip Penuh)</option>
                    <option value="sederhana">Aras Sederhana (Kata Kunci)</option>
                    <option value="tinggi">Aras Tinggi (Diskusi SPM)</option>
                  </select>
                </label>
              </div>

              {/* Tajuk Ringkas */}
              <label className="block">
                <span className="mb-1 block text-[11px] font-extrabold uppercase text-ink-soft">
                  Tajuk Ringkas Soalan
                </span>
                <input
                  value={draf.tajukRingkas}
                  onChange={(e) => setDraf({ ...draf, tajukRingkas: e.target.value })}
                  placeholder="cth: Kepentingan Gaya Hidup Sihat"
                  className="w-full rounded-xl border border-parchment-border bg-parchment px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-adventure"
                />
              </label>

              {/* Teks Soalan */}
              <label className="block">
                <span className="mb-1 block text-[11px] font-extrabold uppercase text-ink-soft">
                  Teks Soalan Utama
                </span>
                <textarea
                  rows={2}
                  value={draf.soalan}
                  onChange={(e) => setDraf({ ...draf, soalan: e.target.value })}
                  placeholder="Masukkan soalan penuh untuk murid..."
                  className="w-full rounded-xl border border-parchment-border bg-parchment px-3 py-2 text-xs leading-relaxed text-ink outline-none focus:border-adventure"
                />
              </label>

              {/* Kehendak Soalan & Kosa Kata */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-extrabold uppercase text-ink-soft">
                    Kehendak Soalan
                  </span>
                  <textarea
                    rows={2}
                    value={draf.kehendakSoalan}
                    onChange={(e) => setDraf({ ...draf, kehendakSoalan: e.target.value })}
                    placeholder="cth: Nyatakan manfaat dan berikan contoh..."
                    className="w-full rounded-xl border border-parchment-border bg-parchment px-3 py-2 text-xs text-ink outline-none focus:border-adventure"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-extrabold uppercase text-ink-soft">
                    Kosa Kata Utama (asingkan dengan koma)
                  </span>
                  <textarea
                    rows={2}
                    value={kosaKataTeks}
                    onChange={(e) => setKosaKataTeks(e.target.value)}
                    placeholder="cth: kesihatan, senaman, pemakanan seimbang"
                    className="w-full rounded-xl border border-parchment-border bg-parchment px-3 py-2 text-xs text-ink outline-none focus:border-adventure"
                  />
                </label>
              </div>

              {/* Editor Skrip BICARA Calon A - E */}
              <div className="rounded-2xl border-2 border-parchment-border bg-parchment/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-royal">
                    Skrip Panduan B-I-C-A-R-A (Untuk Kuiz &amp; Latihan Bertutur)
                  </p>
                  {draf.senaraiIsi.length < URUTAN_CALON.length && (
                    <button
                      type="button"
                      onClick={tambahCalon}
                      className="inline-flex items-center gap-1 rounded-lg bg-royal px-2.5 py-1 text-[11px] font-bold text-gold-soft hover:bg-adventure-dark"
                    >
                      <Plus size={12} /> Tambah Calon
                    </button>
                  )}
                </div>

                {/* Tab Calon */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {draf.senaraiIsi.map((isi, idx) => (
                    <div key={isi.id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => setIndeksCalon(idx)}
                        className={cn(
                          'rounded-xl border px-3 py-1 text-xs font-extrabold transition',
                          idx === indeksCalon
                            ? 'border-gold bg-royal text-gold-soft'
                            : 'border-parchment-border bg-white text-ink-soft hover:text-ink',
                        )}
                      >
                        {isi.calon}
                      </button>
                      {draf.senaraiIsi.length > 1 && idx === indeksCalon && (
                        <button
                          type="button"
                          onClick={() => buangCalon(idx)}
                          title="Buang calon ini"
                          className="ml-1 rounded-lg bg-red-100 p-1 text-red-600 hover:bg-red-200"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {isiAktif && (
                  <div className="mt-3 space-y-2.5">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-[10px] font-extrabold uppercase text-ink-soft">
                          Tajuk Isi ({isiAktif.calon})
                        </span>
                        <input
                          value={isiAktif.tajukIsi}
                          onChange={(e) =>
                            kemasKiniIsi((lama) => ({ ...lama, tajukIsi: e.target.value }))
                          }
                          placeholder="cth: Mengekalkan kesihatan fizikal"
                          className="w-full rounded-xl border border-parchment-border bg-white px-3 py-1.5 text-xs text-ink outline-none focus:border-adventure"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[10px] font-extrabold uppercase text-ink-soft">
                          Kata Kunci Isi (asingkan dengan koma)
                        </span>
                        <input
                          value={isiAktif.kataKunci.join(', ')}
                          onChange={(e) =>
                            kemasKiniIsi((lama) => ({
                              ...lama,
                              kataKunci: e.target.value
                                .split(',')
                                .map((k) => k.trim())
                                .filter(Boolean),
                            }))
                          }
                          placeholder="cth: senaman, berjoging, kecergasan"
                          className="w-full rounded-xl border border-parchment-border bg-white px-3 py-1.5 text-xs text-ink outline-none focus:border-adventure"
                        />
                      </label>
                    </div>

                    {/* 6 Langkah B-I-C-A-R-A */}
                    <div className="space-y-2 pt-1">
                      {URUTAN_LANGKAH.map((kod: BicaraStepKey) => {
                        const info = formulaByKod[kod];
                        return (
                          <div
                            key={kod}
                            className="flex items-start gap-2 rounded-xl border border-parchment-border bg-white p-2"
                          >
                            <span
                              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold text-white"
                              style={{ backgroundColor: info?.warna ?? '#0D47A1' }}
                            >
                              {info?.huruf ?? kod}
                            </span>
                            <div className="min-w-0 flex-1">
                              <span className="block text-[10px] font-extrabold text-ink-soft">
                                {info?.nama ?? kod}
                              </span>
                              <textarea
                                rows={2}
                                value={isiAktif.langkah[kod]}
                                onChange={(e) =>
                                  kemasKiniIsi((lama) => ({
                                    ...lama,
                                    langkah: { ...lama.langkah, [kod]: e.target.value },
                                  }))
                                }
                                placeholder={`Masukkan ayat panduan untuk ${info?.nama ?? kod}...`}
                                className="mt-0.5 w-full resize-none bg-transparent text-xs leading-relaxed text-ink outline-none placeholder:text-slate-400"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={sedangSimpan}
                  onClick={() => void hantarSimpan()}
                  className="inline-flex items-center gap-2 rounded-2xl border-2 border-gold bg-royal px-6 py-2.5 text-xs font-extrabold text-white shadow-lg transition hover:bg-adventure-dark disabled:opacity-50"
                >
                  <Save size={15} className="text-gold-soft" />
                  {sedangSimpan ? 'Menyimpan ke Supabase...' : 'Simpan Perubahan Soalan'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
