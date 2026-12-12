import type { ArasKesukaran, RekodUjianBertutur, SoalanPermainan } from '@/types/bicara';

const URUTAN_ARAS: ArasKesukaran[] = ['rendah', 'sederhana', 'tinggi'];
export const MARKAH_LULUS_AKTIVITI = 30; // Ambang satu bintang bagi kedua-dua modul.
export const PESAN_ARAS_TERKUNCI = 'Selesaikan aras sebelumnya untuk membuka cabaran ini.';

type Markah = Record<string, number>;

export function rekodMilikPelajar(rekod: RekodUjianBertutur, pelajar: { id?: string; emel: string }) {
  if (rekod.userId) return rekod.userId === pelajar.id;
  return !!pelajar.emel && rekod.emelMurid.toLowerCase() === pelajar.emel.toLowerCase();
}

export function kiraStatusAras(soalan: SoalanPermainan[], bintang: Markah, kuiz: Markah, rekod: RekodUjianBertutur[]) {
  const status = new Map(soalan.map((s) => {
    const rekodSoalan = rekod.filter((r) => r.soalanId === s.id);
    const bilBintang = Math.max(bintang[s.id] ?? 0, ...rekodSoalan.map((r) => r.bintang));
    const selesaiBertutur = bilBintang > 0 || rekodSoalan.some((r) => r.markahAkhir >= MARKAH_LULUS_AKTIVITI);
    const markahKuiz = [kuiz[s.id], ...rekodSoalan.map((r) => r.markahKuiz)]
      .reduce<number | undefined>((tertinggi, markah) => (
        typeof markah === 'number' ? Math.max(tertinggi ?? 0, markah) : tertinggi
      ), undefined);
    const selesaiKuiz = (markahKuiz ?? 0) >= MARKAH_LULUS_AKTIVITI;
    return [s.id, { bintang: bilBintang, markahKuiz, selesaiBertutur, selesaiKuiz, selesai: selesaiBertutur && selesaiKuiz, terbuka: false }];
  }));

  let terbuka = true;
  for (const aras of URUTAN_ARAS) {
    const statusSemasa = soalan.filter((s) => s.aras === aras).map((s) => status.get(s.id)!);
    for (const info of statusSemasa) info.terbuka = terbuka;
    terbuka = terbuka && statusSemasa.length > 0 && statusSemasa.every((info) => info.selesai);
  }
  return status;
}

export function susunSoalanMengikutAras(soalan: SoalanPermainan[]) {
  return [...soalan].sort((a, b) => URUTAN_ARAS.indexOf(a.aras) - URUTAN_ARAS.indexOf(b.aras));
}
