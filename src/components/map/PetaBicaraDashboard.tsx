/**
 * PetaBicaraDashboard.tsx — Halaman "Peta Bicara — Dashboard Pengembaraan Bahasa".
 *
 * Latar belakang: /island-map.png (imej peta pulau) dipaparkan penuh di dalam
 * satu bekas `relative` yang mengekalkan nisbah imej. Semua pin menggunakan
 * kedudukan `absolute` dalam PERATUS (%) supaya kekal tepat pada ciri peta
 * walaupun saiz skrin berubah.
 *
 * ▸ Untuk mengubah kedudukan pin: edit nilai `x` (tengah %, dari kiri) dan
 *   `y` (tengah %, dari atas) dalam array `STESEN_PETA` di bawah.
 *   Nota: kad menggunakan `-translate-x-1/2 -translate-y-1/2`, jadi (x, y)
 *   ialah PUSAT kad, bukan penjuru kiri atas.
 * ▸ Jika anda ganti imej latar, kemas kini `NISBAH_PETA` (lebar / tinggi).
 */
import { Compass, Lock, LogOut, MessageSquareText, Play, Settings, Star, Trophy } from 'lucide-react';
import { soundManager } from '@/engines/audio/soundManager';
import { cn } from '@/lib/cn';

/* ============================================================
   Jenis & data
   ============================================================ */
export type StatusStesen = 'selesai' | 'aktif' | 'terbuka' | 'terkunci';

export interface StesenPeta {
  id: string;
  /** Teks lencana bulatan: 'T1'..'T6' */
  kod: string;
  tajuk: string;
  subtajuk: string;
  status: StatusStesen;
  /** Kedudukan PUSAT kad pada peta — PERATUS (%) dari kiri */
  x: number;
  /** Kedudukan PUSAT kad pada peta — PERATUS (%) dari atas */
  y: number;
  jenis: 'bandar' | 'tema' | 'istana';
  /** Untuk navigasi ke tema berkaitan (cth: 'tema-1') */
  temaId?: string;
}

/** Nisbah imej latar island-map-v3.jpg (1024 × 434 — panorama skrin lebar). */
export const NISBAH_PETA = 1024 / 434;

/** ====== DATA STESEN (dijajarkan tepat dengan mercu tanda peta panorama) ====== */
export const STESEN_PETA: StesenPeta[] = [
  {
    id: 't1',
    kod: 'T1',
    tajuk: 'Kesihatan & Kebersihan',
    subtajuk: '▶  SEDANG AKTIF',
    status: 'aktif',
    x: 22,
    y: 37,
    jenis: 'tema',
    temaId: 'tema-1',
  },
  {
    id: 't2',
    kod: 'T2',
    tajuk: 'Jati Diri, Perpaduan & Kewarganegaraan',
    subtajuk: 'Terbuka  •  0/9 ★',
    status: 'terbuka',
    x: 50,
    y: 16,
    jenis: 'tema',
    temaId: 'tema-2',
  },
  {
    id: 't3',
    kod: 'T3',
    tajuk: 'Budaya, Warisan & Pelancongan',
    subtajuk: 'Terbuka  •  0/9 ★',
    status: 'terbuka',
    x: 82,
    y: 25,
    jenis: 'tema',
    temaId: 'tema-3',
  },
  {
    id: 't4',
    kod: 'T4',
    tajuk: 'Alam Sekitar & Kelestarian',
    subtajuk: 'Terbuka  •  0/9 ★',
    status: 'terbuka',
    x: 81,
    y: 53,
    jenis: 'tema',
    temaId: 'tema-4',
  },
  {
    id: 't5',
    kod: 'T5',
    tajuk: 'Ekonomi & Keusahawanan',
    subtajuk: 'Terbuka  •  0/9 ★',
    status: 'terbuka',
    x: 66,
    y: 79,
    jenis: 'tema',
    temaId: 'tema-5',
  },
  {
    id: 't6',
    kod: 'T6',
    tajuk: 'Pendidikan & Kerjaya',
    subtajuk: 'Terbuka  •  0/9 ★',
    status: 'terbuka',
    x: 38,
    y: 79,
    jenis: 'tema',
    temaId: 'tema-6',
  },
  {
    id: 'permainan',
    kod: '▶',
    tajuk: 'Latihan Percubaan',
    subtajuk: 'Uji Mikrofon',
    status: 'terbuka',
    x: 14,
    y: 61,
    jenis: 'bandar',
  },
  {
    id: 'istana',
    kod: '♛',
    tajuk: 'Istana Juara',
    subtajuk: 'Kumpul 6 Tema • Sijil',
    status: 'terkunci',
    x: 50,
    y: 58,
    jenis: 'istana',
  },
];

