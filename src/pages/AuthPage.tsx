/**
 * AuthPage.tsx — 02A Log Masuk & 02B Daftar Akaun (Split-Screen).
 * Panel jenama kiri #0E4B6E → #164234, kad borang kanan dengan tab penukar.
 * Selaras AGENT.md §2.1 & PRD.md §3.2.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpenCheck, GraduationCap, KeyRound, Mail, School, Sparkles, User } from 'lucide-react';
import { useGameStore } from '@/store/useGameStore';
import { useTeacherStore } from '@/store/useTeacherStore';
import {
  daftarAkaunSupabase,
  logMasukSupabase,
  masukPantasSupabase,
  type ProfilSupabase,
} from '@/lib/supabaseService';
import { cn } from '@/lib/cn';

type Tab = 'masuk' | 'daftar';
type Peranan = 'murid' | 'cikgu';

export function AuthPage() {
  const lokasi = useLocation();
  const navigate = useNavigate();
  const daftar = useGameStore((s) => s.daftar);
  const logMasuk = useGameStore((s) => s.logMasuk);
  const muatKemajuanDariSupabase = useGameStore((s) => s.muatKemajuanDariSupabase);
  const logMasukCikgu = useTeacherStore((s) => s.logMasukCikgu);
  const muatRekodDariSupabase = useTeacherStore((s) => s.muatRekodDariSupabase);

  const tabAwal: Tab = lokasi.pathname === '/daftar' ? 'daftar' : 'masuk';
  const [tab, setTab] = useState<Tab>(tabAwal);
  const [peranan, setPeranan] = useState<Peranan>('murid');
  const [nama, setNama] = useState('');
  const [kelas, setKelas] = useState('');
  const [emel, setEmel] = useState('');
  const [kataLaluan, setKataLaluan] = useState('');
  const [ralat, setRalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [sedangProses, setSedangProses] = useState(false);

  const tukarTab = (t: Tab) => {
    setTab(t);
    setRalat(null);
    setInfo(null);
    navigate(t === 'daftar' ? '/daftar' : '/login', { replace: true });
  };

  const teruskanDenganProfil = async (profil: ProfilSupabase, adalahDaftar: boolean) => {
    if (profil.peranan === 'cikgu') {
      logMasukCikgu({
        id: profil.id,
        nama: profil.nama,
        sekolah: profil.kelasAtauSekolah,
        emel: profil.emel,
      });
      await muatRekodDariSupabase();
      navigate('/cikgu');
    } else {
      const profilPelajar = {
        id: profil.id,
        nama: profil.nama,
        kelas: profil.kelasAtauSekolah,
        emel: profil.emel,
      };
      if (adalahDaftar) daftar(profilPelajar);
      else logMasuk(profilPelajar);
      await muatKemajuanDariSupabase(profil.id);
      navigate('/peta');
    }
  };

  const masukPantas = async () => {
    setRalat(null);
    setInfo(null);
    setSedangProses(true);
    try {
      const res = await masukPantasSupabase(peranan);
      if (res.ralat || !res.profil) {
        setRalat(res.ralat ?? 'Gagal masuk pantas. Sila pastikan Supabase Auth aktif.');
        return;
      }
      await teruskanDenganProfil(res.profil, false);
    } finally {
      setSedangProses(false);
    }
  };

  const hantar = async (e: FormEvent) => {
    e.preventDefault();
    setRalat(null);
    setInfo(null);

    if (tab === 'daftar' && !nama.trim()) {
      setRalat('Sila masukkan nama penuh anda.');
      return;
    }
    if (!emel.trim() || !kataLaluan.trim()) {
      setRalat('Sila lengkapkan ID Pengguna / Emel dan kata laluan.');
      return;
    }
    if (tab === 'daftar' && kataLaluan.length < 6) {
      setRalat('Kata laluan mestilah sekurang-kurangnya 6 aksara.');
      return;
    }

    setSedangProses(true);
    try {
      if (tab === 'daftar') {
        const res = await daftarAkaunSupabase({
          peranan,
          nama: nama.trim(),
          kelasAtauSekolah:
            kelas.trim() || (peranan === 'cikgu' ? 'Panitia Bahasa Melayu' : '4 Bestari'),
          emel: emel.trim(),
          kataLaluan,
        });
        if (res.ralat) {
          setRalat(res.ralat);
          return;
        }
        if (res.perlukanPengesahanEmel) {
          setInfo(
            'Pendaftaran berjaya! Sila semak emel anda untuk pengesahan sebelum log masuk.',
          );
          return;
        }
        if (res.profil) {
          await teruskanDenganProfil(res.profil, true);
        }
        return;
      }

      const res = await logMasukSupabase(emel.trim(), kataLaluan, peranan);
      if (res.ralat || !res.profil) {
        setRalat(
          res.ralat ??
          'Kata laluan salah atau akaun ini belum didaftarkan. Sila semak kata laluan anda atau klik "Daftar di sini".',
        );
        return;
      }

      await teruskanDenganProfil(res.profil, false);
    } finally {
      setSedangProses(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Panel jenama kiri */}
      <div className="relative flex flex-col justify-between bg-gradient-to-br from-ocean to-forest p-8 text-white lg:w-1/2">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white/90 hover:text-white"
          >
            <ArrowLeft size={16} /> Kembali ke Laman Utama
          </Link>
          <div className="mt-8 flex items-center gap-3">
            <img src="/assets/bicara_microphone.png" alt="BICARA" className="h-12 w-12 object-contain" />
            <div>
              <h1 className="font-display text-3xl font-extrabold">BICARA</h1>
              <p className="text-sm text-white/80">Dari Idea, Lahir Bicara</p>
            </div>
          </div>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-white/85">
            Sertai pengembaraan Pulau BICARA — kuasai 6 langkah formula bertutur Bahasa Melayu
            untuk Ujian Bertutur SPM.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-white/20 shadow-2xl">
          <img src="/island-map-v3.jpg" alt="Pratonton Peta Pulau BICARA" className="w-full object-cover" />
        </div>
      </div>

      {/* Kad borang kanan */}
      <div className="flex flex-1 items-center justify-center bg-parchment p-6">
        <div className="w-full max-w-md rounded-3xl border border-parchment-border bg-parchment-card p-6 shadow-xl">
          {/* Pemilih Peranan: Murid / Cikgu */}
          <div className="mb-4 grid grid-cols-2 gap-2">
            {(
              [
                { id: 'murid', label: 'Akaun Murid', ikon: GraduationCap },
                { id: 'cikgu', label: 'Akaun Cikgu', ikon: BookOpenCheck },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPeranan(p.id);
                  setRalat(null);
                }}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-xs font-extrabold transition',
                  peranan === p.id
                    ? 'border-gold bg-royal text-white shadow-md'
                    : 'border-parchment-border bg-parchment text-ink-soft hover:border-adventure/50',
                )}
              >
                <p.ikon size={16} className={peranan === p.id ? 'text-gold-soft' : 'text-ink-soft'} />
                {p.label}
              </button>
            ))}
          </div>

          {/* Tab penukar */}
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-parchment p-1">
            {(['masuk', 'daftar'] as Tab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => tukarTab(t)}
                className={cn(
                  'rounded-xl py-2 text-sm font-bold transition',
                  tab === t ? 'bg-adventure text-white shadow' : 'text-ink-soft hover:text-ink',
                )}
              >
                {t === 'masuk' ? 'Log Masuk' : 'Daftar Akaun'}
              </button>
            ))}
          </div>

          <h2 className="font-display text-2xl font-extrabold text-ink">
            {peranan === 'cikgu'
              ? tab === 'masuk'
                ? 'Portal Cikgu BICARA'
                : 'Daftar Akaun Cikgu'
              : tab === 'masuk'
                ? 'Selamat Kembali!'
                : 'Cipta Akaun Pelajar'}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {peranan === 'cikgu'
              ? 'Semak markah murid, transkrip ujian bertutur & hantar maklum balas.'
              : tab === 'masuk'
                ? 'Masuk untuk menyambung pengembaraan anda.'
                : 'Isi butiran untuk mula bermain di Pulau BICARA.'}
          </p>

          <form onSubmit={hantar} className="mt-5 space-y-4">
            {tab === 'daftar' && (
              <>
                <Medan ikon={<User size={16} />} label={peranan === 'cikgu' ? 'Nama Penuh Cikgu' : 'Nama Penuh'}>
                  <input
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder={peranan === 'cikgu' ? 'cth: Cikgu Farah binti Razak' : 'cth: Nur Aisyah binti Ahmad'}
                    className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/50"
                  />
                </Medan>
                <Medan ikon={<School size={16} />} label={peranan === 'cikgu' ? 'Sekolah / Panitia' : 'Kelas'}>
                  <input
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    placeholder={peranan === 'cikgu' ? 'cth: SMK Seri Murni (Panitia BM)' : 'cth: 4 Bestari / 5 Bestari'}
                    className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/50"
                  />
                </Medan>
              </>
            )}
            <Medan ikon={<Mail size={16} />} label={peranan === 'cikgu' ? 'ID Pengguna / Emel Cikgu' : 'ID Pengguna / Emel Pelajar'}>
              <input
                type="text"
                value={emel}
                onChange={(e) => setEmel(e.target.value)}
                placeholder={peranan === 'cikgu' ? 'cth: cikgufarah atau cikgu@sekolah.edu.my' : 'cth: shahid atau pelajar@sekolah.edu.my'}
                className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/50"
              />
            </Medan>
            <Medan ikon={<KeyRound size={16} />} label="Kata Laluan (min. 6 aksara)">
              <input
                type="password"
                value={kataLaluan}
                onChange={(e) => setKataLaluan(e.target.value)}
                placeholder="cth: 123456"
                className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/50"
              />
            </Medan>

            {ralat && (
              <p className="rounded-lg bg-step-b/10 px-3 py-2 text-xs font-semibold text-step-b">
                {ralat}
              </p>
            )}
            {info && (
              <p className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {info}
              </p>
            )}

            <button
              type="submit"
              disabled={sedangProses}
              className="w-full rounded-2xl border-2 border-gold bg-adventure py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-adventure-dark disabled:opacity-60"
            >
              {sedangProses
                ? 'Menyambung ke Supabase...'
                : peranan === 'cikgu'
                  ? tab === 'masuk'
                    ? 'Masuk ke Dashboard Cikgu'
                    : 'Daftar & Buka Dashboard Cikgu'
                  : tab === 'masuk'
                    ? 'Log Masuk'
                    : 'Daftar & Mula Bermain'}
            </button>
          </form>

          {/* Masuk Pantas 1-Klik */}
          <div className="mt-4 border-t border-parchment-border pt-4">
            <button
              type="button"
              disabled={sedangProses}
              onClick={() => void masukPantas()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-gold bg-gold/25 py-2.5 text-xs font-extrabold text-royal transition hover:bg-gold/45 disabled:opacity-60"
            >
              <Sparkles size={15} className="text-amber-600" />
              {peranan === 'cikgu'
                ? 'Masuk Pantas Cikgu (1-Klik)'
                : 'Masuk Pantas Murid (1-Klik)'}
            </button>
          </div>

          <p className="mt-4 text-center text-xs text-ink-soft">
            {tab === 'masuk' ? 'Belum ada akaun? ' : 'Sudah ada akaun? '}
            <button
              type="button"
              onClick={() => tukarTab(tab === 'masuk' ? 'daftar' : 'masuk')}
              className="font-bold text-adventure underline"
            >
              {tab === 'masuk' ? 'Daftar di sini' : 'Log masuk di sini'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

function Medan({
  ikon,
  label,
  children,
}: {
  ikon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-ink-soft">
        {label}
      </span>
      <span className="flex items-center gap-2 rounded-xl border border-parchment-border bg-parchment px-3 py-2.5 focus-within:border-adventure">
        <span className="text-ink-soft">{ikon}</span>
        {children}
      </span>
    </label>
  );
}
