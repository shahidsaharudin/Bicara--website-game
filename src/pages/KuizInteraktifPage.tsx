/**
 * KuizInteraktifPage.tsx — Modul B: Kuiz Interaktif Formula BICARA.
 * 3 mekanik (kenal langkah, lengkapkan wacana, susun kad) dijana oleh quizGenerator.
 * Selaras PRD.md §4.3 & DEVELOPMENT.md §5.2.
 */
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { GameTopHeader } from '@/components/layout/GameTopHeader';
import { StarRating } from '@/components/common/StarRating';
import { janaKuiz } from '@/engines/quiz/quizGenerator';
import { useGameStore } from '@/store/useGameStore';
import { useTeacherStore } from '@/store/useTeacherStore';
import { useSenaraiTema } from '@/store/useQuestionBankStore';
import { cn } from '@/lib/cn';
import { soundManager } from '@/engines/audio/soundManager';
import type { Bintang } from '@/types/bicara';

function bintangKuiz(markah: number): Bintang {
  if (markah >= 80) return 3;
  if (markah >= 55) return 2;
  if (markah >= 30) return 1;
  return 0;
}

export function KuizInteraktifPage() {
  const { temaId } = useParams<{ temaId: string }>();
  const [carian] = useSearchParams();
  const senaraiTema = useSenaraiTema();
  const tema = senaraiTema.find((t) => t.id === temaId);
  const soalanId = carian.get('soalan') ?? tema?.soalan[0]?.id;
  const soalan = tema?.soalan.find((s) => s.id === soalanId);
  const pelajar = useGameStore((s) => s.pelajar);
  const tetapkanKuiz = useGameStore((s) => s.tetapkanKuiz);
  const simpanRekodKuiz = useTeacherStore((s) => s.simpanRekodKuiz);

  const kuiz = useMemo(() => (soalan ? janaKuiz(soalan) : []), [soalan]);

  const [indeks, setIndeks] = useState(0);
  const [pilihan, setPilihan] = useState<string | null>(null);
  const [susunan, setSusunan] = useState<string[]>([]);
  const [disemak, setDisemak] = useState(false);
  const [markah, setMarkah] = useState(0);
  const [selesai, setSelesai] = useState(false);
  const [kunci, setKunci] = useState(0);

  if (!tema || !soalan || kuiz.length === 0) {
    return (
      <div className="min-h-screen bg-parchment">
        <GameTopHeader />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="text-ink-soft">Kuiz tidak tersedia untuk soalan ini.</p>
          <Link to="/peta" className="mt-4 inline-block font-bold text-adventure underline">
            Kembali ke Peta
          </Link>
        </div>
      </div>
    );
  }

  const item = kuiz[indeks];
  const jumlah = kuiz.length;

  const reset = () => {
    setIndeks(0);
    setPilihan(null);
    setSusunan([]);
    setDisemak(false);
    setMarkah(0);
    setSelesai(false);
    setKunci((k) => k + 1);
  };

  const semakPilihan = () => {
    if (disemak || !pilihan) return;
    if (pilihan === item.jawapan) {
      setMarkah((m) => m + 1);
      soundManager.playSfx('correct');
    } else {
      soundManager.playSfx('wrong');
    }
    setDisemak(true);
  };

  const semakSusun = () => {
    if (disemak) return;
    if (susunan.join('|') === (item.susunan ?? []).join('|')) {
      setMarkah((m) => m + 1);
      soundManager.playSfx('correct');
    } else {
      soundManager.playSfx('wrong');
    }
    setDisemak(true);
  };

  const seterusnya = () => {
    if (indeks + 1 >= jumlah) {
      const peratus = Math.round((markah / jumlah) * 100);
      tetapkanKuiz(soalan.id, peratus);
      if (pelajar) {
        void simpanRekodKuiz({
          userId: pelajar.id ?? null,
          namaMurid: pelajar.nama,
          kelas: pelajar.kelas,
          emelMurid: pelajar.emel,
          temaKod: tema.kodPin,
          tajukSoalan: soalan.tajukRingkas,
          soalanId: soalan.id,
          markahKuiz: peratus,
        });
      }
      setSelesai(true);
      soundManager.playSfx(peratus >= 55 ? 'fanfare' : 'open');
      if (peratus >= 55) void confetti({ particleCount: 120, spread: 80, origin: { y: 0.7 } });
      return;
    }
    soundManager.playSfx('click');
    setIndeks((i) => i + 1);
    setPilihan(null);
    setSusunan([]);
    setDisemak(false);
  };

  const peratusAkhir = Math.round((markah / jumlah) * 100);

  if (selesai) {
    return (
      <div className="min-h-screen bg-parchment">
        <GameTopHeader />
        <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
          <div className="parchment-card p-8">
            <h1 className="font-display text-3xl font-extrabold text-ink">Kuiz Selesai!</h1>
            <p className="mt-2 text-ink-soft">{soalan.tajukRingkas}</p>
            <p className="mt-6 font-display text-5xl font-extrabold text-adventure">
              {peratusAkhir}%
            </p>
            <p className="text-sm text-ink-soft">
              {markah} / {jumlah} betul
            </p>
            <div className="mt-4 flex justify-center">
              <StarRating bintang={bintangKuiz(peratusAkhir)} saiz={30} />
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/peta"
                className="flex items-center gap-1.5 rounded-2xl border border-parchment-border bg-white px-5 py-3 text-sm font-bold text-ink hover:border-adventure"
              >
                <ArrowLeft size={16} /> Kembali ke Peta
              </Link>
              <button
                type="button"
                onClick={reset}
                className="flex items-center gap-1.5 rounded-2xl border border-parchment-border bg-parchment-card px-5 py-3 text-sm font-bold text-ink"
              >
                <RotateCcw size={16} /> Cuba Lagi
              </button>
              <Link
                to={`/permainan?tema=${tema.id}&soalan=${soalan.id}`}
                className="rounded-2xl border border-gold bg-adventure px-5 py-3 text-sm font-bold text-white shadow"
              >
                Latihan Bertutur →
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-parchment pb-16">
      <GameTopHeader />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <Link
          to="/peta"
          className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-adventure"
        >
          <ArrowLeft size={16} /> Kembali ke Peta Pulau
        </Link>

        {/* Pengepala + kemajuan */}
        <div className="mt-4 rounded-2xl border border-parchment-border bg-parchment-card p-4">
          <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
            <span>{item.arahan}</span>
            <span>
              {indeks + 1} / {jumlah}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-parchment-border">
            <div
              className="h-full rounded-full bg-adventure transition-all"
              style={{ width: `${((indeks + (disemak ? 1 : 0)) / jumlah) * 100}%` }}
            />
          </div>
        </div>

        {/* Soalan */}
        <div className="mt-5 rounded-3xl border border-parchment-border bg-parchment-card p-5">
          <p className="mb-2 inline-block rounded-lg bg-adventure/10 px-3 py-1 text-xs font-bold text-adventure">
            {item.jenis === 'langkah'
              ? 'Arahan: Baca ayat di bawah, kemudian sila pilih langkah Formula BICARA yang betul.'
              : item.jenis === 'wacana'
                ? 'Arahan: Baca ayat di bawah, kemudian sila pilih penanda wacana yang paling tepat.'
                : 'Arahan: Sila susun semula kad ayat berikut mengikut urutan Formula B-I-C-A-R-A yang betul.'}
          </p>
          <p className="text-base font-semibold leading-relaxed text-ink">{item.soalan}</p>

          {item.jenis !== 'susun' ? (
            <div className="mt-4 grid gap-2">
              <p className="text-xs font-bold text-ink-soft">Sila pilih jawapan berikut:</p>
              {item.pilihan.map((p) => {
                const dipilih = pilihan === p;
                const betul = p === item.jawapan;
                return (
                  <button
                    key={p}
                    type="button"
                    disabled={disemak}
                    onClick={() => setPilihan(p)}
                    className={cn(
                      'flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition',
                      disemak && betul
                        ? 'border-step-a2 bg-step-a2/10 text-ink'
                        : disemak && dipilih && !betul
                          ? 'border-step-b bg-step-b/10 text-ink'
                          : dipilih
                            ? 'border-adventure bg-adventure/10 text-ink'
                            : 'border-parchment-border bg-parchment hover:border-adventure/50',
                    )}
                  >
                    <span>{p}</span>
                    {disemak && betul && <CheckCircle2 size={18} className="text-step-a2" />}
                    {disemak && dipilih && !betul && <XCircle size={18} className="text-step-b" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <BlokSusun
              key={kunci}
              kad={item.kad ?? []}
              susunan={susunan}
              disemak={disemak}
              onToggle={(kad) =>
                setSusunan((s) => (s.includes(kad) ? s.filter((x) => x !== kad) : [...s, kad]))
              }
            />
          )}

          {disemak && (
            <div
              className={cn(
                'mt-4 rounded-xl border p-3 text-sm',
                (item.jenis === 'susun'
                  ? susunan.join('|') === (item.susunan ?? []).join('|')
                  : pilihan === item.jawapan)
                  ? 'border-step-a2 bg-step-a2/10 text-ink'
                  : 'border-step-b bg-step-b/10 text-ink',
              )}
            >
              {item.penjelasan}
            </div>
          )}

          <div className="mt-5 flex justify-end gap-2">
            {!disemak ? (
              <button
                type="button"
                onClick={item.jenis === 'susun' ? semakSusun : semakPilihan}
                disabled={
                  item.jenis === 'susun'
                    ? susunan.length !== (item.susunan?.length ?? 0)
                    : !pilihan
                }
                className="rounded-xl border border-gold bg-adventure px-5 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Semak Jawapan
              </button>
            ) : (
              <button
                type="button"
                onClick={seterusnya}
                className="rounded-xl border border-gold bg-adventure px-5 py-2.5 text-sm font-bold text-white"
              >
                {indeks + 1 >= jumlah ? 'Lihat Keputusan' : 'Soalan Seterusnya →'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function BlokSusun({
  kad,
  susunan,
  disemak,
  onToggle,
}: {
  kad: string[];
  susunan: string[];
  disemak: boolean;
  onToggle: (kad: string) => void;
}) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs font-bold uppercase text-ink-soft">
        Klik kad mengikut urutan B → I → C → A → R → A
      </p>
      <div className="space-y-2">
        {kad.map((item, i) => {
          const posisi = susunan.indexOf(item);
          const dipilih = posisi >= 0;
          return (
            <button
              key={`${item}-${i}`}
              type="button"
              disabled={disemak}
              onClick={() => onToggle(item)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition',
                dipilih
                  ? 'border-adventure bg-adventure/10'
                  : 'border-parchment-border bg-parchment hover:border-adventure/50',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  dipilih ? 'bg-adventure text-white' : 'bg-parchment-border text-ink-soft',
                )}
              >
                {dipilih ? posisi + 1 : '·'}
              </span>
              <span className="text-ink">{item}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
