/**
 * PermainanBicaraPage.tsx — 05 Studio Permainan BICARA (Gaya Poster Rasmi).
 * Voice engine + mikrofon 3D + 6 avatar 2D + panel skrip + pemarkahan rubrik.
 * Selaras PRD.md §3.5 & §4.1, DEVELOPMENT.md §5.3.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardCheck, Mic } from 'lucide-react';
import { GameTopHeader } from '@/components/layout/GameTopHeader';
import { FloatingAvatarUnit } from '@/components/avatars/FloatingAvatarUnit';
import { BicaraHeroMic } from '@/components/microphone/BicaraHeroMic';
import { ScriptTeleprompter } from '@/components/script/ScriptTeleprompter';
import { StarRating } from '@/components/common/StarRating';
import { formulaByKod, URUTAN_LANGKAH } from '@/data/bicaraData';
import { useSenaraiTema } from '@/store/useQuestionBankStore';
import { useVoiceEngine } from '@/engines/voice/useVoiceEngine';
import { scoreSession } from '@/engines/voice/speechScorer';
import { speakCalon } from '@/engines/voice/ttsSimulator';
import { soundManager } from '@/engines/audio/soundManager';
import { useGameStore } from '@/store/useGameStore';
import { useTeacherStore } from '@/store/useTeacherStore';
import { cn } from '@/lib/cn';
import type { BicaraScoreResult, BicaraStepKey, SoalanPermainan, StepAttempt } from '@/types/bicara';

const KIRI: BicaraStepKey[] = ['B1', 'I', 'C'];
const KANAN: BicaraStepKey[] = ['A1', 'R', 'A2'];

const SOALAN_PERCUBAAN: SoalanPermainan = {
  id: 'percubaan-mic',
  nomborSoalan: 1,
  aras: 'rendah',
  labelAras: 'Uji Mikrofon',
  tajukRingkas: 'Latihan Percubaan & Uji Mikrofon BICARA',
  soalan: 'Bagaimanakah latihan bertutur menggunakan BICARA membantu anda bersedia sebelum ujian sebenar?',
  kehendakSoalan: 'Gunakan skrip percubaan ini untuk menguji kejelasan mikrofon dan membiasakan diri dengan 6 langkah Formula BICARA.',
  kosaKata: ['latihan bertutur', 'mikrofon', 'sebutan jelas', 'formula BICARA', 'keyakinan diri'],
  senaraiIsi: [
    {
      id: 'percubaan-isi-1',
      calon: 'Calon A',
      tajukIsi: 'Membina keyakinan bertutur melalui percubaan awal',
      kataKunci: ['latihan bertutur', 'mikrofon', 'sebutan', 'yakin', 'BICARA'],
      langkah: {
        B1: 'Pada pendapat saya, latihan percubaan menggunakan BICARA sangat membantu sebelum memulakan cabaran sebenar.',
        I: 'Pelajar dapat menguji mikrofon dan membiasakan diri dengan susunan idea mengikut formula BICARA.',
        C: 'Sebagai contoh, saya boleh membaca skrip panduan ini sambil menyemak kelantangan suara dan kejelasan sebutan.',
        A1: 'Hal ini demikian kerana persediaan awal dapat mengurangkan rasa gugup dan meningkatkan keyakinan diri.',
        R: 'Jelaslah bahawa latihan percubaan ini memudahkan saya bertutur dengan lebih lancar dan tersusun.',
        A2: 'Selepas mikrofon saya berfungsi dengan baik, saya kini bersedia untuk memulakan cabaran Tema T1 di Pulau BICARA.',
      },
    },
  ],
};

export function PermainanBicaraPage({ modPercubaan = false }: { modPercubaan?: boolean }) {
  const navigate = useNavigate();
  const [carian] = useSearchParams();
  const pelajar = useGameStore((s) => s.pelajar);
  const kuizMarkah = useGameStore((s) => s.kuizMarkah);
  const sesiAktif = useGameStore((s) => s.sesiAktif);
  const setSesiAktif = useGameStore((s) => s.setSesiAktif);
  const tetapkanBintang = useGameStore((s) => s.tetapkanBintang);
  const simpanRekodBertutur = useTeacherStore((s) => s.simpanRekodBertutur);

  const senaraiTema = useSenaraiTema();
  const temaId = carian.get('tema') ?? sesiAktif?.temaId ?? 'tema-1';
  const tema = senaraiTema.find((t) => t.id === temaId);
  const soalanId = carian.get('soalan') ?? sesiAktif?.soalanId ?? tema?.soalan[0]?.id;
  const soalan = modPercubaan ? SOALAN_PERCUBAAN : tema?.soalan.find((s) => s.id === soalanId);

  const v = useVoiceEngine();

  const [indeksIsi, setIndeksIsi] = useState(0);
  const [langkahAktif, setLangkahAktif] = useState<BicaraStepKey>('B1');
  const [percubaan, setPercubaan] = useState<StepAttempt[]>([]);
  const [audioPerLangkah, setAudioPerLangkah] = useState<Partial<Record<BicaraStepKey, string>>>({});
  const [keputusan, setKeputusan] = useState<BicaraScoreResult | null>(null);
  const [kendiri, setKendiri] = useState<BicaraStepKey[]>([]);
  const [modKendiri, setModKendiri] = useState(false);

  // Set semula pilihan calon ke Calon A apabila soalan bertukar
  useEffect(() => {
    setIndeksIsi(0);
  }, [soalan?.id]);

  const isi = soalan?.senaraiIsi[indeksIsi] ?? soalan?.senaraiIsi[0];
  const aras = soalan?.aras ?? 'rendah';
  const modSkrip = aras === 'rendah' ? 'penuh' : 'kata-kunci';

  // Senyapkan audio ketika meminta mikrofon dan merakam; pulihkan selepas rakaman berhenti.
  useEffect(() => {
    soundManager.setPageMuted(v.status === 'meminta' || v.status === 'merakam');
  }, [v.status]);

  useEffect(() => () => soundManager.setPageMuted(false), []);

  // Simpan rakaman suara (Data URL) bagi langkah aktif sebaik tersedia daripada enjin suara
  useEffect(() => {
    const sumber = v.audioDataUrl ?? v.audioUrl;
    if (!sumber) return;
    setAudioPerLangkah((prev) => ({ ...prev, [langkahAktif]: sumber }));
  }, [v.audioDataUrl, v.audioUrl, langkahAktif]);

  const langkahSelesai = useMemo(
    () => percubaan.filter((p) => p.transkrip.trim().length > 0).map((p) => p.kod),
    [percubaan],
  );

  const transkripTersimpan = useMemo(
    () => percubaan.find((p) => p.kod === langkahAktif)?.transkrip ?? '',
    [percubaan, langkahAktif],
  );

  const transkripPenuh = useMemo(() => {
    if (v.status === 'merakam') {
      return [transkripTersimpan, v.finalTranscript, v.interimTranscript]
        .filter(Boolean)
        .join(' ')
        .trim();
    }
    return transkripTersimpan;
  }, [v.status, transkripTersimpan, v.finalTranscript, v.interimTranscript]);

  const audioLangkahAktif = audioPerLangkah[langkahAktif] ?? v.audioDataUrl ?? v.audioUrl;

  const simpanPercubaan = useCallback(async (): Promise<string | null> => {
    const teksBaharu = `${v.finalTranscript} ${v.interimTranscript}`.trim();
    const gabungan = [transkripTersimpan, teksBaharu].filter(Boolean).join(' ').trim();
    const saat = v.recordingSeconds;
    const kodSemasa = langkahAktif;
    const audioData = await v.stopAsync();
    if (audioData) {
      setAudioPerLangkah((prev) => ({ ...prev, [kodSemasa]: audioData }));
    }
    setPercubaan((prev) => {
      const lama = prev.find((p) => p.kod === kodSemasa);
      return [
        ...prev.filter((p) => p.kod !== kodSemasa),
        { kod: kodSemasa, transkrip: gabungan, tempohSaat: (lama?.tempohSaat ?? 0) + saat },
      ];
    });
    return audioData;
  }, [langkahAktif, transkripTersimpan, v]);

  const ubahTranskripManual = useCallback(
    (teks: string) => {
      setPercubaan((prev) => {
        const lama = prev.find((p) => p.kod === langkahAktif);
        return [
          ...prev.filter((p) => p.kod !== langkahAktif),
          { kod: langkahAktif, transkrip: teks, tempohSaat: lama?.tempohSaat ?? 0 },
        ];
      });
    },
    [langkahAktif],
  );

  const padamLangkahAktif = useCallback(() => {
    if (v.status === 'merakam') v.stop();
    v.reset();
    setPercubaan((prev) => prev.filter((p) => p.kod !== langkahAktif));
    setAudioPerLangkah((prev) => {
      const salinan = { ...prev };
      delete salinan[langkahAktif];
      return salinan;
    });
  }, [langkahAktif, v]);

  const keLangkah = useCallback(
    async (kod: BicaraStepKey) => {
      if (v.status === 'merakam') await simpanPercubaan();
      v.reset();
      setLangkahAktif(kod);
    },
    [simpanPercubaan, v],
  );

  const langkahSeterusnya = useCallback(async () => {
    if (v.status === 'merakam') await simpanPercubaan();
    v.reset();
    const idx = URUTAN_LANGKAH.indexOf(langkahAktif);
    const seterusnya = URUTAN_LANGKAH[Math.min(idx + 1, URUTAN_LANGKAH.length - 1)];
    setLangkahAktif(seterusnya);
  }, [langkahAktif, simpanPercubaan, v]);

  const semakKeputusan = useCallback(async () => {
    if (!soalan || !isi) return;

    const sedangMerakam = v.status === 'merakam';
    const teksAktifFinal = sedangMerakam
      ? [transkripTersimpan, v.finalTranscript, v.interimTranscript].filter(Boolean).join(' ').trim()
      : transkripTersimpan;
    const lamaAktif = percubaan.find((p) => p.kod === langkahAktif);
    const tempohAktif = (lamaAktif?.tempohSaat ?? 0) + (sedangMerakam ? v.recordingSeconds : 0);

    // Tunggu rakaman mikrofon tamat sepenuhnya supaya fail audio Data URL sempat dijana
    const audioBaru = sedangMerakam ? await simpanPercubaan() : (v.audioDataUrl ?? null);

    // Kekalkan SEMUA langkah yang telah direkod (jangan buang langkahAktif apabila sudah berhenti!)
    const percubaanFinal: StepAttempt[] = [
      ...percubaan.filter((p) => p.kod !== langkahAktif),
      ...(teksAktifFinal
        ? [{ kod: langkahAktif, transkrip: teksAktifFinal, tempohSaat: tempohAktif }]
        : []),
    ];

    const audioGabungan: Partial<Record<BicaraStepKey, string>> = {
      ...audioPerLangkah,
      ...(audioBaru ? { [langkahAktif]: audioBaru } : {}),
    };
    const audioUntukDb = Object.fromEntries(
      Object.entries(audioGabungan).filter(
        ([, u]) => typeof u === 'string' && u.startsWith('data:'),
      ),
    ) as Partial<Record<BicaraStepKey, string>>;

    const hasil = scoreSession({
      kataKunci: isi.kataKunci,
      percubaan: percubaanFinal,
      aras,
      modKendiri,
      langkahDilaporkan: kendiri,
    });
    setKeputusan(hasil);
    if (!modPercubaan) {
      tetapkanBintang(soalan.id, hasil.bintang);
      if (pelajar && tema) {
        const transkripLangkah: Partial<Record<BicaraStepKey, string>> = {};
        percubaanFinal.forEach((p) => {
          if (p.transkrip.trim()) transkripLangkah[p.kod] = p.transkrip.trim();
        });
        void simpanRekodBertutur({
          userId: pelajar.id ?? null,
          namaMurid: pelajar.nama,
          kelas: pelajar.kelas,
          emelMurid: pelajar.emel,
          temaKod: tema.kodPin,
          tajukSoalan: soalan.tajukRingkas,
          soalanId: soalan.id,
          markahAkhir: hasil.markahAkhir,
          bintang: hasil.bintang,
          gelaran: hasil.gelaran,
          calonDipilih: isi.calon,
          pecahan: hasil.pecahan,
          markahKuiz: kuizMarkah[soalan.id],
          transkripLangkah,
          audioLangkah: audioUntukDb,
        });
      }
    }
    if (hasil.bintang >= 2) {
      void confetti({ particleCount: 150, spread: 90, origin: { y: 0.65 } });
    }
  }, [aras, audioPerLangkah, isi, kendiri, kuizMarkah, langkahAktif, modKendiri, modPercubaan, pelajar, percubaan, simpanPercubaan, simpanRekodBertutur, soalan, tema, tetapkanBintang, transkripTersimpan, v]);

  const mainCalonSeterusnya = useCallback(async () => {
    if (!soalan || modSkrip !== 'kata-kunci') return;
    const seterusnya = soalan.senaraiIsi[indeksIsi + 1];
    if (seterusnya) {
      await speakCalon(seterusnya.calon, `${seterusnya.langkah.B1} ${seterusnya.langkah.I}`);
    }
  }, [indeksIsi, soalan, modSkrip]);

  if (!tema || !soalan || !isi) {
    return (
      <div className="min-h-screen bg-royal">
        <GameTopHeader />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center text-white">
          <p>Soalan tidak dijumpai.</p>
          <Link to="/peta" className="mt-4 inline-block font-bold text-gold-soft underline">
            Kembali ke Peta
          </Link>
        </div>
      </div>
    );
  }

  const mainRakaman = useCallback(() => {
    if (audioLangkahAktif) void new Audio(audioLangkahAktif).play();
  }, [audioLangkahAktif]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-royal via-royal-mid to-royal-deep pb-12">
      <GameTopHeader />

      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6">
        {/* Bar atas */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
          <div className="flex items-center gap-3">
            <Link
              to="/peta"
              className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <ArrowLeft size={14} /> Peta
            </Link>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-gold-soft">
                {modPercubaan ? 'LATIHAN PERCUBAAN · UJI MIKROFON' : `${tema.kodPin} · ${soalan.labelAras}`}
              </p>
              <p className="max-w-xl text-sm font-semibold text-white">{soalan.tajukRingkas}</p>
            </div>
          </div>
          {modPercubaan ? (
            <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white">
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full',
                  v.status === 'merakam'
                    ? v.isSpeaking
                      ? 'animate-ping bg-[#6BE385]'
                      : 'bg-[#FFD426]'
                    : 'bg-slate-400',
                )}
              />
              <span>
                {v.status === 'merakam'
                  ? v.isSpeaking
                    ? 'Suara Dikesan! Mikrofon Baik'
                    : 'Mikrofon Aktif — Cuba Bercakap'
                  : 'Mod Percubaan (Tanpa Penalti Markah)'}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5">
              <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-white/80">
                PILIH CALON:
              </span>
              {soalan.senaraiIsi.map((item, idx) => {
                const huruf = item.calon.replace(/^Calon\s+/i, '') || String.fromCharCode(65 + idx);
                const aktif = idx === indeksIsi;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (v.status === 'merakam') v.stop();
                      v.reset();
                      setIndeksIsi(idx);
                      setLangkahAktif('B1');
                      setPercubaan([]);
                      setAudioPerLangkah({});
                      setKeputusan(null);
                    }}
                    title={`${item.calon}: ${item.tajukIsi}`}
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold transition',
                      aktif
                        ? 'bg-gold text-royal-night shadow'
                        : 'bg-white/10 text-white/85 hover:bg-white/20',
                    )}
                  >
                    {huruf}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Ralat mikrofon */}
        {v.error && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-step-b/60 bg-step-b/15 px-4 py-3 text-white">
            <AlertTriangle size={20} className="text-step-b" />
            <p className="flex-1 text-sm">{v.error.mesej}</p>
            <button
              type="button"
              onClick={() => void v.start()}
              className="rounded-lg border border-white/40 bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
            >
              Cuba Semula Kebenaran Mikrofon
            </button>
            <button
              type="button"
              onClick={() => {
                v.clearError();
                setModKendiri(true);
              }}
              className="rounded-lg border border-gold bg-gold/90 px-3 py-1.5 text-xs font-bold text-royal-night"
            >
              Teruskan Mod Latihan Teks/Kendiri
            </button>
          </div>
        )}

        {/* Grid studio */}
        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_minmax(320px,1.2fr)_1fr]">
          {/* Avatar kiri */}
          <div className="order-2 flex flex-wrap justify-center gap-3 lg:order-1 lg:flex-col lg:items-center">
            {KIRI.map((kod, i) => (
              <FloatingAvatarUnit
                key={kod}
                kod={kod}
                index={i}
                isActive={kod === langkahAktif}
                isSpeaking={kod === langkahAktif && v.isSpeaking}
                isCompleted={langkahSelesai.includes(kod)}
                onSelect={() => keLangkah(kod)}
              />
            ))}
          </div>

          {/* Mikrofon tengah */}
          <div className="order-1 flex flex-col items-center lg:order-2">
            <BicaraHeroMic
              audioDataRef={v.audioDataRef}
              isSpeaking={v.isSpeaking}
              status={v.status}
              langkahAktif={langkahAktif}
              langkahSelesai={langkahSelesai}
              recordingSeconds={v.recordingSeconds}
              audioUrl={v.audioUrl}
              onPilihLangkah={(kod) => {
                soundManager.playSfx('click');
                keLangkah(kod);
              }}
              onMula={() => {
                soundManager.playSfx('micStart');
                void v.start();
              }}
              onHenti={() => {
                soundManager.playSfx('micStop');
                simpanPercubaan();
              }}
              onUlang={mainRakaman}
              onSeterusnya={() => {
                soundManager.playSfx('click');
                langkahSeterusnya();
              }}
            />
          </div>

          {/* Avatar kanan */}
          <div className="order-3 flex flex-wrap justify-center gap-3 lg:flex-col lg:items-center">
            {KANAN.map((kod, i) => (
              <FloatingAvatarUnit
                key={kod}
                kod={kod}
                index={i + 3}
                isActive={kod === langkahAktif}
                isSpeaking={kod === langkahAktif && v.isSpeaking}
                isCompleted={langkahSelesai.includes(kod)}
                onSelect={() => keLangkah(kod)}
              />
            ))}
          </div>
        </div>

        {/* Panel transkrip suara + panel sisi */}
        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_340px]">
          <ScriptTeleprompter
            soalan={soalan.soalan}
            kodAktif={langkahAktif}
            transkrip={transkripPenuh}
            transkripInterim={v.status === 'merakam' ? v.interimTranscript : ''}
            sedangMerakam={v.status === 'merakam'}
            suaraDikesan={v.isSpeaking}
            adaAudio={Boolean(audioLangkahAktif)}
            langkahSelesai={langkahSelesai}
            onUbahTranskrip={ubahTranskripManual}
            onPadam={padamLangkahAktif}
            onDengarSemula={mainRakaman}
            onPilihLangkah={keLangkah}
          />

          <div className="space-y-3">
            {/* Senarai semak langkah */}
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gold-soft">
                Senarai Semak B-I-C-A-R-A
              </p>
              <ul className="space-y-1.5">
                {URUTAN_LANGKAH.map((kod) => {
                  const step = formulaByKod[kod];
                  const selesai = langkahSelesai.includes(kod);
                  const cubaan = percubaan.find((p) => p.kod === kod);
                  return (
                    <li key={kod} className="flex items-center justify-between text-xs text-white">
                      <span className="flex items-center gap-2">
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: step.warna }}
                        >
                          {step.huruf}
                        </span>
                        {step.nama}
                      </span>
                      <span className="flex items-center gap-1 text-white/70">
                        {cubaan ? `${cubaan.tempohSaat.toFixed(1)}s` : '—'}
                        {selesai && <CheckCircle2 size={14} className="text-step-a2" />}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Mod kendiri (pelayar tanpa STT) */}
            {(!v.sttSupported || modKendiri) && (
              <div className="rounded-2xl border border-gold/50 bg-gold/10 p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gold-soft">
                  Mod Latihan Teks/Kendiri
                </p>
                <p className="mb-2 text-[11px] text-white/80">
                  Tandakan langkah yang telah anda laksanakan dengan lantang.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {URUTAN_LANGKAH.map((kod) => {
                    const tanda = kendiri.includes(kod);
                    return (
                      <button
                        key={kod}
                        type="button"
                        onClick={() =>
                          setKendiri((prev) =>
                            prev.includes(kod) ? prev.filter((x) => x !== kod) : [...prev, kod],
                          )
                        }
                        className={cn(
                          'rounded-lg border px-2.5 py-1 text-[11px] font-bold transition',
                          tanda
                            ? 'border-step-a2 bg-step-a2 text-white'
                            : 'border-white/25 bg-white/10 text-white/80',
                        )}
                      >
                        {formulaByKod[kod].huruf}
                        {kod === 'A1' ? '(Alasan)' : kod === 'A2' ? '(Penghubung)' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Main semula rakaman */}
            {v.audioUrl && <audio controls src={v.audioUrl} className="w-full" />}

            {/* Simulasi calon seterusnya (aras tinggi) */}
            {modSkrip === 'kata-kunci' && (
              <button
                type="button"
                onClick={() => void mainCalonSeterusnya()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 py-2.5 text-xs font-bold text-white hover:bg-white/20"
              >
                <Mic size={14} /> ▶ Dengar Respons Calon Seterusnya
              </button>
            )}

            {/* Semak keputusan */}
            <button
              type="button"
              onClick={semakKeputusan}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-gold bg-gold py-3 text-sm font-extrabold text-royal-night shadow-lg transition hover:bg-gold-soft"
            >
              <ClipboardCheck size={18} /> Hentikan &amp; Semak Keputusan BICARA
            </button>
          </div>
        </div>
      </div>

      {keputusan && (
        <ModalKeputusan
          keputusan={keputusan}
          tajukSoalan={soalan.tajukRingkas}
          onTutup={() => setKeputusan(null)}
          onUlang={() => {
            setKeputusan(null);
            setPercubaan([]);
            setKendiri([]);
            v.reset();
            setLangkahAktif('B1');
          }}
          onSeterusnya={() => {
            setKeputusan(null);
            setSesiAktif(null);
            navigate('/peta');
          }}
        />
      )}
    </div>
  );
}

function ModalKeputusan({
  keputusan,
  tajukSoalan,
  onTutup,
  onUlang,
  onSeterusnya,
}: {
  keputusan: BicaraScoreResult;
  tajukSoalan: string;
  onTutup: () => void;
  onUlang: () => void;
  onSeterusnya?: () => void;
}) {
  const bar = [
    { label: 'Struktur BICARA', nilai: keputusan.pecahan.struktur, maks: 40, warna: '#1D84E5' },
    { label: 'Penanda Wacana', nilai: keputusan.pecahan.wacana, maks: 20, warna: '#8B3DFF' },
    { label: 'Isi & Kata Kunci', nilai: keputusan.pecahan.isi, maks: 25, warna: '#F5931E' },
    { label: 'Kelancaran & Tempo', nilai: keputusan.pecahan.kelancaran, maks: 15, warna: '#23B26D' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onTutup}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-gold-frame bg-parchment-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-royal to-royal-mid px-6 py-5 text-center text-white">
          <p className="text-xs font-bold uppercase tracking-wider text-gold-soft">Keputusan BICARA</p>
          <h2 className="font-display text-2xl font-extrabold">{tajukSoalan}</h2>
          <p className="mt-3 font-display text-5xl font-extrabold text-gold-soft">
            {keputusan.markahAkhir}
            <span className="text-2xl">/100</span>
          </p>
          <div className="mt-2 flex justify-center">
            <StarRating bintang={keputusan.bintang} saiz={34} />
          </div>
          <p className="mt-2 text-sm font-semibold">{keputusan.gelaran}</p>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-6">
          {/* Pecahan markah */}
          <div className="space-y-3">
            {bar.map((b) => (
              <div key={b.label}>
                <div className="flex justify-between text-xs font-semibold text-ink-soft">
                  <span>{b.label}</span>
                  <span>
                    {b.nilai} / {b.maks}
                  </span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-parchment-border">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${(b.nilai / b.maks) * 100}%`, backgroundColor: b.warna }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Statistik */}
          <div className="mt-4 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl border border-parchment-border bg-parchment p-3">
              <p className="font-display text-xl font-extrabold text-ink">{keputusan.wpm}</p>
              <p className="text-[11px] text-ink-soft">Patah perkataan/minit</p>
            </div>
            <div className="rounded-xl border border-parchment-border bg-parchment p-3">
              <p className="font-display text-xl font-extrabold text-ink">
                {keputusan.kataKunciDijumpai.length}
              </p>
              <p className="text-[11px] text-ink-soft">Kata kunci isi dijumpai</p>
            </div>
          </div>

          {/* Transkrip */}
          {keputusan.transkrip && (
            <details className="mt-4 rounded-xl border border-parchment-border bg-parchment p-3">
              <summary className="cursor-pointer text-xs font-bold uppercase text-ink-soft">
                Lihat Transkrip Rakaman
              </summary>
              <p className="mt-2 text-sm italic text-ink">{keputusan.transkrip}</p>
            </details>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-3 border-t border-parchment-border p-4">
          <button
            type="button"
            onClick={onUlang}
            className="rounded-2xl border border-parchment-border bg-parchment-card px-5 py-2.5 text-sm font-bold text-ink"
          >
            Ulang Latihan
          </button>
          {onSeterusnya && (
            <button
              type="button"
              onClick={onSeterusnya}
              className="rounded-2xl border border-gold bg-adventure px-5 py-2.5 text-sm font-bold text-white shadow"
            >
              Selesai &amp; Kembali ke Peta
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
