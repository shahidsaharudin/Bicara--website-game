/**
 * outboxRekod.ts — Baris gilir setempat (localStorage) untuk rekod Ujian Bertutur &
 * Kuiz Interaktif yang GAGAL disimpan ke Supabase (offline, RLS, sesi luput).
 *
 * Rekod tidak pernah hilang: ia dicuba semula secara automatik apabila murid
 * memuat semula data (lihat `muatRekodDariSupabase` dalam useTeacherStore).
 */
import {
  dapatkanUserIdAktif,
  simpanMarkahKuizKeRekodSupabase,
  simpanRekodBertuturSupabase,
  type InputRekodBertutur,
  type InputRekodKuiz,
} from './supabaseService';

const KUNCI = 'bicara:outbox:rekod';

export type EntriOutbox =
  | { jenis: 'bertutur'; userId: string | null; data: InputRekodBertutur; dicipta: string }
  | { jenis: 'kuiz'; userId: string | null; data: InputRekodKuiz; dicipta: string };

function baca(): EntriOutbox[] {
  if (typeof window === 'undefined') return [];
  try {
    const mentah = window.localStorage.getItem(KUNCI);
    if (!mentah) return [];
    const data = JSON.parse(mentah) as EntriOutbox[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function tulis(senarai: EntriOutbox[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KUNCI, JSON.stringify(senarai));
  } catch {
    /* abaikan ralat kuota / mod peribadi */
  }
}

/** Bilangan rekod yang masih menunggu untuk dihantar. */
export function bilanganOutbox(userId: string | null): number {
  return userId ? baca().filter((entri) => entri.userId === userId).length : 0;
}

/**
 * Tambah rekod ke baris gilir. Entri lama bagi (emelMurid + soalanId + jenis)
 * yang sama akan diganti supaya baris gilir tidak membengkak.
 */
export function tambahOutbox(entri: EntriOutbox): void {
  const kunciBaru = `${entri.data.emelMurid}|${entri.data.soalanId}|${entri.jenis}`;
  const sedia = baca().filter(
    (e) => `${e.data.emelMurid}|${e.data.soalanId}|${e.jenis}` !== kunciBaru,
  );
  tulis([...sedia, entri]);
}

/**
 * Cuba hantar rekod tertunda milik murid aktif ke Supabase.
 * @returns bilangan rekod yang berjaya dihantar.
 */
export async function selakOutbox(userId: string | null): Promise<number> {
  if (!userId || userId !== await dapatkanUserIdAktif()) return 0;
  const senarai = baca().filter((entri) => entri.userId === userId);
  if (senarai.length === 0) return 0;

  const dihantar = new Set<string>();
  const kunci = (entri: EntriOutbox) => JSON.stringify(entri);

  for (const entri of senarai) {
    try {
      const hasil =
        entri.jenis === 'bertutur'
          ? await simpanRekodBertuturSupabase(entri.userId, entri.data)
          : await simpanMarkahKuizKeRekodSupabase(entri.userId, entri.data as InputRekodKuiz);
      if (hasil.rekod) dihantar.add(kunci(entri));
    } catch {
      // Kekalkan rekod yang gagal untuk cubaan seterusnya.
    }
  }

  tulis(baca().filter((entri) => !dihantar.has(kunci(entri))));
  return dihantar.size;
}
