-- ============================================================
-- PEMBETULAN BICARA — "permission denied for table ..." (kod 42501)
-- ============================================================
-- Punca: jadual dicipta TANPA GRANT kepada peranan Supabase
--        (anon / authenticated). RLS polisi wujud, tetapi pengguna
--        tetap ditolak pada peringkat kebenaran jadual.
--
-- Kesan sebelum pembetulan:
--   • Ujian Bertutur & Kuiz murid TIDAK dapat dihantar (insert ditolak)
--   • Dashboard Cikgu menunjukkan "Belum ada rekod"
--   • Kemajuaan bintang/kuiz tidak tersimpan ke pelayan
--
-- CARA JALAN: Supabase Dashboard -> SQL Editor -> tampal -> Run
-- ============================================================

-- 1. Benarkan peranan mengakses skema public
grant usage on schema public to anon, authenticated;

-- 2. Profil (murid & cikgu)
grant select, insert, update on public.profiles to authenticated;

-- 3. Kemajuan murid (bintang & markah kuiz)
grant select, insert, update on public.student_progress to authenticated;

-- 4. Rekod Ujian Bertutur & maklum balas cikgu (termasuk audio suara murid)
alter table public.speaking_submissions
  add column if not exists audio_langkah jsonb not null default '{}'::jsonb;
grant select, insert, update on public.speaking_submissions to authenticated;

-- 5. Akses penuh untuk service_role (skrip admin / seed)
grant all on public.profiles to service_role;
grant all on public.student_progress to service_role;
grant all on public.speaking_submissions to service_role;

-- 6. Pastikan RLS kekal AKTIF (grant tidak menggantikan RLS)
alter table public.profiles enable row level security;
alter table public.student_progress enable row level security;
alter table public.speaking_submissions enable row level security;

-- 7. Segerakkan semua akaun sedia ada dalam auth.users ke public.profiles
--    (jika ada murid/cikgu mendaftar sebelum kebenaran jadual dibetulkan)
insert into public.profiles (id, peranan, nama, kelas_atau_sekolah, emel)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'peranan', 'murid'),
  coalesce(u.raw_user_meta_data->>'nama', split_part(u.email, '@', 1), 'Pengguna'),
  coalesce(u.raw_user_meta_data->>'kelas_atau_sekolah', '4 Bestari'),
  coalesce(u.email, '')
from auth.users u
on conflict (id) do nothing;

-- ============================================================
-- PENGESAHAN — jalankan selepas skrip di atas.
-- Setiap baris sepatutnya menunjukkan can_select / can_insert = true
-- ============================================================
select
  table_name,
  privilege_type
from information_schema.role_table_grants
where grantee = 'authenticated'
  and table_schema = 'public'
  and table_name in ('profiles', 'student_progress', 'speaking_submissions')
order by table_name, privilege_type;