/** Warna status untuk kad legenda. */
export const LEGENDA_STATUS: { warna: string; label: string }[] = [
  { warna: '#2E8B3C', label: 'Tema Selesai' },
  { warna: '#D94B38', label: 'Sedang Aktif' },
  { warna: '#F5A623', label: 'Terbuka untuk Dimain' },
  { warna: '#8C96A5', label: 'Terkunci' },
  { warna: '#5B2C9E', label: 'Istana Juara (Tamat)' },
];

/* ============================================================
   Gaya visual mengikut status
   ============================================================ */
interface GayaStatus {
  kad: string;
  lencana: string;
  subtajuk: string;
}

const GAYA_STATUS: Record<StatusStesen, GayaStatus> = {
  selesai: {
    kad: 'border-[#2E8B3C] bg-[#FFFDF7]/95 text-[#2A3B1E] shadow-[0_8px_20px_rgba(46,139,60,0.35)]',
    lencana: 'bg-[#2E8B3C] text-white',
    subtajuk: 'text-[#2E8B3C]',
  },
  aktif: {
    kad: 'border-[#F5B727] bg-[#D94B38] text-white shadow-[0_0_24px_rgba(245,183,39,0.8)]',
    lencana: 'bg-[#F5B727] text-white ring-2 ring-white/80',
    subtajuk: 'text-[#FFF4CC]',
  },
  terbuka: {
    kad: 'border-[#F5B727] bg-[#FFFDF7]/95 text-[#3A2412] shadow-[0_8px_20px_rgba(58,36,18,0.28)]',
    lencana: 'bg-[#F5A623] text-white',
    subtajuk: 'text-[#C77D0A]',
  },
  terkunci: {
    kad: 'border-[#94A3B8] bg-[#F1F5F9]/90 text-[#475569] shadow-[0_6px_16px_rgba(15,23,42,0.22)]',
    lencana: 'bg-[#8C96A5] text-white',
    subtajuk: 'text-[#64748B]',
  },
};

const GAYA_ISTANA: GayaStatus = {
  kad: 'border-[#F5B727] bg-[#5B2C9E] text-white shadow-[0_10px_24px_rgba(91,44,158,0.5)]',
  lencana: 'bg-[#F5B727] text-[#3A2412]',
  subtajuk: 'text-[#E9D8FD]',
};

export const PELAJAR_CONTOH = { nama: 'Ahmad Danial', kelas: 'Kelas 5 Bestari' };
export const KEMAJUAN_CONTOH = { selesai: 2, jumlah: 6, bintang: 5 };

interface PetaBicaraDashboardProps {
  /** Senarai stesen (default: data contoh STESEN_PETA) */
  stesen?: StesenPeta[];
  pelajar?: { nama: string; kelas: string };
  kemajuan?: { selesai: number; jumlah: number; bintang: number };
  /** Laluan imej latar peta */
  imejLatar?: string;
  onPilihStesen?: (stesen: StesenPeta) => void;
  /** Pilihan: tindakan log keluar (butang kecil pada kad profil) */
  onKeluar?: () => void;
  onBukaProfil?: () => void;
  /** Pilihan: bilangan maklum balas cikgu belum dibaca & pengendali buka modal */
  bilFeedbackBelumBaca?: number;
  onBukaFeedback?: () => void;
  /** Pilihan: pengendali buka modal Ranking Leaderboard */
  onBukaLeaderboard?: () => void;
}

