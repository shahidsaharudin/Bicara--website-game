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

-- 4. Rekod Ujian Bertutur & maklum balas cikgu (termasuk audio suara murid & calon pilihan)
alter table public.speaking_submissions
  add column if not exists audio_langkah jsonb not null default '{}'::jsonb;
alter table public.speaking_submissions
  add column if not exists calon_dipilih text;
grant select, insert, update on public.speaking_submissions to authenticated;

-- 4b. Jadual Soalan Tersuai / Diubah Suai oleh Guru
create table if not exists public.custom_questions (
  soalan_id text primary key,
  tema_id text not null,
  data jsonb not null,
  dipadam boolean not null default false,
  dikemas_kini_oleh text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.custom_questions enable row level security;

drop policy if exists "Semua pengguna boleh baca soalan tersuai" on public.custom_questions;
create policy "Semua pengguna boleh baca soalan tersuai"
  on public.custom_questions for select
  to anon, authenticated
  using (true);

drop policy if exists "Guru sah boleh tambah soalan" on public.custom_questions;
create policy "Guru sah boleh tambah soalan"
  on public.custom_questions for insert
  to authenticated
  with check (true);

drop policy if exists "Guru sah boleh edit soalan" on public.custom_questions;
create policy "Guru sah boleh edit soalan"
  on public.custom_questions for update
  to authenticated
  using (true);

drop policy if exists "Guru sah boleh padam soalan" on public.custom_questions;
create policy "Guru sah boleh padam soalan"
  on public.custom_questions for delete
  to authenticated
  using (true);

grant select on public.custom_questions to anon, authenticated;
grant insert, update, delete on public.custom_questions to authenticated;
grant all on public.custom_questions to service_role;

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
