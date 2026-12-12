/**
 * App.tsx — Susunan laluan halaman awam vs dunia permainan.
 * Selaras DEVELOPMENT.md §2 & PRD.md §3.
 */
import { useEffect, useState, type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
  useSearchParams,
  Link,
} from 'react-router-dom';
import { HomePage } from '@/pages/HomePage';
import { AuthPage } from '@/pages/AuthPage';
import { IslandDashboardPage } from '@/pages/IslandDashboardPage';
import { KuizInteraktifPage } from '@/pages/KuizInteraktifPage';
import { PermainanBicaraPage } from '@/pages/PermainanBicaraPage';
import { IstanaJuaraPage } from '@/pages/IstanaJuaraPage';
import { TeacherDashboardPage } from '@/pages/TeacherDashboardPage';
import { AudioControlWidget } from '@/components/common/AudioControlWidget';
import { useGameStore } from '@/store/useGameStore';
import { useTeacherStore } from '@/store/useTeacherStore';
import { useQuestionBankStore, useSenaraiTema } from '@/store/useQuestionBankStore';
import { kiraStatusTema, pesanTemaTerkunci, PESAN_ARAS_TERKUNCI, rekodMilikPelajar } from '@/lib/statusAras';
import { dapatkanSesiSupabase } from '@/lib/supabaseService';

/** Skrol ke atas apabila laluan berubah. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

/** Halang laluan permainan sehingga pelajar log masuk / daftar. */
function LaluanPermainan({ children }: { children: ReactNode }) {
  const pelajar = useGameStore((s) => s.pelajar);
  if (!pelajar) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function LaluanAras({ children, kuiz = false }: { children: ReactNode; kuiz?: boolean }) {
  const { temaId: temaKuiz } = useParams();
  const [carian] = useSearchParams();
  const temaSenarai = useSenaraiTema();
  const { pelajar, sesiAktif, bintang, kuizMarkah } = useGameStore();
  const rekod = useTeacherStore((s) => s.rekodBertutur);
  const temaId = kuiz ? temaKuiz : carian.get('tema') ?? sesiAktif?.temaId ?? 'tema-1';
  const tema = temaSenarai.find((t) => t.id === temaId);
  const soalanId = carian.get('soalan') ?? (kuiz ? undefined : sesiAktif?.soalanId) ?? tema?.soalan[0]?.id;
  if (pelajar && tema && soalanId) {
    const status = kiraStatusTema(temaSenarai, bintang, kuizMarkah, rekod.filter((r) => rekodMilikPelajar(r, pelajar))).get(tema.id);
    const prasyarat = status?.prasyarat;
    if (prasyarat || status?.aras.get(soalanId)?.terbuka === false) {
      return (
        <main className="grid min-h-screen place-content-center gap-4 bg-parchment p-6 text-center text-ink">
          <h1 className="font-display text-xl font-extrabold">{prasyarat ? 'Tema Terkunci' : 'Aras Terkunci'}</h1>
          <p>{prasyarat ? pesanTemaTerkunci(prasyarat) : PESAN_ARAS_TERKUNCI}</p>
          <Link to="/peta" className="font-bold text-royal underline">Kembali ke Peta</Link>
        </main>
      );
    }
  }
  return <>{children}</>;
}

/** Halang laluan dashboard cikgu sehingga cikgu log masuk. */
function LaluanCikgu({ children }: { children: ReactNode }) {
  const cikgu = useTeacherStore((s) => s.cikgu);
  if (!cikgu) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function HalamanTidakDijumpai() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-parchment px-4 text-center">
      <h1 className="font-display text-6xl font-extrabold text-adventure">404</h1>
      <p className="mt-3 text-ink-soft">Halaman yang anda cari tidak dijumpai.</p>
      <a
        href="/"
        className="mt-6 rounded-2xl border border-gold bg-adventure px-6 py-3 text-sm font-bold text-white"
      >
        Kembali ke Laman Utama
      </a>
    </div>
  );
}

export default function App() {
  const [sesiSedia, setSesiSedia] = useState(false);

  // Pulihkan sesi Supabase & muat bank soalan tersuai guru apabila halaman dimuat semula
  useEffect(() => {
    let aktif = true;
    void useQuestionBankStore.getState().muatSoalanDariSupabase();
    void (async () => {
      try {
        const profil = await dapatkanSesiSupabase();
        if (!aktif || !profil) return;
        if (profil.peranan === 'cikgu') {
          useTeacherStore.getState().logMasukCikgu({
            id: profil.id,
            nama: profil.nama,
            sekolah: profil.kelasAtauSekolah,
            emel: profil.emel,
          });
          await useTeacherStore.getState().muatRekodDariSupabase();
        } else {
          useGameStore.getState().logMasuk({
            id: profil.id,
            nama: profil.nama,
            kelas: profil.kelasAtauSekolah,
            emel: profil.emel,
          });
          await Promise.all([
            useGameStore.getState().muatKemajuanDariSupabase(profil.id),
            useTeacherStore.getState().muatRekodDariSupabase(),
          ]);
        }
      } finally {
        if (aktif) setSesiSedia(true);
      }
    })();
    return () => {
      aktif = false;
    };
  }, []);

  if (!sesiSedia) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-parchment text-sm font-bold text-royal">
        Menyambung ke Supabase BICARA...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <ScrollToTop />
      <AudioControlWidget />
      <Routes>
        {/* Halaman awam & autentikasi */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/daftar" element={<AuthPage />} />

        {/* Dunia permainan */}
        <Route
          path="/peta"
          element={
            <LaluanPermainan>
              <IslandDashboardPage />
            </LaluanPermainan>
          }
        />
        <Route
          path="/tema/:temaId/kuiz"
          element={
            <LaluanPermainan>
              <LaluanAras kuiz><KuizInteraktifPage /></LaluanAras>
            </LaluanPermainan>
          }
        />
        <Route
          path="/permainan"
          element={
            <LaluanPermainan>
              <LaluanAras><PermainanBicaraPage /></LaluanAras>
            </LaluanPermainan>
          }
        />
        <Route
          path="/percubaan"
          element={
            <LaluanPermainan>
              <PermainanBicaraPage modPercubaan />
            </LaluanPermainan>
          }
        />
        <Route
          path="/istana-juara"
          element={
            <LaluanPermainan>
              <IstanaJuaraPage />
            </LaluanPermainan>
          }
        />

        {/* Portal Khas Cikgu */}
        <Route
          path="/cikgu"
          element={
            <LaluanCikgu>
              <TeacherDashboardPage />
            </LaluanCikgu>
          }
        />

        <Route path="*" element={<HalamanTidakDijumpai />} />
      </Routes>
    </BrowserRouter>
  );
}
