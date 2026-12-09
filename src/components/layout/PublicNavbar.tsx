import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

const PAUTAN = [
  { label: 'Laman Utama', href: '/' },
  { label: 'Tema Pulau', href: '/peta' },
];

/** Bar navigasi halaman awam (tema Biru Diraja & Kuning Emas). */
export function PublicNavbar() {
  const [buka, setBuka] = useState(false);
  const lokasi = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b-2 border-gold/80 bg-gradient-to-r from-royal to-royal-mid text-white shadow-md backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <img src="/assets/bicara_microphone.png" alt="BICARA" className="h-9 w-9 rounded-lg object-cover ring-2 ring-gold" />
          <span className="font-display text-2xl font-extrabold tracking-tight text-white">
            BI<span className="text-gold-soft">CARA</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {PAUTAN.map((p) => (
            <Link
              key={p.label}
              to={p.href}
              className={cn(
                'text-sm font-semibold text-white/85 transition-colors hover:text-gold-soft',
                lokasi.pathname === p.href && 'font-bold text-gold-soft',
              )}
            >
              {p.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            to="/login"
            className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            Log Masuk
          </Link>
          <Link
            to="/daftar"
            className="rounded-xl border border-gold-soft bg-gold px-4 py-2 text-sm font-extrabold text-royal-night shadow transition hover:bg-gold-soft"
          >
            Daftar Akaun
          </Link>
        </div>

        <button
          type="button"
          className="rounded-lg border border-white/30 bg-white/10 p-2 text-white md:hidden"
          onClick={() => setBuka((v) => !v)}
          aria-label="Menu"
        >
          {buka ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {buka && (
        <div className="border-t border-white/15 bg-royal px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2">
            {PAUTAN.map((p) => (
              <Link
                key={p.label}
                to={p.href}
                onClick={() => setBuka(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-white/90 hover:bg-white/10 hover:text-gold-soft"
              >
                {p.label}
              </Link>
            ))}
            <div className="mt-1 flex gap-2">
              <Link
                to="/login"
                onClick={() => setBuka(false)}
                className="flex-1 rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-center text-sm font-semibold text-white"
              >
                Log Masuk
              </Link>
              <Link
                to="/daftar"
                onClick={() => setBuka(false)}
                className="flex-1 rounded-xl border border-gold-soft bg-gold px-3 py-2 text-center text-sm font-extrabold text-royal-night"
              >
                Daftar
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
