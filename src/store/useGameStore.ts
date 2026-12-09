/**
 * Zustand store — Auth pelajar & kemajuan (bintang, markah kuiz) yang disegerakkan terus ke Supabase.
 */
import { create } from 'zustand';
import { BINTANG_MAKSIMUM } from '@/data/bicaraData';
import {
  logKeluarSupabase,
  muatKemajuanMuridSupabase,
  simpanKemajuanSupabase,
} from '@/lib/supabaseService';
import type { Bintang, PelajarProfile, SesiAktif } from '@/types/bicara';

interface GameState {
  /** Profil pelajar aktif (null = belum log masuk) */
  pelajar: PelajarProfile | null;
  /** Peta soalanId -> bintang (0-3) */
  bintang: Record<string, Bintang>;
  /** Peta soalanId -> markah kuiz tertinggi (0-100) */
  kuizMarkah: Record<string, number>;
  /** Sesi permainan aktif */
  sesiAktif: SesiAktif | null;

  daftar: (profil: PelajarProfile) => void;
  logMasuk: (profil: PelajarProfile) => void;
  logKeluar: () => void;
  muatKemajuanDariSupabase: (userId: string) => Promise<void>;

  tetapkanBintang: (soalanId: string, bintang: Bintang) => void;
  tetapkanKuiz: (soalanId: string, markah: number) => void;
  setSesiAktif: (sesi: SesiAktif | null) => void;
  resetKemajuan: () => void;
}

/* ============================================================
   Cache setempat (localStorage) — jaring keselamatan supaya kemajuan
   TIDAK hilang walaupun tulisan ke Supabase gagal / lambat / offline.
   Cache disimpan mengikut id murid supaya tidak bercampur antara akaun.
   ============================================================ */
const awalanCache = (userId: string) => `bicara:kemajuan:${userId}`;

interface CacheKemajuan {
  bintang: Record<string, Bintang>;
  kuizMarkah: Record<string, number>;
}

function bacaCache(userId?: string): CacheKemajuan | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const mentah = window.localStorage.getItem(awalanCache(userId));
    if (!mentah) return null;
    const data = JSON.parse(mentah) as Partial<CacheKemajuan>;
    return { bintang: data.bintang ?? {}, kuizMarkah: data.kuizMarkah ?? {} };
  } catch {
    return null;
  }
}

function tulisCache(userId: string | undefined, data: CacheKemajuan): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(awalanCache(userId), JSON.stringify(data));
  } catch {
    /* abaikan ralat kuota / mod peribadi */
  }
}

function padamCache(userId?: string): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(awalanCache(userId));
  } catch {
    /* abaikan */
  }
}

/** Jejak simpanan Supabase yang masih berjalan supaya boleh ditunggu semasa log keluar. */
let operasiTertunda: Promise<unknown>[] = [];
function jejak(p: Promise<unknown>): void {
  operasiTertunda.push(p);
  void p.finally(() => {
    operasiTertunda = operasiTertunda.filter((x) => x !== p);
  });
}

