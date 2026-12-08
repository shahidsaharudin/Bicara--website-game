/**
 * useTeacherStore.ts — Stor Zustand untuk akaun Cikgu, rekod markah &
 * penghantaran Ujian Bertutur murid, serta maklum balas cikgu yang disegerakkan terus ke Supabase.
 */
import { create } from 'zustand';
import { bilanganOutbox, selakOutbox, tambahOutbox } from '@/lib/outboxRekod';
import {
  hantarMaklumBalasSupabase,
  logKeluarSupabase,
  muatSemuaRekodBertuturSupabase,
  muatSenaraiMuridSupabase,
  simpanMarkahKuizKeRekodSupabase,
  simpanRekodBertuturSupabase,
  tandaSemuaDibacaSupabase,
  type MuridBerdaftar,
} from '@/lib/supabaseService';
import type {
  BicaraStepKey,
  Bintang,
  CikguProfile,
  PecahanMarkah,
  RekodUjianBertutur,
} from '@/types/bicara';

function formatTarikhKini(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
}

/** Bina objek rekod tempatan (paparan segera) apabila simpanan Supabase gagal. */
function ciptaRekodTempatan(input: SimpanRekodInput): RekodUjianBertutur {
  return {
    id: `tempatan-${Date.now()}`,
    namaMurid: input.namaMurid,
    kelas: input.kelas,
    emelMurid: input.emelMurid,
    temaKod: input.temaKod,
    tajukSoalan: input.tajukSoalan,
    soalanId: input.soalanId,
    tarikh: formatTarikhKini(),
    markahAkhir: input.markahAkhir,
    bintang: input.bintang,
    gelaran: input.gelaran,
    pecahan: input.pecahan,
    markahKuiz: input.markahKuiz,
    transkripLangkah: input.transkripLangkah,
  };
}

interface SimpanRekodInput {
  userId?: string | null;
  namaMurid: string;
  kelas: string;
  emelMurid: string;
  temaKod: string;
  tajukSoalan: string;
  soalanId: string;
  markahAkhir: number;
  bintang: Bintang;
  gelaran: string;
  calonDipilih?: string;
  pecahan: PecahanMarkah;
  markahKuiz?: number;
  transkripLangkah: Partial<Record<BicaraStepKey, string>>;
  audioLangkah?: Partial<Record<BicaraStepKey, string>>;
}

interface SimpanKuizInput {
  userId?: string | null;
  namaMurid: string;
  kelas: string;
  emelMurid: string;
  temaKod: string;
  tajukSoalan: string;
  soalanId: string;
  markahKuiz: number;
}

interface TeacherState {
  cikgu: CikguProfile | null;
  senaraiMurid: MuridBerdaftar[];
  rekodBertutur: RekodUjianBertutur[];
  sedangMuat: boolean;
  /** Mesej ralat terkini semasa menyimpan rekod murid (null = tiada ralat). */
  ralatSimpan: string | null;
  /** Bilangan rekod yang tersimpan setempat & menunggu dihantar ke Supabase. */
  bilanganTertunda: number;
  logMasukCikgu: (profil: CikguProfile) => void;
  logKeluarCikgu: () => void;
  muatRekodDariSupabase: () => Promise<void>;
  simpanRekodBertutur: (input: SimpanRekodInput) => Promise<void>;
  simpanRekodKuiz: (input: SimpanKuizInput) => Promise<void>;
  hantarMaklumBalas: (rekodId: string, ulasan: string, namaCikgu: string) => Promise<boolean>;
  tandaSemuaDibaca: (emelMurid: string) => Promise<void>;
}

export const useTeacherStore = create<TeacherState>()((set) => ({
  cikgu: null,
  senaraiMurid: [],
  rekodBertutur: [],
  sedangMuat: false,
  ralatSimpan: null,
  bilanganTertunda: 0,

  logMasukCikgu: (profil) => set({ cikgu: profil }),

  logKeluarCikgu: () => {
    void logKeluarSupabase();
    set({ cikgu: null });
  },

  muatRekodDariSupabase: async () => {
    set({ sedangMuat: true });
    // Cuba hantar dahulu sebarang rekod yang tertunda sebelum memuat data terbaharu
    try {
      await selakOutbox();
    } catch {
      /* abaikan — akan dicuba lagi kemudian */
    }
    const [rekod, murid] = await Promise.all([
      muatSemuaRekodBertuturSupabase(),
      muatSenaraiMuridSupabase(),
    ]);
    set({
      rekodBertutur: rekod,
      senaraiMurid: murid,
      sedangMuat: false,
      bilanganTertunda: bilanganOutbox(),
    });
  },

  simpanRekodBertutur: async (input) => {
    const { userId, ...data } = input;
    const { rekod, ralat } = await simpanRekodBertuturSupabase(userId ?? null, data);
    if (rekod) {
      set((state) => ({
        rekodBertutur: [rekod, ...state.rekodBertutur.filter((r) => r.id !== rekod.id)],
        ralatSimpan: null,
      }));
      return;
    }
    // Simpan setempat supaya rekod TIDAK hilang & dihantar kemudian
    tambahOutbox({ jenis: 'bertutur', userId: userId ?? null, data, dicipta: new Date().toISOString() });
    set((state) => ({
      ralatSimpan: ralat ?? 'Rekod disimpan setempat dan akan dihantar semula secara automatik.',
      bilanganTertunda: bilanganOutbox(),
      rekodBertutur: [ciptaRekodTempatan(input), ...state.rekodBertutur],
    }));
  },

  simpanRekodKuiz: async (input) => {
    const { userId, ...data } = input;
    const { rekod, ralat } = await simpanMarkahKuizKeRekodSupabase(userId ?? null, data);
    if (rekod) {
      set((state) => ({
        rekodBertutur: [rekod, ...state.rekodBertutur.filter((r) => r.id !== rekod.id)],
        ralatSimpan: null,
      }));
      return;
    }
    tambahOutbox({ jenis: 'kuiz', userId: userId ?? null, data, dicipta: new Date().toISOString() });
    set({
      ralatSimpan: ralat ?? 'Markah kuiz disimpan setempat dan akan dihantar semula secara automatik.',
      bilanganTertunda: bilanganOutbox(),
    });
  },

  hantarMaklumBalas: async (rekodId, ulasan, namaCikgu) => {
    const berjaya = await hantarMaklumBalasSupabase(rekodId, ulasan, namaCikgu);
    set((state) => ({
      rekodBertutur: state.rekodBertutur.map((r) =>
        r.id === rekodId
          ? {
              ...r,
              maklumBalasCikgu: {
                ulasan: ulasan.trim(),
                namaCikgu,
                tarikh: formatTarikhKini(),
                dibacaMurid: false,
              },
            }
          : r,
      ),
    }));
    return berjaya;
  },

  tandaSemuaDibaca: async (emelMurid) => {
    await tandaSemuaDibacaSupabase(emelMurid);
    set((state) => ({
      rekodBertutur: state.rekodBertutur.map((r) =>
        r.emelMurid.toLowerCase() === emelMurid.toLowerCase() && r.maklumBalasCikgu
          ? {
              ...r,
              maklumBalasCikgu: { ...r.maklumBalasCikgu, dibacaMurid: true },
            }
          : r,
      ),
    }));
  },
}));
