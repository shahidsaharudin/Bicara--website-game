/**
 * useVoiceEngine.ts — Enjin pengesanan suara Bahasa Melayu (ms-MY).
 *
 * Seni bina dwi-saluran (DEVELOPMENT.md §3):
 *   - Saluran 1: Web Audio API (AnalyserNode) -> VAD + FFT @ ~60fps (visual 2D/3D).
 *   - Saluran 2: SpeechRecognition ms-MY -> transkripsi (teleprompter & pemarkahan).
 *   - MediaRecorder -> main semula rakaman pelajar (Blob URL).
 *
 * Nilai audio masa nyata dibaca daripada `audioDataRef` di dalam gelung useFrame
 * tanpa mencetuskan re-render React (AGENT.md §4.1).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AudioData, VoiceError, VoiceErrorCode, VoiceStatus } from '@/types/bicara';

const FFT_SIZE = 256;
const BIN_COUNT = 32;
const VAD_THRESHOLD = 0.045; // ambang isSpeaking selepas normalisasi
const VAD_HOLD_MS = 220; // hold-time elak kelip animasi antara suku kata
const NOISE_FLOOR = 0.012;

const MIME_CALON = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
];

export type AudioDataRef = { current: AudioData };

function ciptaAudioData(): AudioData {
  return {
    rms: 0,
    normalized: 0,
    isSpeaking: false,
    fftBins: new Float32Array(BIN_COUNT),
    lastVoiceTime: 0,
  };
}

function mesejRalat(kod: VoiceErrorCode): string {
  switch (kod) {
    case 'NotAllowedError':
      return 'Kebenaran mikrofon ditolak. Sila benarkan akses mikrofon pada pelayar anda, kemudian cuba semula.';
    case 'NotFoundError':
      return 'Tiada mikrofon dikesan pada peranti anda. Sila sambungkan mikrofon dan cuba semula.';
    case 'NotReadableError':
      return 'Mikrofon sedang digunakan oleh aplikasi lain. Sila tutup aplikasi tersebut dan cuba semula.';
    case 'tidak-disokong':
      return 'Pelayar anda tidak menyokong pengesanan suara. Anda boleh teruskan dalam Mod Latihan Teks/Kendiri.';
    default:
      return 'Ralat mikrofon tidak diketahui. Anda boleh teruskan dalam Mod Latihan Teks/Kendiri.';
  }
}

export interface UseVoiceEngineResult {
  status: VoiceStatus;
  isSpeaking: boolean;
  audioDataRef: AudioDataRef;
  finalTranscript: string;
  interimTranscript: string;
  error: VoiceError | null;
  audioUrl: string | null;
  audioDataUrl: string | null;
  recordingSeconds: number;
  sttSupported: boolean;
  /** Mula merakam: minta mikrofon, pasang VAD/FFT, MediaRecorder & STT. */
  start: () => Promise<void>;
  /** Henti merakam & semak. */
  stop: () => void;
  /** Henti merakam dan tunggu sehingga Data URL rakaman suara siap. */
  stopAsync: () => Promise<string | null>;
  /** Bersihkan transkrip, ralat & rakaman. */
  reset: () => void;
  /** Buang ralat & kembali ke keadaan melahu. */
  clearError: () => void;
}

