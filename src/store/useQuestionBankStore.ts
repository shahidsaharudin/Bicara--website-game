/**
 * useQuestionBankStore.ts — Stor dinamik Bank Soalan BICARA.
 * Menggabungkan bank soalan rasmi (data/soalan_bicara.json) dengan sebarang
 * soalan yang ditambah, diubah suai, atau dipadam oleh Guru dalam Supabase
 * (jadual `custom_questions`), dengan cache localStorage sebagai sandaran.
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { senaraiTema as temaAsal } from '@/data/bicaraData';
import { supabase } from '@/lib/supabase';
import type { SoalanPermainan, TemaPulau } from '@/types/bicara';

export interface RekodSoalanTersuai {
  soalanId: string;
  temaId: string;
  data: SoalanPermainan;
  dipadam: boolean;
  dikemasKiniOleh: string;
  updatedAt: string;
}

const CACHE_KEY = 'bicara_custom_questions_cache_v2';

function muatCache(): RekodSoalanTersuai[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RekodSoalanTersuai[]) : [];
  } catch {
    return [];
  }
}

function simpanCache(senarai: RekodSoalanTersuai[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(senarai));
  } catch {
    /* abaikan ralat kuota */
  }
}

/** Semak sama ada sesuatu soalanId berasal daripada fail soalan_bicara.json. */
export function adalahSoalanAsal(soalanId: string): boolean {
  return temaAsal.some((t) => t.soalan.some((s) => s.id === soalanId));
}

/** Gabungkan senaraiTema rasmi dengan perubahan guru (edit / tambah / padam). */
export function gabungSenaraiTema(ubahSuai: RekodSoalanTersuai[]): TemaPulau[] {
  const petaUbah = new Map<string, RekodSoalanTersuai>();
  for (const r of ubahSuai) {
    petaUbah.set(r.soalanId, r);
  }

  return temaAsal.map((tema) => {
    const soalanGabung: SoalanPermainan[] = [];

    // 1. Proses soalan asal (ganti jika diedit, langkau jika dipadam)
    for (const s of tema.soalan) {
      const u = petaUbah.get(s.id);
      if (u) {
        if (!u.dipadam && u.temaId === tema.id) {
          soalanGabung.push(u.data);
        }
      } else {
        soalanGabung.push(s);
      }
    }

    // 2. Tambah soalan baharu yang dicipta oleh guru untuk tema ini (atau dipindah ke tema ini)
    for (const u of ubahSuai) {
      if (u.dipadam || u.temaId !== tema.id) continue;
      if (!soalanGabung.some((s) => s.id === u.soalanId)) {
        soalanGabung.push(u.data);
      }
    }

    return {
      ...tema,
      soalan: soalanGabung.map((s, idx) => ({
        ...s,
        nomborSoalan: idx + 1,
      })),
    };
  });
}

interface QuestionBankState {
  ubahSuai: RekodSoalanTersuai[];
  sedangMuat: boolean;
  ralat: string | null;
  muatSoalanDariSupabase: () => Promise<void>;
  simpanSoalan: (
    temaId: string,
    soalan: SoalanPermainan,
    namaGuru: string,
  ) => Promise<{ berjaya: boolean; ralat?: string }>;
  padamSoalan: (
    temaId: string,
    soalan: SoalanPermainan,
    namaGuru: string,
  ) => Promise<{ berjaya: boolean; ralat?: string }>;
  pulihSoalanAsal: (soalanId: string) => Promise<{ berjaya: boolean; ralat?: string }>;
}