export const useGameStore = create<GameState>()((set) => ({
  pelajar: null,
  bintang: {},
  kuizMarkah: {},
  sesiAktif: null,

  // Pada log masuk: pulihkan cache setempat akaun tersebut serta-merta
  daftar: (profil) => {
    const cache = bacaCache(profil.id);
    set({
      pelajar: profil,
      bintang: cache?.bintang ?? {},
      kuizMarkah: cache?.kuizMarkah ?? {},
      sesiAktif: null,
    });
  },

  logMasuk: (profil) => {
    const cache = bacaCache(profil.id);
    set({
      pelajar: profil,
      bintang: cache?.bintang ?? {},
      kuizMarkah: cache?.kuizMarkah ?? {},
      sesiAktif: null,
    });
  },

  logKeluar: () => {
    // Tunggu simpanan Supabase yang masih berjalan SEBELUM sesi ditamatkan,
    // supaya tulisan tidak terputus oleh signOut (punca kemajuan hilang).
    const tertunda = [...operasiTertunda];
    void (async () => {
      await Promise.allSettled(tertunda);
      await logKeluarSupabase();
    })();
    // Kemajuan kekal dalam cache setempat & dimuat semula pada log masuk berikutnya
    set({ pelajar: null, bintang: {}, kuizMarkah: {}, sesiAktif: null });
  },

  muatKemajuanDariSupabase: async (userId) => {
    // 1) Pulihkan cache setempat dahulu (pantas & tidak hilang walaupun offline)
    const cache = bacaCache(userId);
    if (cache) set({ bintang: cache.bintang, kuizMarkah: cache.kuizMarkah });

    // 2) Ambil dari Supabase, kemudian gabungkan dengan cache (ambil tertinggi)
    const jauh = await muatKemajuanMuridSupabase(userId);
    const gabung: CacheKemajuan = {
      bintang: { ...(cache?.bintang ?? {}) },
      kuizMarkah: { ...(cache?.kuizMarkah ?? {}) },
    };
    for (const [id, b] of Object.entries(jauh.bintang)) {
      gabung.bintang[id] = Math.max(gabung.bintang[id] ?? 0, b) as Bintang;
    }
    for (const [id, m] of Object.entries(jauh.kuizMarkah)) {
      gabung.kuizMarkah[id] = Math.max(gabung.kuizMarkah[id] ?? 0, m);
    }
    set({ bintang: gabung.bintang, kuizMarkah: gabung.kuizMarkah });
    tulisCache(userId, gabung);

    // 3) Selak semula (re-sync) entri cache yang belum tersimpan di Supabase
    const semuaSoalanId = new Set([
      ...Object.keys(gabung.bintang),
      ...Object.keys(gabung.kuizMarkah),
    ]);
    for (const soalanId of semuaSoalanId) {
      const b = gabung.bintang[soalanId] ?? 0;
      const m = gabung.kuizMarkah[soalanId] ?? 0;
      if (b > (jauh.bintang[soalanId] ?? 0) || m > (jauh.kuizMarkah[soalanId] ?? 0)) {
        jejak(simpanKemajuanSupabase(userId, soalanId, b, m));
      }
    }
  },

  tetapkanBintang: (soalanId, bintangBaharu) =>
    set((state) => {
      const sebelum = state.bintang[soalanId] ?? 0;
      if (bintangBaharu <= sebelum) return state;
      const bintang = { ...state.bintang, [soalanId]: bintangBaharu };
      const userId = state.pelajar?.id;
      const markahKuiz = state.kuizMarkah[soalanId] ?? 0;
      // Simpan setempat SERTA-MERTA (tidak boleh gagal) …
      tulisCache(userId, { bintang, kuizMarkah: state.kuizMarkah });
      // … kemudian segerakkan ke Supabase (dijejak untuk ditunggu semasa log keluar)
      if (userId) jejak(simpanKemajuanSupabase(userId, soalanId, bintangBaharu, markahKuiz));
      return { bintang };
    }),

  tetapkanKuiz: (soalanId, markah) =>
    set((state) => {
      const sebelum = state.kuizMarkah[soalanId] ?? 0;
      if (markah <= sebelum) return state;
      const kuizMarkah = { ...state.kuizMarkah, [soalanId]: markah };
      const userId = state.pelajar?.id;
      const b = state.bintang[soalanId] ?? 0;
      tulisCache(userId, { bintang: state.bintang, kuizMarkah });
      if (userId) jejak(simpanKemajuanSupabase(userId, soalanId, b, markah));
      return { kuizMarkah };
    }),

  setSesiAktif: (sesi) => set({ sesiAktif: sesi }),

  resetKemajuan: () =>
    set((state) => {
      padamCache(state.pelajar?.id);
      return { bintang: {}, kuizMarkah: {}, sesiAktif: null };
    }),
}));

/* ============================================================
   Pemilih (Selectors)
   ============================================================ */

/** Jumlah bintang terkumpul merentasi semua soalan. */
export function jumlahBintang(bintang: Record<string, Bintang>): number {
  return Object.values(bintang).reduce<number>((sum, b) => sum + b, 0);
}

/** Istana Juara terbuka apabila sekurang-kurangnya 1 bintang pada setiap soalan. */
export function istanaTerbuka(bintang: Record<string, Bintang>): boolean {
  const dikunci = Object.values(bintang).filter((b) => b > 0).length;
  const jumlahSoalan = BINTANG_MAKSIMUM / 3;
  return dikunci >= jumlahSoalan;
}

/** Kemajuan keseluruhan 0..1 */
export function kemajuanKeseluruhan(bintang: Record<string, Bintang>): number {
  if (BINTANG_MAKSIMUM === 0) return 0;
  return Math.min(1, jumlahBintang(bintang) / BINTANG_MAKSIMUM);
}