export function useVoiceEngine(): UseVoiceEngineResult {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<VoiceError | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const audioDataRef = useRef<AudioData>(ciptaAudioData());
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timeDataRef = useRef(new Uint8Array(FFT_SIZE));
  const freqDataRef = useRef(new Uint8Array(FFT_SIZE / 2));
  const isSpeakingRef = useRef(false);
  const lastVoiceRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const shouldRecognizeRef = useRef(false);
  const recordingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const sessionPrefixRef = useRef('');
  const finalTranscriptRef = useRef('');
  const interimTranscriptRef = useRef('');
  const audioUrlRef = useRef<string | null>(null);
  const audioDataUrlRef = useRef<string | null>(null);
  const stopResolversRef = useRef<Array<(url: string | null) => void>>([]);

  const sttSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }, []);

  const setRalat = useCallback((kod: VoiceErrorCode) => {
    setError({ kod, mesej: mesejRalat(kod) });
    setStatus('ralat');
  }, []);

  /* ---------- Pembersihan dalaman ---------- */
  const hentiGelung = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hentiStrim = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    sourceRef.current?.disconnect();
    sourceRef.current = null;
    analyserRef.current?.disconnect();
    analyserRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close();
    }
    audioCtxRef.current = null;
  }, []);

  const hentiRecognition = useCallback(() => {
    shouldRecognizeRef.current = false;
    const rec = recognitionRef.current;
    if (rec) {
      rec.onresult = null;
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.stop();
      } catch {
        /* abaikan */
      }
    }
    recognitionRef.current = null;
  }, []);

  /* ---------- Gelung VAD + FFT @ ~60fps ---------- */
  const mulaiGelung = useCallback(() => {
    const loop = () => {
      const analyser = analyserRef.current;
      if (!analyser) return;

      analyser.getByteTimeDomainData(timeDataRef.current);
      const buf = timeDataRef.current;
      let sum = 0;
      for (let i = 0; i < buf.length; i += 1) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / buf.length);
      const normalized = Math.max(0, Math.min(1, (rms - NOISE_FLOOR) * 5));

      const now = performance.now();
      if (normalized > VAD_THRESHOLD) lastVoiceRef.current = now;
      const speaking = now - lastVoiceRef.current < VAD_HOLD_MS;

      analyser.getByteFrequencyData(freqDataRef.current);
      const fftBins = audioDataRef.current.fftBins;
      const binSize = Math.floor(freqDataRef.current.length / BIN_COUNT);
      for (let i = 0; i < BIN_COUNT; i += 1) {
        let max = 0;
        for (let j = 0; j < binSize; j += 1) {
          const v = freqDataRef.current[i * binSize + j];
          if (v > max) max = v;
        }
        fftBins[i] = max / 255;
      }

      audioDataRef.current.rms = rms;
      audioDataRef.current.normalized = normalized;
      audioDataRef.current.isSpeaking = speaking;
      audioDataRef.current.lastVoiceTime = lastVoiceRef.current;

      if (speaking !== isSpeakingRef.current) {
        isSpeakingRef.current = speaking;
        setIsSpeaking(speaking);
      }

      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  /* ---------- STT ms-MY ---------- */
  const mulaiRecognition = useCallback(() => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return;
    shouldRecognizeRef.current = true;
    const rec = new Ctor();
    rec.lang = 'ms-MY';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const segmenFinal: string[] = [];
      let interim = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const hasil = event.results[i];
        const teks = (hasil[0]?.transcript ?? '').trim();
        if (!teks) continue;
        if (hasil.isFinal) {
          // Elak duplikasi segmen berturutan yang kadangkala berlaku pada Chrome/Edge
          const terakhir = segmenFinal[segmenFinal.length - 1];
          if (!terakhir || terakhir.toLowerCase() !== teks.toLowerCase()) {
            segmenFinal.push(teks);
          }
        } else {
          interim = `${interim} ${teks}`.trim();
        }
      }
      const sesiIni = segmenFinal.join(' ').trim();
      const penuh = [sessionPrefixRef.current, sesiIni].filter(Boolean).join(' ').trim();
      finalTranscriptRef.current = penuh;
      interimTranscriptRef.current = interim;
      setFinalTranscript(penuh);
      setInterimTranscript(interim);
    };

    rec.onerror = (event) => {
      const kod = event.error;
      if (kod === 'not-allowed' || kod === 'service-not-allowed') {
        setRalat('NotAllowedError');
      } else if (kod === 'audio-capture') {
        setRalat('NotFoundError');
      }
      // 'no-speech' & 'aborted' diabaikan — VAD masih berfungsi.
    };

    // Chrome menamatkan recognition secara automatik; mulakan semula jika masih merakam.
    rec.onend = () => {
      if (shouldRecognizeRef.current && recordingRef.current) {
        sessionPrefixRef.current = finalTranscriptRef.current;
        try {
          rec.start();
        } catch {
          /* abaikan ralat 'already started' */
        }
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      /* abaikan */
    }
  }, [setRalat]);

  /* ---------- Mula merakam ---------- */
  const start = useCallback(async () => {
    if (recordingRef.current) return;
    setError(null);
    sessionPrefixRef.current = '';
    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');
    setStatus('meminta');

    if (!navigator.mediaDevices?.getUserMedia) {
      setRalat('tidak-disokong');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;

      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new Ctx();
      audioCtxRef.current = audioCtx;
      if (audioCtx.state === 'suspended') await audioCtx.resume();

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0.75;
      analyserRef.current = analyser;
      const source = audioCtx.createMediaStreamSource(stream);
      sourceRef.current = source;
      source.connect(analyser);

      // MediaRecorder (main semula rakaman pelajar + simpan ke Supabase pada 24kbps Opus)
      try {
        const mime = MIME_CALON.find((m) => MediaRecorder.isTypeSupported(m));
        const opsi: MediaRecorderOptions = mime
          ? { mimeType: mime, audioBitsPerSecond: 24000 }
          : { audioBitsPerSecond: 24000 };
        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(stream, opsi);
        } catch {
          recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        }
        chunksRef.current = [];
        audioDataUrlRef.current = null;
        setAudioDataUrl(null);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const selesaiSemua = (dataUrl: string | null) => {
            const senarai = stopResolversRef.current.splice(0);
            senarai.forEach((fn) => fn(dataUrl));
            hentiStrim();
          };
          if (chunksRef.current.length === 0) {
            selesaiSemua(null);
            return;
          }
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          setAudioUrl(url);

          const reader = new FileReader();
          reader.onloadend = () => {
            const hasil =
              typeof reader.result === 'string' && reader.result.length <= 1_200_000
                ? reader.result
                : null;
            audioDataUrlRef.current = hasil;
            setAudioDataUrl(hasil);
            selesaiSemua(hasil);
          };
          reader.onerror = () => selesaiSemua(null);
          reader.readAsDataURL(blob);
        };
        recorder.start(250);
        recorderRef.current = recorder;
      } catch {
        recorderRef.current = null;
      }

      recordingRef.current = true;
      lastVoiceRef.current = performance.now();
      mulaiGelung();
      if (sttSupported) mulaiRecognition();

      startTimeRef.current = performance.now();
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((performance.now() - startTimeRef.current) / 1000);
      }, 200);

      setStatus('merakam');
    } catch (err) {
      const nama = (err as DOMException)?.name;
      if (nama === 'NotAllowedError' || nama === 'SecurityError') setRalat('NotAllowedError');
      else if (nama === 'NotFoundError' || nama === 'OverconstrainedError')
        setRalat('NotFoundError');
      else if (nama === 'NotReadableError') setRalat('NotReadableError');
      else setRalat('tidak-diketahui');
      hentiStrim();
      recordingRef.current = false;
    }
  }, [mulaiGelung, mulaiRecognition, setRalat, sttSupported, hentiStrim]);

  /* ---------- Henti merakam ---------- */
  const stop = useCallback(() => {
    if (!recordingRef.current) {
      setStatus((s) => (s === 'merakam' ? 'berhenti' : s));
      return;
    }
    recordingRef.current = false;
    hentiGelung();
    hentiRecognition();
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        hentiStrim();
      }
    } else {
      hentiStrim();
    }
    audioDataRef.current.rms = 0;
    audioDataRef.current.normalized = 0;
    audioDataRef.current.isSpeaking = false;
    audioDataRef.current.fftBins.fill(0);
    if (isSpeakingRef.current) {
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }
    setStatus('berhenti');
  }, [hentiGelung, hentiRecognition, hentiStrim]);

  /* ---------- Henti merakam & tunggu Data URL audio siap ---------- */
  const stopAsync = useCallback((): Promise<string | null> => {
    if (!recordingRef.current) {
      return Promise.resolve(audioDataUrlRef.current);
    }
    const adaRecorder = Boolean(recorderRef.current && recorderRef.current.state !== 'inactive');
    if (!adaRecorder) {
      stop();
      return Promise.resolve(audioDataUrlRef.current);
    }
    return new Promise<string | null>((resolve) => {
      let selesai = false;
      const tamat = (val: string | null) => {
        if (selesai) return;
        selesai = true;
        resolve(val);
      };
      stopResolversRef.current.push(tamat);
      window.setTimeout(() => tamat(audioDataUrlRef.current), 1500);
      stop();
    });
  }, [stop]);

  /* ---------- Set semula ---------- */
  const reset = useCallback(() => {
    stop();
    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');
    setRecordingSeconds(0);
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    audioDataUrlRef.current = null;
    setAudioUrl(null);
    setAudioDataUrl(null);
    setError(null);
    setStatus('idle');
  }, [stop]);

  const clearError = useCallback(() => {
    setError(null);
    setStatus('idle');
  }, []);

  /* ---------- Pembersihan semasa unmount ---------- */
  useEffect(() => {
    return () => {
      recordingRef.current = false;
      hentiGelung();
      hentiRecognition();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          /* abaikan */
        }
      }
      hentiStrim();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, [hentiGelung, hentiRecognition, hentiStrim]);

  return {
    status,
    isSpeaking,
    audioDataRef,
    finalTranscript,
    interimTranscript,
    error,
    audioUrl,
    audioDataUrl,
    recordingSeconds,
    sttSupported,
    start,
    stop,
    stopAsync,
    reset,
    clearError,
  };
}
