/**
 * Kontrak Data TypeScript — Permainan Interaktif BICARA
 * Selaras DEVELOPMENT.md §3.1
 */

export type BicaraStepKey = 'B1' | 'I' | 'C' | 'A1' | 'R' | 'A2';

export interface BicaraScriptSteps {
  B1: string; // B — Beri Pendapat
  I: string; // I — Idea Utama
  C: string; // C — Contoh
  A1: string; // A — Alasan
  R: string; // R — Rumusan
  A2: string; // A — Ayat Penghubung
}

export type CalonKey = 'Calon A' | 'Calon B' | 'Calon C' | 'Calon D' | 'Calon E';

export interface IsiCalon {
  id: string;
  calon: CalonKey;
  tajukIsi: string;
  kataKunci: string[];
  langkah: BicaraScriptSteps;
}

export type ArasKesukaran = 'rendah' | 'sederhana' | 'tinggi';

export interface SoalanPermainan {
  id: string;
  nomborSoalan: number;
  aras: ArasKesukaran;
  labelAras: string;
  tajukRingkas: string;
  soalan: string;
  kehendakSoalan: string;
  kosaKata: string[];
  senaraiIsi: IsiCalon[];
}

export interface TemaPulau {
  id: string; // 'tema-1' .. 'tema-6'
  kodPin: string; // 'T1' .. 'T6'
  namaTema: string;
  lokasiPeta: string; // 'Hutan Rimba', 'Pergunungan', ...
  koordinatPeta: { xPercent: number; yPercent: number };
  soalan: SoalanPermainan[];
}

export interface FormulaStep {
  kod: BicaraStepKey;
  huruf: string; // 'B' | 'I' | 'C' | 'A' | 'R' | 'A'
  nama: string; // 'Beri Pendapat' ...
  warna: string; // '#E63946' ...
  avatar: string; // '/assets/avatars/cutout_B.png'
  frasaBantu: string[];
}

export interface BicaraMeta {
  namaPermainan: string;
  slogan: string;
  sasaran: string;
  formula: FormulaStep[];
}

export interface BicaraData {
  meta: BicaraMeta;
  senaraiTema: TemaPulau[];
}

/* ============================================================
   Pemarkahan
   ============================================================ */
export type Bintang = 0 | 1 | 2 | 3;

export interface StepAttempt {
  kod: BicaraStepKey;
  transkrip: string;
  tempohSaat: number;
}

export interface PecahanMarkah {
  struktur: number; // /40
  wacana: number; // /20
  isi: number; // /25
  kelancaran: number; // /15
}

export interface BicaraScoreResult {
  markahAkhir: number; // 0 - 100
  bintang: Bintang;
  gelaran: string;
  pecahan: PecahanMarkah;
  transkrip: string;
  wpm: number;
  kataKunciDijumpai: string[];
  langkahSelesai: BicaraStepKey[];
  maklumBalas: string[];
}

/* ============================================================
   Kuiz Interaktif
   ============================================================ */
export type KuizJenis = 'langkah' | 'wacana' | 'susun';

export interface KuizSoalan {
  id: string;
  pusingan: 1 | 2 | 3;
  jenis: KuizJenis;
  arahan: string;
  soalan: string;
  pilihan: string[];
  jawapan: string; // untuk 'langkah' & 'wacana'
  susunan?: string[]; // untuk 'susun' (urutan betul)
  kad?: string[]; // untuk 'susun' (kad telah diacak)
  penjelasan: string;
}

/* ============================================================
   Store / Kemajuan Pelajar
   ============================================================ */
export interface PelajarProfile {
  id?: string;
  nama: string;
  kelas: string;
  emel: string;
}

export interface CikguProfile {
  id?: string;
  nama: string;
  sekolah: string;
  emel: string;
}

export interface MaklumBalasCikgu {
  ulasan: string;
  namaCikgu: string;
  tarikh: string;
  dibacaMurid: boolean;
}

export interface RekodUjianBertutur {
  id: string;
  userId?: string;
  namaMurid: string;
  kelas: string;
  emelMurid: string;
  temaKod: string;
  tajukSoalan: string;
  soalanId: string;
  tarikh: string;
  markahAkhir: number;
  bintang: Bintang;
  gelaran: string;
  calonDipilih?: string;
  pecahan: PecahanMarkah;
  markahKuiz?: number;
  transkripLangkah: Partial<Record<BicaraStepKey, string>>;
  audioLangkah?: Partial<Record<BicaraStepKey, string>>;
  maklumBalasCikgu?: MaklumBalasCikgu;
}

export interface SesiAktif {
  temaId: string;
  soalanId: string;
}

/** Status enjin suara */
export type VoiceStatus = 'idle' | 'meminta' | 'merakam' | 'berhenti' | 'ralat';

export type VoiceErrorCode =
  | 'NotAllowedError'
  | 'NotFoundError'
  | 'NotReadableError'
  | 'tidak-disokong'
  | 'tidak-diketahui';

export interface VoiceError {
  kod: VoiceErrorCode;
  mesej: string;
}

/** Data audio masa nyata yang dibaca dalam gelung useFrame (tanpa re-render React) */
export interface AudioData {
  rms: number; // 0..1 (mentah)
  normalized: number; // 0..1 (skala visual)
  isSpeaking: boolean;
  fftBins: Float32Array; // panjang 32
  lastVoiceTime: number;
}