export const useQuestionBankStore = create<QuestionBankState>()((set, get) => ({
  ubahSuai: muatCache(),
  sedangMuat: false,
  ralat: null,

  muatSoalanDariSupabase: async () => {
    set({ sedangMuat: true, ralat: null });
    const { data, error } = await supabase
      .from('custom_questions')
      .select('soalan_id, tema_id, data, dipadam, dikemas_kini_oleh, updated_at')
      .order('updated_at', { ascending: true });

    if (error) {
      // Jadual mungkin belum dicipta; kekalkan cache setempat
      set({ sedangMuat: false, ralat: error.message });
      return;
    }

    const senarai: RekodSoalanTersuai[] = (data ?? []).map((row) => ({
      soalanId: row.soalan_id as string,
      temaId: row.tema_id as string,
      data: row.data as SoalanPermainan,
      dipadam: Boolean(row.dipadam),
      dikemasKiniOleh: (row.dikemas_kini_oleh as string) ?? '',
      updatedAt: (row.updated_at as string) ?? '',
    }));

    simpanCache(senarai);
    set({ ubahSuai: senarai, sedangMuat: false, ralat: null });
  },

  simpanSoalan: async (temaId, soalan, namaGuru) => {
    const kini = new Date().toISOString();
    const rekod: RekodSoalanTersuai = {
      soalanId: soalan.id,
      temaId,
      data: soalan,
      dipadam: false,
      dikemasKiniOleh: namaGuru,
      updatedAt: kini,
    };

    const { error } = await supabase.from('custom_questions').upsert(
      {
        soalan_id: rekod.soalanId,
        tema_id: rekod.temaId,
        data: rekod.data,
        dipadam: false,
        dikemas_kini_oleh: rekod.dikemasKiniOleh,
        updated_at: kini,
      },
      { onConflict: 'soalan_id' },
    );

    // Kemas kini memori & cache walaupun jadual Supabase belum dijalankan
    const baharu = [
      ...get().ubahSuai.filter((r) => r.soalanId !== rekod.soalanId),
      rekod,
    ];
    simpanCache(baharu);
    set({ ubahSuai: baharu });

    if (error) {
      return {
        berjaya: false,
        ralat: `Tersimpan di pelayar ini sahaja. Untuk segerak ke semua murid, jalankan patch_grants.sql di Supabase (${error.message}).`,
      };
    }
    return { berjaya: true };
  },

  padamSoalan: async (temaId, soalan, namaGuru) => {
    const asal = adalahSoalanAsal(soalan.id);
    if (asal) {
      // Soalan asal: tandakan dipadam = true supaya boleh dipulihkan semula jika mahu
      const kini = new Date().toISOString();
      const rekod: RekodSoalanTersuai = {
        soalanId: soalan.id,
        temaId,
        data: soalan,
        dipadam: true,
        dikemasKiniOleh: namaGuru,
        updatedAt: kini,
      };
      const { error } = await supabase.from('custom_questions').upsert(
        {
          soalan_id: rekod.soalanId,
          tema_id: rekod.temaId,
          data: rekod.data,
          dipadam: true,
          dikemas_kini_oleh: namaGuru,
          updated_at: kini,
        },
        { onConflict: 'soalan_id' },
      );
      const baharu = [
        ...get().ubahSuai.filter((r) => r.soalanId !== soalan.id),
        rekod,
      ];
      simpanCache(baharu);
      set({ ubahSuai: baharu });
      if (error) return { berjaya: false, ralat: error.message };
      return { berjaya: true };
    }

    // Soalan tersuai baharu: padam terus barisnya
    const { error } = await supabase
      .from('custom_questions')
      .delete()
      .eq('soalan_id', soalan.id);
    const baharu = get().ubahSuai.filter((r) => r.soalanId !== soalan.id);
    simpanCache(baharu);
    set({ ubahSuai: baharu });
    if (error) return { berjaya: false, ralat: error.message };
    return { berjaya: true };
  },

  pulihSoalanAsal: async (soalanId) => {
    const { error } = await supabase
      .from('custom_questions')
      .delete()
      .eq('soalan_id', soalanId);
    const baharu = get().ubahSuai.filter((r) => r.soalanId !== soalanId);
    simpanCache(baharu);
    set({ ubahSuai: baharu });
    if (error) return { berjaya: false, ralat: error.message };
    return { berjaya: true };
  },
}));

/** Hook React untuk mendapatkan senarai tema + soalan terkini (rasmi + suntingan guru). */
export function useSenaraiTema(): TemaPulau[] {
  const ubahSuai = useQuestionBankStore((s) => s.ubahSuai);
  return useMemo(() => gabungSenaraiTema(ubahSuai), [ubahSuai]);
}
