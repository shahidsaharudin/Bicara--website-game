/**
 * TeacherDashboardPage.tsx — Dashboard Khas Cikgu BICARA (/cikgu).
 * Fokus kepada 3 tugas utama cikgu:
 * 1. Semak markah murid (Ujian Bertutur & Kuiz Interaktif)
 * 2. Semak transkrip penuh Ujian Bertutur (mengikut 6 langkah B-I-C-A-R-A)
 * 3. Hantar maklum balas (feedback) kepada murid
 * Tema Biru Diraja & Kuning Emas.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  LogOut,
  MessageSquareText,
  Mic,
  RefreshCw,
  Search,
  Settings,
  Send,
  Star,
  Trophy,
  Users,
  Volume2,
} from 'lucide-react';
import { useTeacherStore } from '@/store/useTeacherStore';
import { useQuestionBankStore, useSenaraiTema } from '@/store/useQuestionBankStore';
import { LeaderboardModal } from '@/components/common/LeaderboardModal';
import { UrusSoalanPanel } from '@/components/teacher/UrusSoalanPanel';
import { formulaByKod, URUTAN_LANGKAH } from '@/data/bicaraData';
import { speakCalon } from '@/engines/voice/ttsSimulator';
import { soundManager } from '@/engines/audio/soundManager';
import { TetapanProfil } from '@/components/common/TetapanProfil';
import { cn } from '@/lib/cn';
import type { RekodUjianBertutur } from '@/types/bicara';

type PenapisStatus = 'semua' | 'belum' | 'sudah';
type ModSenarai = 'murid' | 'rekod';
type TabDashboardGuru = 'semakan' | 'soalan';

const ULASAN_PANTAS = [
  'Tahniah! Susunan B-I-C-A-R-A sangat kemas dan jelas.',
  'Bagus! Cuba tambah penanda wacana dan contoh yang lebih spesifik.',
  'Usaha yang baik. Lengkapkan langkah Rumusan (R) dan Ayat Penghubung (A) pada cubaan seterusnya.',
  'Sebutan dan isi mantap! Teruskan latihan untuk Ujian Bertutur SPM.',
];

export function TeacherDashboardPage() {
  const navigate = useNavigate();
  const cikgu = useTeacherStore((s) => s.cikgu);
  const sekolahAktif = useTeacherStore((s) => s.sekolahAktif);
  const senaraiMurid = useTeacherStore((s) => s.senaraiMurid);
  const rekodBertutur = useTeacherStore((s) => s.rekodBertutur);
  const sedangMuat = useTeacherStore((s) => s.sedangMuat);
  const ralatSimpan = useTeacherStore((s) => s.ralatSimpan);
  const bilanganTertunda = useTeacherStore((s) => s.bilanganTertunda);
  const logKeluarCikgu = useTeacherStore((s) => s.logKeluarCikgu);
  const muatRekodDariSupabase = useTeacherStore((s) => s.muatRekodDariSupabase);
  const hantarMaklumBalas = useTeacherStore((s) => s.hantarMaklumBalas);
  const senaraiTema = useSenaraiTema();
  const muatSoalanDariSupabase = useQuestionBankStore((s) => s.muatSoalanDariSupabase);

  useEffect(() => {
    void muatRekodDariSupabase();
    void muatSoalanDariSupabase();
  }, [muatRekodDariSupabase, muatSoalanDariSupabase]);

  // Halaman Guru tiada muzik latar & kesan bunyi — senyapkan audio secara automatik
  // semasa berada di /cikgu, dan sambung semula apabila guru keluar dari halaman ini.
  useEffect(() => {
    soundManager.setPageMuted(true);
    return () => soundManager.setPageMuted(false);
  }, []);

  const [tabUtama, setTabUtama] = useState<TabDashboardGuru>('semakan');
  const [carian, setCarian] = useState('');
  const [modSenarai, setModSenarai] = useState<ModSenarai>('murid');
  const [penapis, setPenapis] = useState<PenapisStatus>('semua');
  const [muridDipilihId, setMuridDipilihId] = useState<string>('');
  const [rekodDipilihId, setRekodDipilihId] = useState<string>(rekodBertutur[0]?.id ?? '');
  const [drafUlasan, setDrafUlasan] = useState('');
  const [notisHantar, setNotisHantar] = useState(false);
  const [bukaProfil, setBukaProfil] = useState(false);
  const [bukaLeaderboard, setBukaLeaderboard] = useState(false);

  const senaraiMuridTapis = useMemo(() => {
    const q = carian.trim().toLowerCase();
    if (!q) return senaraiMurid;
    return senaraiMurid.filter(
      (m) =>
        m.nama.toLowerCase().includes(q) ||
        m.kelas.toLowerCase().includes(q) ||
        m.emel.toLowerCase().includes(q),
    );
  }, [senaraiMurid, carian]);

  const senaraiTapis = useMemo(() => {
    const q = carian.trim().toLowerCase();
    return rekodBertutur.filter((r) => {
      if (penapis === 'belum' && r.maklumBalasCikgu) return false;
      if (penapis === 'sudah' && !r.maklumBalasCikgu) return false;
      if (!q) return true;
      return (
        r.namaMurid.toLowerCase().includes(q) ||
        r.kelas.toLowerCase().includes(q) ||
        r.temaKod.toLowerCase().includes(q) ||
        r.tajukSoalan.toLowerCase().includes(q)
      );
    });
  }, [rekodBertutur, carian, penapis]);

  const rekodMengikutMurid = useMemo(() => {
    const muridIdMengikutEmel = new Map(
      senaraiMurid.filter((m) => m.emel.trim()).map((m) => [m.emel.trim().toLowerCase(), m.id]),
    );
    const kumpulan = new Map<string, RekodUjianBertutur[]>();
    for (const rekod of rekodBertutur) {
      const muridId = rekod.userId ?? muridIdMengikutEmel.get(rekod.emelMurid.trim().toLowerCase());
      if (!muridId) continue;
      const senarai = kumpulan.get(muridId) ?? [];
      senarai.push(rekod);
      kumpulan.set(muridId, senarai);
    }
    return kumpulan;
  }, [senaraiMurid, rekodBertutur]);

  const muridAktifId = muridDipilihId || senaraiMuridTapis.find((m) => rekodMengikutMurid.has(m.id))?.id;
  const rekodAktif = modSenarai === 'murid'
    ? (muridAktifId ? rekodMengikutMurid.get(muridAktifId)?.[0] : undefined)
    : senaraiTapis.find((r) => r.id === rekodDipilihId) ?? senaraiTapis[0];

  useEffect(() => {
    setDrafUlasan(rekodAktif?.maklumBalasCikgu?.ulasan ?? '');
    setNotisHantar(false);
  }, [rekodAktif?.id, rekodAktif?.maklumBalasCikgu?.ulasan]);

  // Statistik ringkas
  const jumlahMurid = useMemo(() => {
    const setKunci = new Set<string>();
    senaraiMurid.forEach((m) => setKunci.add((m.emel || m.nama).toLowerCase()));
    rekodBertutur.forEach((r) => setKunci.add((r.emelMurid || r.namaMurid).toLowerCase()));
    return setKunci.size;
  }, [senaraiMurid, rekodBertutur]);
  const menungguSemakan = useMemo(
    () => rekodBertutur.filter((r) => !r.maklumBalasCikgu).length,
    [rekodBertutur],
  );
  const purataMarkah = useMemo(() => {
    if (rekodBertutur.length === 0) return 0;
    const jumlah = rekodBertutur.reduce((sum, r) => sum + r.markahAkhir, 0);
    return Math.round(jumlah / rekodBertutur.length);
  }, [rekodBertutur]);

  const simpanFeedback = () => {
    if (!rekodAktif || !drafUlasan.trim()) return;
    hantarMaklumBalas(rekodAktif.id, drafUlasan, cikgu?.nama ?? 'Guru BICARA');
    setNotisHantar(true);
    window.setTimeout(() => setNotisHantar(false), 3000);
  };

  const keluar = () => {
    logKeluarCikgu();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-parchment pb-12">
      {/* Pengepala Portal Cikgu (Biru Diraja + Kuning Emas) */}
      <header className="sticky top-0 z-40 border-b-2 border-gold bg-gradient-to-r from-royal to-royal-mid text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-gold bg-white/10">
              <BookOpenCheck size={20} className="text-gold-soft" />
            </span>
            <div>
              <h1 className="font-display text-lg font-extrabold leading-tight sm:text-xl">
                Dashboard <span className="text-gold-soft">Guru BICARA</span>
              </h1>
              <p className="text-[11px] font-medium text-white/80">
                Semakan Markah, Ujian Bertutur &amp; Maklum Balas Murid
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void muatRekodDariSupabase()}
              disabled={sedangMuat}
              title="Muat semula senarai murid & markah terkini"
              className="flex items-center gap-1.5 rounded-xl border border-gold/60 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-50"
            >
              <RefreshCw size={14} className={sedangMuat ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Muat Semula</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBukaLeaderboard(true);
                void muatRekodDariSupabase();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-gold bg-gold px-3.5 py-2 text-xs font-extrabold text-royal-night shadow transition hover:bg-gold-soft"
            >
              <Trophy size={14} /> Leaderboard
            </button>
            {cikgu?.id && (
              <button
                type="button"
                onClick={() => setBukaProfil(true)}
                aria-label="Tetapan Profil"
                title="Tetapan Profil"
                className="flex items-center gap-2 rounded-xl border border-gold/60 bg-white/10 px-3 py-2 hover:bg-white/20"
              >
                <Settings size={16} className="shrink-0 text-gold-soft" />
                <span className="hidden min-w-0 max-w-40 text-left sm:block">
                  <span className="block truncate text-xs font-extrabold text-white">{cikgu.nama}</span>
                  <span className="block truncate text-[11px] text-gold-soft/90">{sekolahAktif ?? 'Sekolah belum ditetapkan'}</span>
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={keluar}
              className="flex items-center gap-1.5 rounded-xl border border-gold/60 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-gold hover:text-royal-night"
            >
              <LogOut size={14} /> Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* Penukar Seksyen Utama Guru: Semakan Murid vs Urus Soalan */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTabUtama('semakan')}
            className={cn(
              'inline-flex items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-xs font-extrabold transition',
              tabUtama === 'semakan'
                ? 'border-gold bg-royal text-gold-soft shadow-md'
                : 'border-parchment-border bg-white text-ink-soft hover:border-adventure/50 hover:text-ink',
            )}
          >
            <Users size={15} /> Semakan Markah &amp; Murid
          </button>
          <button
            type="button"
            onClick={() => setTabUtama('soalan')}
            className={cn(
              'inline-flex items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-xs font-extrabold transition',
              tabUtama === 'soalan'
                ? 'border-gold bg-royal text-gold-soft shadow-md'
                : 'border-parchment-border bg-white text-ink-soft hover:border-adventure/50 hover:text-ink',
            )}
          >
            <ClipboardList size={15} /> Urus &amp; Tambah Soalan
          </button>
        </div>

        {tabUtama === 'soalan' ? (
          <UrusSoalanPanel namaGuru={cikgu?.nama ?? 'Guru BICARA'} />
        ) : (
          <>
            {/* Notis ralat simpanan / rekod tertunda */}
            {(ralatSimpan || bilanganTertunda > 0) && (
              <div className="mb-4 flex flex-wrap items-start gap-3 rounded-2xl border-2 border-[#F5B727] bg-[#FFF7E0] p-3.5 text-[#7A4A00]">
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                <div className="flex-1 text-xs font-semibold leading-relaxed">
                  <p className="font-extrabold">
                    {bilanganTertunda > 0
                      ? `${bilanganTertunda} rekod murid masih menunggu untuk dihantar ke pelayan.`
                      : 'Simpanan rekod murid tidak berjaya sepenuhnya.'}
                  </p>
                  <p className="mt-0.5 font-medium">
                    {ralatSimpan ??
                      'Rekod disimpan setempat dan akan dihantar secara automatik apabila sambungan pulih. Klik “Muat Semula” untuk cuba sekarang.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void muatRekodDariSupabase()}
                  disabled={sedangMuat}
                  className="rounded-xl border border-[#C98A00] bg-[#F5B727] px-3 py-1.5 text-xs font-extrabold text-[#3A2412] disabled:opacity-50"
                >
                  Hantar Semula
                </button>
              </div>
            )}

            {!sedangMuat && !sekolahAktif && (
              <p role="status" className="mb-4 rounded-xl border border-gold bg-white p-4 text-sm font-semibold text-ink">
                Sekolah belum ditetapkan. Buka Tetapan Profil untuk memilih sekolah anda.
              </p>
            )}

            {/* 4 Kad Statistik Utama */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Jumlah Murid', nilai: String(jumlahMurid), ikon: Users, aksen: 'bg-royal text-gold-soft' },
                { label: 'Ujian Bertutur Dihantar', nilai: String(rekodBertutur.length), ikon: Mic, aksen: 'bg-adventure text-white' },
                { label: 'Menunggu Semakan', nilai: String(menungguSemakan), ikon: Clock, aksen: 'bg-gold text-royal-night' },
                { label: 'Purata Markah', nilai: `${purataMarkah}%`, ikon: Award, aksen: 'bg-royal-mid text-gold-soft' },
              ].map((k) => (
                <div
                  key={k.label}
                  className="flex items-center gap-3.5 rounded-2xl border-2 border-parchment-border bg-white p-4 shadow-sm"
                >
                  <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', k.aksen)}>
                    <k.ikon size={20} />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-ink-soft">{k.label}</p>
                    <p className="font-display text-2xl font-extrabold text-ink">{k.nilai}</p>
                  </div>
                </div>
              ))}
            </section>

            {/* Susun Atur 2 Lajur: Senarai Murid (Kiri) + Semakan & Feedback (Kanan) */}
            <section className="mt-6 grid gap-6 lg:grid-cols-12">
              {/* Lajur Kiri: Senarai Semua Murid & Rekod Ujian */}
              <div className="flex flex-col rounded-3xl border-2 border-parchment-border bg-white p-4 shadow-sm lg:col-span-5">
                <div className="flex items-center justify-between gap-2 pb-3">
                  <h2 className="font-display text-lg font-extrabold text-ink">
                    {modSenarai === 'murid' ? 'Murid Sekolah Anda' : 'Senarai Markah & Ujian'}
                  </h2>
                  <span className="rounded-full bg-parchment px-2.5 py-0.5 text-xs font-bold text-adventure">
                    {modSenarai === 'murid' ? `${senaraiMuridTapis.length} murid` : `${senaraiTapis.length} rekod`}
                  </span>
                </div>

                {/* Penukar Tab Utama: Semua Murid vs Rekod Ujian */}
                <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl bg-parchment p-1">
                  <button
                    type="button"
                    onClick={() => setModSenarai('murid')}
                    className={cn(
                      'rounded-lg py-1.5 text-xs font-extrabold transition',
                      modSenarai === 'murid'
                        ? 'bg-royal text-gold-soft shadow-xs'
                        : 'text-ink-soft hover:text-ink',
                    )}
                  >
                    👥 Murid Sekolah ({senaraiMurid.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setModSenarai('rekod')}
                    className={cn(
                      'rounded-lg py-1.5 text-xs font-extrabold transition',
                      modSenarai === 'rekod'
                        ? 'bg-royal text-gold-soft shadow-xs'
                        : 'text-ink-soft hover:text-ink',
                    )}
                  >
                    📝 Rekod Ujian ({rekodBertutur.length})
                  </button>
                </div>

                {/* Carian */}
                <label className="flex items-center gap-2 rounded-xl border border-parchment-border bg-parchment px-3 py-2 focus-within:border-adventure">
                  <Search size={15} className="text-ink-soft" />
                  <input
                    value={carian}
                    onChange={(e) => setCarian(e.target.value)}
                    placeholder={
                      modSenarai === 'murid'
                        ? 'Cari nama murid, kelas atau emel...'
                        : 'Cari nama murid, kelas atau tema (cth: T1)...'
                    }
                    className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-ink-soft/60"
                  />
                </label>

                {modSenarai === 'murid' ? (
                  <div className="mt-3 max-h-[600px] space-y-2.5 overflow-y-auto pr-1">
                    {senaraiMuridTapis.length === 0 ? (
                      <p className="py-10 text-center text-xs font-semibold text-ink-soft">
                        Belum ada murid berdaftar yang sepadan.
                      </p>
                    ) : (
                      senaraiMuridTapis.map((m) => {
                        const rekodMuridIni = rekodMengikutMurid.get(m.id) ?? [];
                        const rekodTerkini = rekodMuridIni[0];
                        const aktif = muridAktifId === m.id;

                        return (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={aktif}
                            onClick={() => {
                              setMuridDipilihId(m.id);
                              setRekodDipilihId(rekodTerkini?.id ?? '');
                            }}
                            className={cn(
                              'w-full rounded-2xl border-2 p-3.5 text-left transition',
                              aktif
                                ? 'border-gold bg-[#EFF6FF] shadow-md'
                                : 'border-parchment-border bg-white hover:border-adventure/40',
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-display text-sm font-extrabold text-ink">
                                  {m.nama}
                                </p>
                                <p className="truncate text-[11px] font-semibold text-ink-soft">
                                  {m.kelas} · {m.emel}
                                </p>
                              </div>
                              <span className="shrink-0 rounded-xl bg-royal px-2.5 py-1 font-display text-xs font-extrabold text-gold-soft">
                                {m.jumlahBintang} ★
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-ink-soft">
                                {rekodMuridIni.length > 0
                                  ? `${rekodMuridIni.length} aktiviti dihantar`
                                  : 'Belum hantar kuiz / bertutur'}
                              </span>
                              {rekodTerkini ? (
                                rekodTerkini.maklumBalasCikgu ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                                    <CheckCircle2 size={11} /> Sudah Disemak
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                                    <Clock size={11} /> Menunggu Feedback
                                  </span>
                                )
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-600">
                                  Akaun Aktif
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <>
                    {/* Penapis status */}
                    <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-parchment p-1">
                      {(
                        [
                          { id: 'semua', label: 'Semua' },
                          { id: 'belum', label: 'Belum Disemak' },
                          { id: 'sudah', label: 'Sudah Disemak' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setPenapis(t.id)}
                          className={cn(
                            'rounded-lg py-1.5 text-[11px] font-extrabold transition',
                            penapis === t.id
                              ? 'bg-royal text-gold-soft shadow-xs'
                              : 'text-ink-soft hover:text-ink',
                          )}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {/* Senarai kad rekod */}
                    <div className="mt-3 max-h-[600px] space-y-2.5 overflow-y-auto pr-1">
                      {senaraiTapis.length === 0 ? (
                        <p className="py-10 text-center text-xs font-semibold text-ink-soft">
                          Tiada rekod murid sepadan dengan carian anda.
                        </p>
                      ) : (
                        senaraiTapis.map((r) => {
                          const aktif = rekodAktif?.id === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setRekodDipilihId(r.id)}
                              className={cn(
                                'w-full rounded-2xl border-2 p-3.5 text-left transition',
                                aktif
                                  ? 'border-gold bg-[#EFF6FF] shadow-md'
                                  : 'border-parchment-border bg-white hover:border-adventure/40',
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-display text-sm font-extrabold text-ink">
                                    {r.namaMurid}
                                  </p>
                                  <p className="text-[11px] font-semibold text-ink-soft">
                                    {r.kelas} · {r.temaKod} — {r.tajukSoalan}
                                  </p>
                                </div>
                                <span className="rounded-xl bg-royal px-2.5 py-1 font-display text-sm font-extrabold text-gold-soft">
                                  {r.markahAkhir}%
                                </span>
                              </div>

                              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                                    {Array.from({ length: 3 }).map((_, i) => (
                                      <Star
                                        key={i}
                                        size={12}
                                        className={
                                          i < r.bintang
                                            ? 'fill-gold text-gold'
                                            : 'text-slate-300'
                                        }
                                      />
                                    ))}
                                  </span>
                                  {r.calonDipilih && (
                                    <span className="rounded-md bg-gold/30 px-2 py-0.5 font-extrabold text-royal">
                                      {r.calonDipilih}
                                    </span>
                                  )}
                                  {typeof r.markahKuiz === 'number' && (
                                    <span className="rounded-md bg-parchment px-2 py-0.5 font-bold text-adventure">
                                      Kuiz: {r.markahKuiz}%
                                    </span>
                                  )}
                                </div>

                                {r.maklumBalasCikgu ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                                    <CheckCircle2 size={11} /> Sudah Disemak
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                                    <Clock size={11} /> Menunggu Feedback
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Lajur Kanan: Butiran Ujian Bertutur & Borang Maklum Balas */}
              <div className="rounded-3xl border-2 border-parchment-border bg-white p-5 shadow-sm lg:col-span-7">
                {!rekodAktif ? (
                  <div className="flex h-full items-center justify-center py-20 text-sm text-ink-soft">
                    Pilih seorang murid di sebelah kiri untuk menyemak markah dan transkrip ujian bertutur.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Pengepala Murid */}
                    <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border-2 border-gold bg-gradient-to-r from-royal to-royal-mid p-4 text-white">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-block rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-royal-night">
                            {rekodAktif.temaKod} · {rekodAktif.kelas}
                          </span>
                          {rekodAktif.calonDipilih && (
                            <span className="inline-block rounded-full border border-gold-soft bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-gold-soft">
                              Pilihan Murid: {rekodAktif.calonDipilih}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-display text-xl font-extrabold">
                          {rekodAktif.namaMurid}
                        </h3>
                        <p className="text-xs text-white/85">{rekodAktif.tajukSoalan}</p>
                        {rekodAktif.calonDipilih &&
                          (() => {
                            const soalanRujukan = senaraiTema
                              .flatMap((t) => t.soalan)
                              .find((s) => s.id === rekodAktif.soalanId);
                            const isiRujukan = soalanRujukan?.senaraiIsi.find(
                              (i) => i.calon.toLowerCase() === rekodAktif.calonDipilih?.toLowerCase(),
                            );
                            if (!isiRujukan) return null;
                            return (
                              <p className="mt-1 text-[11px] font-semibold text-gold-soft">
                                Skop {isiRujukan.calon}: {isiRujukan.tajukIsi}
                              </p>
                            );
                          })()}
                        <p className="mt-1 text-[11px] text-gold-soft/90">
                          Dihantar pada: {rekodAktif.tarikh}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-display text-3xl font-extrabold text-gold-soft">
                          {rekodAktif.markahAkhir}%
                        </p>
                        <p className="text-xs font-bold text-white/90">{rekodAktif.gelaran}</p>
                        {typeof rekodAktif.markahKuiz === 'number' && (
                          <p className="mt-1 rounded-lg bg-white/15 px-2 py-0.5 text-[11px] font-bold">
                            Markah Kuiz: {rekodAktif.markahKuiz}%
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Pecahan Markah Rubrik */}
                    <div>
                      <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-ink-soft">
                        Pecahan Markah Rubrik Bertutur
                      </h4>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {[
                          { label: 'Struktur BICARA', nilai: rekodAktif.pecahan.struktur, maks: 40 },
                          { label: 'Penanda Wacana', nilai: rekodAktif.pecahan.wacana, maks: 20 },
                          { label: 'Isi & Kosa Kata', nilai: rekodAktif.pecahan.isi, maks: 25 },
                          { label: 'Kelancaran', nilai: rekodAktif.pecahan.kelancaran, maks: 15 },
                        ].map((p) => (
                          <div
                            key={p.label}
                            className="rounded-xl border border-parchment-border bg-parchment p-3 text-center"
                          >
                            <p className="text-[11px] font-semibold text-ink-soft">{p.label}</p>
                            <p className="mt-1 font-display text-lg font-extrabold text-royal">
                              {p.nilai}
                              <span className="text-xs font-semibold text-ink-soft">/{p.maks}</span>
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Transkrip Penuh B-I-C-A-R-A */}
                    <div>
                      <h4 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-ink-soft">
                        <Mic size={14} className="text-adventure" /> Transkrip Ujian Bertutur (B-I-C-A-R-A)
                      </h4>
                      <div className="space-y-2 rounded-2xl border border-parchment-border bg-parchment/70 p-3.5">
                        {URUTAN_LANGKAH.map((kod) => {
                          const info = formulaByKod[kod];
                          const teks = rekodAktif.transkripLangkah[kod];
                          const audioSrc = rekodAktif.audioLangkah?.[kod];
                          return (
                            <div
                              key={kod}
                              className="flex items-start gap-2.5 rounded-xl border border-parchment-border bg-white p-2.5"
                            >
                              <span
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold text-white"
                                style={{ backgroundColor: info?.warna ?? '#0D47A1' }}
                              >
                                {info?.huruf ?? kod}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[11px] font-extrabold text-ink-soft">
                                    {info?.nama ?? kod}
                                  </p>
                                  {teks && !audioSrc && (
                                    <button
                                      type="button"
                                      onClick={() => void speakCalon('Calon A', teks)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-parchment-border bg-parchment px-2 py-0.5 text-[10px] font-bold text-royal transition hover:bg-gold/25"
                                      title="Dengar bacaan teks (TTS)"
                                    >
                                      <Volume2 size={11} /> Dengar (TTS)
                                    </button>
                                  )}
                                </div>
                                {teks ? (
                                  <p className="mt-0.5 text-xs leading-relaxed text-ink">{teks}</p>
                                ) : (
                                  <p className="mt-0.5 text-xs italic text-slate-400">
                                    (Tiada rakaman transkrip bagi langkah ini)
                                  </p>
                                )}
                                {audioSrc && (
                                  <div className="mt-2 rounded-lg border border-parchment-border bg-parchment/60 p-2">
                                    <p className="mb-1 flex items-center gap-1 text-[10px] font-extrabold text-royal">
                                      <Mic size={11} className="text-adventure" /> Rakaman Suara Murid:
                                    </p>
                                    <audio controls src={audioSrc} className="h-8 w-full max-w-md" />
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Borang Hantar Maklum Balas (Feedback) */}
                    <div className="rounded-2xl border-2 border-gold bg-[#FEFCE8] p-4">
                      <h4 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-royal">
                        <MessageSquareText size={16} className="text-adventure" /> Hantar Maklum Balas (Feedback) kepada Murid
                      </h4>

                      {/* Cip ulasan pantas */}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {ULASAN_PANTAS.map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setDrafUlasan(u)}
                            className="rounded-full border border-parchment-border bg-white px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-adventure hover:bg-parchment"
                          >
                            + {u.slice(0, 42)}…
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={3}
                        value={drafUlasan}
                        onChange={(e) => setDrafUlasan(e.target.value)}
                        placeholder="Tulis ulasan, pujian atau cadangan penambahbaikan untuk murid ini..."
                        className="mt-3 w-full rounded-xl border border-parchment-border bg-white p-3 text-xs leading-relaxed text-ink outline-none focus:border-adventure"
                      />

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-semibold text-ink-soft">
                          {notisHantar ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <CheckCircle2 size={14} /> Maklum balas berjaya dihantar kepada {rekodAktif.namaMurid}!
                            </span>
                          ) : rekodAktif.maklumBalasCikgu ? (
                            <span>
                              Terakhir dikemas kini oleh <strong>{rekodAktif.maklumBalasCikgu.namaCikgu}</strong> ({rekodAktif.maklumBalasCikgu.tarikh})
                            </span>
                          ) : (
                            <span>Murid akan menerima notifikasi ini di Dashboard Peta BICARA.</span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={!drafUlasan.trim()}
                          onClick={simpanFeedback}
                          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-gold bg-royal px-4 py-2 text-xs font-extrabold text-white shadow transition hover:bg-adventure-dark disabled:opacity-40"
                        >
                          <Send size={14} className="text-gold-soft" />
                          {rekodAktif.maklumBalasCikgu ? 'Kemas Kini Feedback' : 'Hantar Feedback'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>

      {bukaProfil && cikgu?.id && (
        <TetapanProfil
          key={cikgu.id}
          userId={cikgu.id}
          emel={cikgu.emel}
          nama={cikgu.nama}
          kelasAtauPanitia={cikgu.sekolah}
          guru
          onSimpan={(nama, panitia) => useTeacherStore.setState((state) => (
            state.cikgu && state.cikgu.id === cikgu.id
              ? { cikgu: { ...state.cikgu, nama, sekolah: panitia }, sedangMuat: false }
              : state
          ))}
          onTutup={() => {
            setBukaProfil(false);
            void muatRekodDariSupabase();
          }}
        />
      )}

      {bukaLeaderboard && (
        <LeaderboardModal
          rekod={rekodBertutur}
          onMuatSemula={() => void muatRekodDariSupabase()}
          onTutup={() => setBukaLeaderboard(false)}
        />
      )}
    </div>
  );
}
