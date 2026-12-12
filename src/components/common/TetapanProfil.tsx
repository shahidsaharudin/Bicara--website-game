import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Settings, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { muatSekolahAktifSupabase } from '@/lib/supabaseService';

interface Props {
  userId: string;
  emel: string;
  nama: string;
  kelasAtauPanitia: string;
  guru?: boolean;
  onSimpan: (nama: string, kelasAtauPanitia: string) => void;
  onTutup: () => void;
}

export function TetapanProfil({ userId, emel, nama, kelasAtauPanitia, guru, onSimpan, onTutup }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [namaBaharu, setNamaBaharu] = useState(nama);
  const [kelas, setKelas] = useState(kelasAtauPanitia);
  const [sekolah, setSekolah] = useState<string | null>(null);
  const [permohonan, setPermohonan] = useState('');
  const [memuat, setMemuat] = useState(true);
  const [sedia, setSedia] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [ralat, setRalat] = useState('');
  const [notis, setNotis] = useState('');

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);

  useEffect(() => {
    let aktif = true;
    void (async () => {
      try {
        const [profil, sekolahAktif] = await Promise.all([
          supabase.rpc('bicara_permohonan_sekolah_sendiri'),
          muatSekolahAktifSupabase(),
        ]);
        if (!aktif) return;
        if (profil.error) throw profil.error;
        setSekolah(sekolahAktif);
        setPermohonan(profil.data ?? '');
        setSedia(true);
      } catch {
        if (aktif) setRalat('Tetapan profil tidak dapat dimuatkan. Tutup dan buka semula untuk mencuba lagi.');
      } finally {
        if (aktif) setMemuat(false);
      }
    })();
    return () => { aktif = false; };
  }, [userId]);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sedia || menyimpan) return;
    const namaBersih = namaBaharu.trim();
    const kelasBersih = kelas.trim();
    const sekolahDimohon = permohonan.trim();
    setRalat('');
    setNotis('');
    if (!namaBersih) {
      setRalat('Masukkan nama anda.');
      return;
    }
    setMenyimpan(true);
    try {
      const { data, error } = await supabase.from('profiles').update({
        nama: namaBersih,
        kelas_atau_sekolah: kelasBersih,
        requested_school_name: sekolahDimohon || null,
      }).eq('id', userId).select('id').single();
      if (error || !data) throw error;
      onSimpan(namaBersih, kelasBersih);
      setPermohonan(sekolahDimohon);
      setNotis(sekolahDimohon ? 'Profil disimpan. Permohonan sekolah menunggu pengesahan pentadbir.' : 'Profil disimpan.');
    } catch {
      setRalat('Profil tidak dapat disimpan. Sila cuba lagi.');
    } finally {
      setMenyimpan(false);
    }
  }

  const gayaInput = 'mt-1 w-full rounded-xl border border-parchment-border bg-white px-3 py-2 text-sm';

  return (
    <dialog
      ref={dialog}
      aria-labelledby="tajuk-tetapan-profil"
      onCancel={(event) => { event.preventDefault(); if (!menyimpan) onTutup(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-2xl border-2 border-gold bg-parchment p-5 text-ink shadow-xl backdrop:bg-black/60"
    >
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 id="tajuk-tetapan-profil" className="flex items-center gap-2 font-display text-lg font-extrabold"><Settings size={18} /> Tetapan Profil</h2>
        <button type="button" aria-label="Tutup tetapan profil" disabled={menyimpan} onClick={onTutup} className="rounded-lg p-2 hover:bg-white"><X size={18} /></button>
      </header>
      <p className="mb-4 break-all text-xs text-ink-soft">{emel}</p>
      <form onSubmit={simpan} className="space-y-3">
        <fieldset disabled={!sedia || menyimpan} className="space-y-3">
          <label className="block text-sm font-semibold">Nama<input className={gayaInput} required maxLength={120} value={namaBaharu} onChange={(e) => setNamaBaharu(e.target.value)} /></label>
          <label className="block text-sm font-semibold">{guru ? 'Panitia' : 'Kelas'}<input className={gayaInput} maxLength={120} value={kelas} onChange={(e) => setKelas(e.target.value)} /></label>
          <p className="text-sm">Sekolah disahkan <strong>{memuat ? 'Memuatkan…' : sekolah ?? 'Belum ditetapkan'}</strong></p>
          <label className="block text-sm font-semibold">Nama sekolah dimohon<input className={gayaInput} maxLength={150} value={permohonan} onChange={(e) => setPermohonan(e.target.value)} /></label>
          <p className="text-xs text-ink-soft">Pentadbir perlu mengesahkan sekolah sebelum akses rekod berubah. Kosongkan nama sekolah dan simpan untuk menarik balik permohonan.</p>
        </fieldset>
        {ralat && <p role="alert" className="text-sm font-semibold text-red-800">{ralat}</p>}
        {notis && <p role="status" className="text-sm font-semibold text-emerald-800">{notis}</p>}
        <button type="submit" disabled={!sedia || menyimpan} className="w-full rounded-xl bg-royal px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{menyimpan ? 'Menyimpan…' : 'Simpan Profil'}</button>
      </form>
    </dialog>
  );
}