export function PetaBicaraDashboard({
  stesen = STESEN_PETA,
  pelajar = PELAJAR_CONTOH,
  kemajuan = KEMAJUAN_CONTOH,
  imejLatar = '/island-map-v3.jpg',
  onPilihStesen,
  onKeluar,
  onBukaProfil,
  bilFeedbackBelumBaca = 0,
  onBukaFeedback,
  onBukaLeaderboard,
}: PetaBicaraDashboardProps) {
  const peratus = Math.min(
    100,
    Math.round((kemajuan.selesai / Math.max(1, kemajuan.jumlah)) * 100),
  );
  const inisial =
    pelajar.nama
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'PB';

  return (
    <div
      className="relative h-screen w-full overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #27B4EE 0%, #1C9FE3 50%, #1589CF 100%)',
      }}
    >
      {/* Lapisan lautan lembut memenuhi seluruh skrin supaya tiada garisan tepi */}
      <img
        src={imejLatar}
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 select-none object-cover opacity-55 blur-2xl"
      />

      {/* Pentas peta mengekalkan nisbah asal supaya gambar kekal tajam (tidak kabur) & pin tepat */}
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-none shadow-2xl"
        style={{
          width: `min(100vw, ${(NISBAH_PETA * 100).toFixed(2)}vh)`,
          height: `min(100vh, ${(100 / NISBAH_PETA).toFixed(2)}vw)`,
        }}
      >
        {/* 1. Latar belakang peta pulau 16:9 */}
        <img
          src={imejLatar}
          alt="Peta Pulau BICARA"
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover"
        />

        {/* 2. Pin stesen interaktif */}
        {stesen.map((s) => (
          <KadStesen key={s.id} stesen={s} onPilih={onPilihStesen} />
        ))}
      </div>

      {/* 3. Pengepala atas (penuh lebar skrin) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 p-3 sm:p-5">
        <div className="pointer-events-auto rounded-2xl border-[3px] border-[#F5B727] bg-[#073B8C]/95 px-5 py-3 text-center shadow-[0_10px_24px_rgba(7,59,140,0.4)] backdrop-blur">
          <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-[26px]">
            PETA <span className="text-[#FFD84D]">BICARA</span>
          </h1>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#BFDBFE]">
            Dashboard Pengembaraan Bahasa
          </p>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2.5">
          {onBukaLeaderboard && (
            <button
              type="button"
              onClick={() => {
                soundManager.playSfx('open');
                onBukaLeaderboard();
              }}
              className="flex items-center gap-2 rounded-2xl border-[2.5px] border-[#F5B727] bg-[#073B8C]/95 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-lg backdrop-blur transition hover:scale-105 hover:bg-[#0D47A1]"
              title="Lihat Ranking Leaderboard Pelajar"
            >
              <Trophy size={16} className="text-[#FFD84D]" />
              <span className="hidden sm:inline">Leaderboard</span>
            </button>
          )}

          {onBukaFeedback && (
            <button
              type="button"
              onClick={() => {
                soundManager.playSfx('open');
                onBukaFeedback();
              }}
              className="relative flex items-center gap-2 rounded-2xl border-[2.5px] border-[#F5B727] bg-[#073B8C]/95 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-lg backdrop-blur transition hover:scale-105 hover:bg-[#0D47A1]"
              title="Lihat Maklum Balas Guru"
            >
              <MessageSquareText size={16} className="text-[#FFD84D]" />
              <span className="hidden sm:inline">Maklum Balas Guru</span>
              {bilFeedbackBelumBaca > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F5B727] px-1 text-[10px] font-extrabold text-[#073B8C]">
                  {bilFeedbackBelumBaca}
                </span>
              )}
            </button>
          )}

          <div className="flex items-center gap-3 rounded-2xl border-[2.5px] border-[#F5B727] bg-[#073B8C]/95 px-4 py-2 shadow-lg backdrop-blur">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#FFD84D] bg-[#F5B727] text-[#073B8C]">
              <Star size={16} className="fill-current" />
            </span>
            <div className="min-w-[150px]">
              <p className="text-xs font-extrabold text-white">
                {kemajuan.selesai} / {kemajuan.jumlah} Tema Selesai ({kemajuan.bintang} ★)
              </p>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-[#FFD84D] transition-all duration-500"
                  style={{ width: `${Math.max(6, peratus)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-2xl border-[2.5px] border-[#F5B727] bg-[#073B8C]/95 px-3.5 py-2 shadow-lg backdrop-blur">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5B727] text-xs font-extrabold text-[#073B8C]">
              {inisial}
            </span>
            <div className="leading-tight">
              <p className="max-w-[140px] truncate text-xs font-extrabold text-white">
                {pelajar.nama}
              </p>
              <p className="text-[11px] font-semibold text-[#BFDBFE]">{pelajar.kelas}</p>
            </div>
            <Compass size={22} className="ml-1 shrink-0 text-[#FFD84D]" />
            {onBukaProfil && (
              <button
                type="button"
                onClick={onBukaProfil}
                aria-label="Tetapan Profil"
                title="Tetapan Profil"
                className="rounded-lg p-2 text-white hover:bg-white/20"
              >
                <Settings size={17} />
              </button>
            )}
            {onKeluar && (
              <button
                type="button"
                onClick={onKeluar}
                title="Log Keluar"
                aria-label="Log Keluar"
                className="ml-1 flex h-8 w-8 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:bg-[#F5B727] hover:text-[#073B8C]"
              >
                <LogOut size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 4. Bar arahan (kiri bawah) */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-2xl border-[2.5px] border-[#F5B727] bg-[#073B8C]/95 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg backdrop-blur">
        Mulakan dengan <span className="text-[#FFD84D]">Latihan Percubaan</span> untuk uji mikrofon, kemudian selesaikan Tema T1 hingga T6 bagi membuka <span className="text-[#FFD84D]">Istana Juara</span>!
      </div>

      {/* 5. Kotak legenda (kanan bawah) */}
      <div className="pointer-events-auto absolute bottom-4 right-4 z-20 w-[215px] rounded-2xl border-[2.5px] border-[#F5B727] bg-[#073B8C]/95 p-4 shadow-[0_10px_24px_rgba(7,59,140,0.4)] backdrop-blur">
        <p className="mb-2.5 font-display text-sm font-extrabold text-[#FFD84D]">Petunjuk Peta</p>
        <ul className="space-y-1.5 text-xs font-bold text-white/90">
          {LEGENDA_STATUS.map((l) => (
            <li key={l.label} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.warna }} />
              <span>{l.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ============================================================
   Kad pin stesen (pil dengan lencana bulatan di kiri)
   ============================================================ */
function KadStesen({
  stesen,
  onPilih,
}: {
  stesen: StesenPeta;
  onPilih?: (stesen: StesenPeta) => void;
}) {
  const isIstana = stesen.jenis === 'istana';
  const gaya = isIstana ? GAYA_ISTANA : GAYA_STATUS[stesen.status];
  const aktif = stesen.status === 'aktif';
  const terkunci = stesen.status === 'terkunci' && !isIstana;

  return (
    <button
      type="button"
      onClick={() => {
        if (!terkunci) soundManager.playSfx('open');
        onPilih?.(stesen);
      }}
      aria-disabled={terkunci}
      title={`${stesen.kod} ${stesen.tajuk}`}
      aria-label={`${stesen.kod} ${stesen.tajuk} — ${stesen.subtajuk}`}
      style={{ left: `${stesen.x}%`, top: `${stesen.y}%` }}
      className={cn(
        'group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-xl border-2 px-2 py-1 text-left',
        'transition-transform duration-200 ease-out',
        terkunci ? 'cursor-not-allowed' : 'hover:z-30 hover:scale-105',
        gaya.kad,
      )}
    >
      {/* Gelang denyutan + kilauan untuk stesen aktif */}
      {aktif && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1 animate-ping rounded-xl border-2 border-[#FFD426]/60"
        />
      )}

      {/* Lencana bulatan kompak di kiri */}
      <span
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold shadow-sm',
          gaya.lencana,
        )}
      >
        {stesen.jenis === 'bandar' ? (
          <Play size={12} className="ml-0.5 fill-current" />
        ) : (
          stesen.kod
        )}
      </span>

      {/* Tajuk & subtajuk kompak */}
      <span className="flex max-w-[136px] flex-col leading-tight">
        <span className="flex items-center gap-1 text-[11px] font-extrabold leading-tight">
          <span>{stesen.tajuk}</span>
          {terkunci && <Lock size={10} className="shrink-0 opacity-70" />}
        </span>
        <span className={cn('mt-0.5 text-[9.5px] font-bold leading-tight', gaya.subtajuk)}>
          {stesen.subtajuk}
        </span>
      </span>
    </button>
  );
}

