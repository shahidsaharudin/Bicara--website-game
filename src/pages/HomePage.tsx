/**
 * HomePage.tsx — 01 Laman Utama (BERASINGAN daripada Dashboard).
 * Gaya perkamen hangat selaras AGENT.md §2.1 & PRD.md §3.1.
 */
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, Mic, Sparkles, Star, Trophy, Users } from 'lucide-react';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { AvatarIntroGrid } from '@/components/avatars/AvatarIntroGrid';
import { useSenaraiTema } from '@/store/useQuestionBankStore';

const CIRI = [
  {
    ikon: BookOpen,
    warna: '#0D47A1',
    tajuk: 'Tema Bahasa Melayu KSSM',
    teks: '6 tema rasmi kurikulum dengan puluhan soalan utama berserta kosa kata & skrip panduan calon A–E.',
  },
  {
    ikon: Users,
    warna: '#D97706',
    tajuk: '3 Tahap Penguasaan',
    teks: 'Aras Rendah (skrip penuh), Aras Sederhana (frasa bantu) dan Aras Tinggi (simulasi diskusi SPM).',
  },
  {
    ikon: Mic,
    warna: '#1D84E5',
    tajuk: 'Rekod Suara & Bintang',
    teks: 'Pengesanan suara ms-MY menilai struktur B-I-C-A-R-A dan memberi bintang 1 hingga 3.',
  },
];

export function HomePage() {
  const reduce = useReducedMotion();
  const senaraiTema = useSenaraiTema();
  const jumlahSoalan = senaraiTema.reduce((total, t) => total + t.soalan.length, 0);

  return (
    <div className="min-h-screen bg-parchment">
      <PublicNavbar />

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-16">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-gold bg-gold/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-royal">
            <Sparkles size={14} className="text-amber-600" /> Permainan Interaktif Bahasa Melayu
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold leading-tight text-ink sm:text-5xl">
            Asah Kemahiran Bertutur di <span className="text-adventure">Pulau BICARA</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
            “Dari Idea, Lahir Bicara.” Kuasai formula <strong>B-I-C-A-R-A</strong> untuk Ujian
            Bertutur SPM melalui pengembaraan pulau, kuiz interaktif, dan latihan bertutur
            berasaskan pengesanan suara.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/login"
              className="rounded-2xl border-2 border-gold bg-adventure px-6 py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-adventure-dark"
            >
              Mula Pengembaraan
            </Link>
            <Link
              to="/peta"
              className="rounded-2xl border-2 border-gold bg-gold/20 px-6 py-3 text-sm font-extrabold text-royal transition hover:bg-gold/35"
            >
              Lihat Peta Pulau
            </Link>
          </div>

          <dl className="mt-8 grid grid-cols-3 gap-4">
            {[
              { nilai: '6', label: 'Tema Kurikulum' },
              { nilai: String(jumlahSoalan), label: 'Soalan Utama' },
              { nilai: '3', label: 'Aras Kesukaran' },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border-2 border-parchment-border bg-parchment-card p-3 text-center shadow-xs">
                <dt className="font-display text-2xl font-extrabold text-adventure">{s.nilai}</dt>
                <dd className="text-[11px] font-semibold text-ink-soft">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <motion.div
          animate={reduce ? undefined : { y: [0, -8, 0] }}
          transition={reduce ? undefined : { repeat: Infinity, duration: 4, ease: 'easeInOut' }}
          className="relative"
        >
          <div className="overflow-hidden rounded-3xl border-4 border-gold bg-parchment-card shadow-2xl">
            <img
              src="/assets/bicara_homepage_banner.jpg"
              alt="BICARA — Dari Idea, Lahir Bicara"
              className="w-full object-cover"
              style={{ aspectRatio: '3 / 1' }}
            />
          </div>
          <div className="absolute -bottom-4 -left-4 flex items-center gap-2 rounded-2xl border-2 border-gold bg-royal px-4 py-2 shadow-lg">
            <Trophy size={20} className="text-gold-soft" />
            <span className="text-xs font-bold text-white">Sijil Digital di Istana Juara</span>
          </div>
        </motion.div>
      </section>

      {/* 3 Kad Ciri Utama */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="grid gap-5 md:grid-cols-3">
          {CIRI.map((c) => (
            <div key={c.tajuk} className="parchment-card p-5">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${c.warna}1A`, color: c.warna }}
              >
                <c.ikon size={22} />
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-ink">{c.tajuk}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{c.teks}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cara Bermain + Avatar */}
      <section id="cara-bermain" className="bg-parchment-card/60 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="font-display text-3xl font-extrabold text-ink">Kenali 6 Wira BICARA</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-ink-soft">
              Setiap huruf dalam formula BICARA mempunyai watak dan penanda wacana tersendiri.
            </p>
          </div>
          <AvatarIntroGrid className="mt-8" />
        </div>
      </section>

      {/* Tema */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="text-center font-display text-3xl font-extrabold text-ink">
          6 Tema Pulau BICARA
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {senaraiTema.map((tema) => (
            <div key={tema.id} className="parchment-card flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-adventure/10 font-display text-lg font-extrabold text-adventure">
                {tema.kodPin}
              </span>
              <div>
                <p className="font-display text-sm font-bold text-ink">
                  {tema.namaTema.replace(/^TEMA \d+:\s*/, '')}
                </p>
                <p className="text-[11px] text-ink-soft">{tema.lokasiPeta}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t-2 border-gold/80 bg-royal py-8 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 text-center sm:px-6">
          <div className="flex items-center gap-2">
            <Star size={16} className="fill-gold text-gold" />
            <span className="font-display text-lg font-extrabold text-white">
              BI<span className="text-gold-soft">CARA</span>
            </span>
            <Star size={16} className="fill-gold text-gold" />
          </div>
          <p className="text-xs text-white/80">Dari Idea, Lahir Bicara — Tingkatan 4 &amp; Tingkatan 5</p>
        </div>
      </footer>
    </div>
  );
}
