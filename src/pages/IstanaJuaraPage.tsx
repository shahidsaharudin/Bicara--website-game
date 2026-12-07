/**
 * IstanaJuaraPage.tsx — Dewan Pencapaian (Achievements), Lencana Wira & Sijil Digital Juara BICARA.
 * Mengira pangkat pelajar, 12 lencana pencapaian dinamik daripada bintang & markah kuiz,
 * rumusan 6 tema mengikut 3 aras, serta Sijil Digital boleh cetak.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Award,
  Brain,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Map as MapIcon,
  Mic,
  Printer,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { GameTopHeader } from '@/components/layout/GameTopHeader';
import { StarRating } from '@/components/common/StarRating';
import { BINTANG_MAKSIMUM } from '@/data/bicaraData';
import { useSenaraiTema } from '@/store/useQuestionBankStore';
import {
  istanaTerbuka,
  jumlahBintang,
  kemajuanKeseluruhan,
  useGameStore,
} from '@/store/useGameStore';
import { cn } from '@/lib/cn';
import { soundManager } from '@/engines/audio/soundManager';
import type { Bintang } from '@/types/bicara';

type PenapisLencana = 'semua' | 'terbuka' | 'terkunci';

interface LencanaPencapaian {
  id: string;
  kategori: 'tema' | 'khas';
  ikon: string;
  tajuk: string;
  syarat: string;
  warna: string;
  semasa: number;
  sasaran: number;
  terbuka: boolean;
}

function dapatkanGelaran(totalBintang: number) {
  if (totalBintang >= 48) return { tahap: 5, nama: 'Juara Agung BICARA', warna: '#FFD426', sasaranSeterusnya: 54 };
  if (totalBintang >= 36) return { tahap: 4, nama: 'Tokoh Wacana', warna: '#A855F7', sasaranSeterusnya: 48 };
  if (totalBintang >= 18) return { tahap: 3, nama: 'Pemidato Pulau', warna: '#3B82F6', sasaranSeterusnya: 36 };
  if (totalBintang >= 6) return { tahap: 2, nama: 'Penutur Berkeyakinan', warna: '#23B26D', sasaranSeterusnya: 18 };
  return { tahap: 1, nama: 'Perintis BICARA', warna: '#F5931E', sasaranSeterusnya: 6 };
}

const META_LENCANA_TEMA: Record<string, { ikon: string; tajuk: string; warna: string }> = {
  T1: { ikon: '🏥', tajuk: 'Wira Kesihatan', warna: '#23B26D' },
  T2: { ikon: '🇲🇾', tajuk: 'Wira Perpaduan', warna: '#E63946' },
  T3: { ikon: '🏮', tajuk: 'Wira Warisan', warna: '#F6B91A' },
  T4: { ikon: '🌿', tajuk: 'Wira Kelestarian', warna: '#1D84E5' },
  T5: { ikon: '💼', tajuk: 'Wira Usahawan', warna: '#F5931E' },
  T6: { ikon: '🎓', tajuk: 'Wira Cemerlang', warna: '#8B3DFF' },
};

export function IstanaJuaraPage() {
  const senaraiTema = useSenaraiTema();
  const pelajar = useGameStore((s) => s.pelajar);
  const bintang = useGameStore((s) => s.bintang);
  const kuizMarkah = useGameStore((s) => s.kuizMarkah);
  const [penapis, setPenapis] = useState<PenapisLencana>('semua');

  const total = jumlahBintang(bintang);
  const terbuka = istanaTerbuka(bintang);
  const kemajuan = Math.round(kemajuanKeseluruhan(bintang) * 100);
  const gelaran = dapatkanGelaran(total);

  const nilaiKuiz = Object.values(kuizMarkah);
  const purataKuiz =
    nilaiKuiz.length > 0
      ? Math.round(nilaiKuiz.reduce((a, b) => a + b, 0) / nilaiKuiz.length)
      : 0;

  const soalanSelesaiCount = useMemo(
    () => Object.values(bintang).filter((b) => b > 0).length,
    [bintang],
  );

  const temaSelesaiCount = useMemo(
    () =>
      senaraiTema.filter((tema) =>
        tema.soalan.some((s) => (bintang[s.id] ?? 0) > 0),
      ).length,
    [bintang],
  );

  // Bina 12 Lencana Pencapaian dinamik
  const senaraiLencana = useMemo<LencanaPencapaian[]>(() => {
    const lencanaTema: LencanaPencapaian[] = senaraiTema.map((tema) => {
      const meta = META_LENCANA_TEMA[tema.kodPin] ?? {
        ikon: '⭐',
        tajuk: `Wira ${tema.kodPin}`,
        warna: '#F5B727',
      };
      const bintangTema = tema.soalan.reduce((sum, s) => sum + (bintang[s.id] ?? 0), 0);
      const maksTema = tema.soalan.length * 3;
      return {
        id: `lencana-${tema.id}`,
        kategori: 'tema',
        ikon: meta.ikon,
        tajuk: meta.tajuk,
        syarat: `Kumpul bintang pada ${tema.kodPin} (${tema.namaTema.replace(/^TEMA \d+:\s*/, '')})`,
        warna: meta.warna,
        semasa: bintangTema,
        sasaran: maksTema,
        terbuka: bintangTema >= 1,
      };
    });

    const adaTigaBintang = Object.values(bintang).filter((b) => b === 3).length;
    const kuizCemerlang = nilaiKuiz.filter((m) => m >= 80).length;
    const arasTinggiSelesai = senaraiTema.filter((t) => {
      const s3 = t.soalan.find((q) => q.aras === 'tinggi');
      return s3 ? (bintang[s3.id] ?? 0) > 0 : false;
    }).length;

    const lencanaKhas: LencanaPencapaian[] = [
      {
        id: 'suara-pertama',
        kategori: 'khas',
        ikon: '🎤',
        tajuk: 'Suara Pertama',
        syarat: 'Selesaikan latihan bertutur pertama anda di Pulau BICARA.',
        warna: '#E63946',
        semasa: Math.min(1, soalanSelesaiCount),
        sasaran: 1,
        terbuka: soalanSelesaiCount >= 1,
      },
      {
        id: 'bintang-sempurna',
        kategori: 'khas',
        ikon: '🌟',
        tajuk: 'Bintang Sempurna',
        syarat: 'Raih 3/3 bintang penuh pada mana-mana cabaran bertutur.',
        warna: '#F6B91A',
        semasa: Math.min(1, adaTigaBintang),
        sasaran: 1,
        terbuka: adaTigaBintang >= 1,
      },
      {
        id: 'cendekiawan-kuiz',
        kategori: 'khas',
        ikon: '🧠',
        tajuk: 'Cendekiawan Kuiz',
        syarat: 'Capai sekurang-kurangnya 80% dalam mana-mana Kuiz Interaktif.',
        warna: '#1D84E5',
        semasa: Math.min(1, kuizCemerlang),
        sasaran: 1,
        terbuka: kuizCemerlang >= 1,
      },
      {
        id: 'penakluk-tinggi',
        kategori: 'khas',
        ikon: '🔥',
        tajuk: 'Penakluk Aras Tinggi',
        syarat: 'Selesaikan sekurang-kurangnya 1 soalan cabaran Aras Tinggi.',
        warna: '#F5931E',
        semasa: Math.min(1, arasTinggiSelesai),
        sasaran: 1,
        terbuka: arasTinggiSelesai >= 1,
      },
      {
        id: 'penjelajah-6-tema',
        kategori: 'khas',
        ikon: '🗺️',
        tajuk: 'Penjelajah 6 Tema',
        syarat: 'Kumpul bintang merentasi kesemua 6 tema Pulau BICARA (T1–T6).',
        warna: '#23B26D',
        semasa: temaSelesaiCount,
        sasaran: senaraiTema.length,
        terbuka: temaSelesaiCount >= senaraiTema.length,
      },
      {
        id: 'juara-agung',
        kategori: 'khas',
        ikon: '👑',
        tajuk: 'Juara Agung Istana',
        syarat: 'Selesaikan semua 18 soalan untuk membuka Sijil Digital Juara BICARA.',
        warna: '#8B3DFF',
        semasa: soalanSelesaiCount,
        sasaran: 18,
        terbuka,
      },
    ];

    return [...lencanaKhas, ...lencanaTema];
  }, [bintang, nilaiKuiz, soalanSelesaiCount, temaSelesaiCount, terbuka]);

  const lencanaTerbukaCount = senaraiLencana.filter((l) => l.terbuka).length;
  const lencanaDitapis = senaraiLencana.filter((l) => {
    if (penapis === 'terbuka') return l.terbuka;
    if (penapis === 'terkunci') return !l.terbuka;
    return true;
  });

  const raiPencapaian = () => {
    soundManager.playSfx('fanfare');
    void confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#072B6B] via-[#0D449B] to-[#062458] pb-16 text-white">
      <GameTopHeader />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/peta"
            className="inline-flex items-center gap-2 rounded-xl border border-gold/50 bg-[#123982] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#19479C]"
          >
            <ArrowLeft size={15} /> Kembali ke Peta Pulau
          </Link>
          {lencanaTerbukaCount > 0 && (
            <button
              type="button"
              onClick={raiPencapaian}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFD426]/60 bg-[#FFD426]/15 px-3.5 py-2 text-xs font-extrabold text-[#FFD426] transition hover:bg-[#FFD426]/25"
            >
              <Sparkles size={14} /> Rai Pencapaian!
            </button>
          )}
        </div>

        {/* 1. Sepanduk Pangkat & Statistik Istana Juara */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 rounded-3xl border-2 border-[#FFD426] bg-gradient-to-r from-[#092154] via-[#133A86] to-[#2B1D66] p-6 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FFD426] bg-[#5B2C9E] shadow-[0_0_24px_rgba(255,212,38,0.45)]">
                <Crown size={34} className="text-[#FFD426]" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD426]/20 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FFD426]">
                  Tahap {gelaran.tahap} · Istana Juara BICARA
                </span>
                <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
                  {gelaran.nama}
                </h1>
                <p className="text-xs text-white/75">
                  {pelajar?.nama ?? 'Pelajar BICARA'} · {pelajar?.kelas ?? 'Tingkatan 4 / 5'}
                </p>
              </div>
            </div>

            {/* 4 Kad Statistik Utama */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center">
                <Star size={18} className="mx-auto fill-[#FFD426] text-[#FFD426]" />
                <p className="mt-1 font-display text-lg font-extrabold">
                  {total}/{BINTANG_MAKSIMUM}
                </p>
                <p className="text-[10px] font-bold uppercase text-white/70">Bintang</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center">
                <Award size={18} className="mx-auto text-[#6BE385]" />
                <p className="mt-1 font-display text-lg font-extrabold">
                  {lencanaTerbukaCount}/{senaraiLencana.length}
                </p>
                <p className="text-[10px] font-bold uppercase text-white/70">Lencana</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center">
                <MapIcon size={18} className="mx-auto text-[#38BDF8]" />
                <p className="mt-1 font-display text-lg font-extrabold">
                  {temaSelesaiCount}/{senaraiTema.length}
                </p>
                <p className="text-[10px] font-bold uppercase text-white/70">Tema Aktif</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center">
                <Brain size={18} className="mx-auto text-[#F472B6]" />
                <p className="mt-1 font-display text-lg font-extrabold">{purataKuiz}%</p>
                <p className="text-[10px] font-bold uppercase text-white/70">Purata Kuiz</p>
              </div>
            </div>
          </div>

          {/* Bar Kemajuan Keseluruhan */}
          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs font-bold text-white/85">
              <span>Kemajuan Keseluruhan Istana Juara ({soalanSelesaiCount}/18 soalan selesai)</span>
              <span className="text-[#FFD426]">{kemajuan}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#23B26D] via-[#FFD426] to-[#F5931E] transition-all duration-500"
                style={{ width: `${Math.max(4, kemajuan)}%` }}
              />
            </div>
          </div>
        </motion.section>

        {/* 2. Dewan Lencana Pencapaian (12 Achievements) */}
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#FFD426]">
                Lencana Pencapaian ({lencanaTerbukaCount}/{senaraiLencana.length})
              </h2>
              <p className="text-xs text-white/75">
                Lengkapkan latihan bertutur dan kuiz untuk membuka kesemua lencana wira BICARA.
              </p>
            </div>

            {/* Penapis Lencana */}
            <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#092154]/80 p-1">
              {(
                [
                  { id: 'semua', label: `Semua (${senaraiLencana.length})` },
                  { id: 'terbuka', label: `Terbuka (${lencanaTerbukaCount})` },
                  { id: 'terkunci', label: `Terkunci (${senaraiLencana.length - lencanaTerbukaCount})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPenapis(t.id)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                    penapis === t.id
                      ? 'bg-[#FFD426] text-[#091F4F]'
                      : 'text-white/75 hover:bg-white/10 hover:text-white',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lencanaDitapis.map((l) => {
              const peratus = Math.min(100, Math.round((l.semasa / Math.max(1, l.sasaran)) * 100));
              return (
                <div
                  key={l.id}
                  className={cn(
                    'relative flex flex-col justify-between rounded-2xl border-2 p-4 transition',
                    l.terbuka
                      ? 'border-[#FFD426] bg-white text-[#0B2252] shadow-[0_8px_24px_rgba(255,212,38,0.22)]'
                      : 'border-white/15 bg-white/8 text-white/85',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-sm',
                        !l.terbuka && 'grayscale opacity-65',
                      )}
                      style={{ backgroundColor: `${l.warna}24`, border: `2px solid ${l.warna}` }}
                    >
                      {l.ikon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate font-display text-sm font-extrabold">{l.tajuk}</h3>
                        {l.terbuka ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-extrabold text-[#15803D]">
                            <CheckCircle2 size={11} /> Terbuka
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/60">
                            <Lock size={10} /> Terkunci
                          </span>
                        )}
                      </div>
                      <p
                        className={cn(
                          'mt-1 text-xs leading-snug',
                          l.terbuka ? 'text-slate-600' : 'text-white/65',
                        )}
                      >
                        {l.syarat}
                      </p>
                    </div>
                  </div>

                  {/* Bar kemajuan lencana */}
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[10px] font-bold">
                      <span className={l.terbuka ? 'text-slate-500' : 'text-white/60'}>Kemajuan</span>
                      <span className={l.terbuka ? 'text-[#2E8B3C]' : 'text-[#FFD426]'}>
                        {l.semasa} / {l.sasaran}
                      </span>
                    </div>
                    <div
                      className={cn(
                        'h-2 w-full overflow-hidden rounded-full',
                        l.terbuka ? 'bg-slate-200' : 'bg-white/15',
                      )}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${peratus}%`, backgroundColor: l.warna }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Sijil Digital Istana Juara */}
        <section className="mt-8">
          {!terbuka ? (
            <div className="rounded-3xl border-2 border-dashed border-[#FFD426]/50 bg-[#092154]/80 p-7 text-center backdrop-blur">
              <Lock size={38} className="mx-auto text-[#FFD426]" />
              <h2 className="mt-3 font-display text-2xl font-extrabold text-white">
                Sijil Digital Juara BICARA Terkunci
              </h2>
              <p className="mx-auto mt-1.5 max-w-lg text-xs text-white/80 sm:text-sm">
                Kumpul sekurang-kurangnya 1 bintang pada kesemua <strong>18 soalan</strong> (kini{' '}
                <strong>{soalanSelesaiCount}/18</strong>) untuk membuka dan mencetak Sijil Digital
                rasmi anda.
              </p>
              <Link
                to="/peta"
                className="mt-5 inline-flex items-center gap-2 rounded-2xl border-2 border-[#FFD426] bg-[#2E8B3C] px-6 py-2.5 text-sm font-extrabold text-white shadow-lg transition hover:bg-[#23702F]"
              >
                <Flame size={16} /> Sambung Pengembaraan →
              </Link>
            </div>
          ) : (
            <BlokSijil
              nama={pelajar?.nama ?? 'Pelajar BICARA'}
              kelas={pelajar?.kelas ?? 'Tingkatan 4 / 5'}
              total={total}
              purataKuiz={purataKuiz}
            />
          )}
        </section>

        {/* 4. Rumusan Pencapaian Mengikut Tema */}
        <BlokRumusan bintang={bintang} />
      </div>
    </div>
  );
}

function BlokSijil({
  nama,
  kelas,
  total,
  purataKuiz,
}: {
  nama: string;
  kelas: string;
  total: number;
  purataKuiz: number;
}) {
  return (
    <>
      <div
        id="sijil-bicara"
        className="overflow-hidden rounded-3xl border-4 border-gold bg-parchment-card p-8 text-center shadow-2xl"
      >
        <div className="flex items-center justify-center gap-2">
          <Trophy size={26} className="text-gold" />
          <span className="font-display text-lg font-extrabold text-ink">ISTANA JUARA BICARA</span>
          <Trophy size={26} className="text-gold" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.3em] text-ink-soft">
          Sijil Penguasaan Bertutur
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold text-adventure">{nama}</h1>
        <p className="mt-1 text-sm text-ink-soft">{kelas}</p>

        <div className="mx-auto my-6 h-px w-40 bg-parchment-border" />

        <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-soft">
          Dengan ini diiktiraf telah menguasai formula <strong>B-I-C-A-R-A</strong> (Beri Pendapat,
          Idea Utama, Contoh, Alasan, Rumusan, Ayat Penghubung) dalam latihan bertutur Bahasa Melayu
          merentasi 6 tema kurikulum KSSM/SPM.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
          <div>
            <p className="font-display text-3xl font-extrabold text-ink">
              {total}/{BINTANG_MAKSIMUM}
            </p>
            <p className="text-[11px] uppercase text-ink-soft">Jumlah Bintang</p>
          </div>
          <div>
            <p className="font-display text-3xl font-extrabold text-ink">{purataKuiz}%</p>
            <p className="text-[11px] uppercase text-ink-soft">Purata Kuiz</p>
          </div>
          <div>
            <StarRating bintang={3} saiz={26} />
            <p className="mt-1 text-[11px] uppercase text-ink-soft">Juara BICARA</p>
          </div>
        </div>

        <p className="mt-6 text-xs text-ink-soft">
          “Dari Idea, Lahir Bicara” · {new Date().toLocaleDateString('ms-MY')}
        </p>
      </div>

      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-2xl border border-gold bg-gold px-6 py-3 text-sm font-extrabold text-royal-night shadow-lg"
        >
          <Printer size={18} /> Cetak / Simpan Sijil Digital
        </button>
      </div>
    </>
  );
}

function BlokRumusan({ bintang }: { bintang: Record<string, Bintang> }) {
  const senaraiTema = useSenaraiTema();
  return (
    <div className="mt-8 rounded-3xl border border-white/15 bg-[#092154]/80 p-5 backdrop-blur">
      <h2 className="font-display text-xl font-extrabold text-[#FFD426]">
        Rumusan Pencapaian Mengikut Tema
      </h2>
      <div className="mt-4 space-y-3">
        {senaraiTema.map((tema) => {
          const temaBintang = tema.soalan.reduce((sum, s) => sum + (bintang[s.id] ?? 0), 0);
          const purata = Math.round(temaBintang / Math.max(1, tema.soalan.length)) as Bintang;
          return (
            <div
              key={tema.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
            >
              <div>
                <p className="text-sm font-bold text-white">
                  {tema.kodPin} · {tema.namaTema.replace(/^TEMA \d+:\s*/, '')}
                </p>
                <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-white/70">
                  {tema.soalan.map((q) => (
                    <span key={q.id} className="rounded bg-white/10 px-2 py-0.5">
                      {q.labelAras}: {bintang[q.id] ?? 0}/3★
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-gold-soft">
                  {temaBintang} / {tema.soalan.length * 3}
                </span>
                <StarRating bintang={purata} saiz={16} />
                <Link
                  to={`/permainan?tema=${tema.id}${tema.soalan[0] ? `&soalan=${tema.soalan[0].id}` : ''}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-gold/50 bg-gold/15 px-3 py-1.5 text-xs font-bold text-[#FFD426] transition hover:bg-gold/30"
                >
                  <Mic size={13} /> Main
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
