-- ============================================================
-- Skema Pangkalan Data Supabase — Permainan Interaktif BICARA
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

-- 1. Jadual Profil Pengguna (Murid & Cikgu)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  peranan text not null check (peranan in ('murid', 'cikgu')),
  nama text not null,
  kelas_atau_sekolah text not null default '',
  emel text not null,
  created_at timestamptz not null default now()
);

-- 2. Jadual Kemajuan Murid (Bintang & Markah Kuiz setiap soalan)
create table if not exists public.student_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  soalan_id text not null,
  bintang smallint not null default 0 check (bintang between 0 and 3),
  markah_kuiz smallint not null default 0 check (markah_kuiz between 0 and 100),
  updated_at timestamptz not null default now(),
  unique (user_id, soalan_id)
);

-- 3. Jadual Penghantaran Ujian Bertutur & Maklum Balas Cikgu
create table if not exists public.speaking_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  nama_murid text not null,
  kelas text not null default '',
  emel_murid text not null default '',
  tema_kod text not null,
  tajuk_soalan text not null,
  soalan_id text not null,
  markah_akhir smallint not null default 0,
  bintang smallint not null default 0 check (bintang between 0 and 3),
  gelaran text not null default '',
  calon_dipilih text,
  pecahan jsonb not null default '{}'::jsonb,
  markah_kuiz smallint,
  transkrip_langkah jsonb not null default '{}'::jsonb,
  audio_langkah jsonb not null default '{}'::jsonb,
  ulasan_cikgu text,
  nama_cikgu text,
  tarikh_ulasan timestamptz,
  dibaca_murid boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Jadual Bank Soalan Tersuai / Diubah Suai oleh Guru
create table if not exists public.custom_questions (
  soalan_id text primary key,
  tema_id text not null,
  data jsonb not null,
  dipadam boolean not null default false,
  dikemas_kini_oleh text not null default '',
  updated_at timestamptz not null default now()
);

-- Aktifkan Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.student_progress enable row level security;
alter table public.speaking_submissions enable row level security;
alter table public.custom_questions enable row level security;

-- Polisi RLS: profiles
drop policy if exists "Pengguna boleh lihat profil sendiri atau cikgu lihat semua" on public.profiles;
create policy "Pengguna boleh lihat profil sendiri atau cikgu lihat semua"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Pengguna boleh cipta profil sendiri" on public.profiles;
create policy "Pengguna boleh cipta profil sendiri"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Pengguna boleh kemas kini profil sendiri" on public.profiles;
create policy "Pengguna boleh kemas kini profil sendiri"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id);

-- Polisi RLS: student_progress
drop policy if exists "Pengguna sah boleh lihat kemajuan" on public.student_progress;
create policy "Pengguna sah boleh lihat kemajuan"
  on public.student_progress for select
  to authenticated
  using (true);

drop policy if exists "Murid boleh simpan kemajuan sendiri" on public.student_progress;
create policy "Murid boleh simpan kemajuan sendiri"
  on public.student_progress for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Murid boleh kemas kini kemajuan sendiri" on public.student_progress;
create policy "Murid boleh kemas kini kemajuan sendiri"
  on public.student_progress for update
  to authenticated
  using (auth.uid() = user_id);

-- Polisi RLS: speaking_submissions
drop policy if exists "Pengguna sah boleh lihat rekod ujian bertutur" on public.speaking_submissions;
create policy "Pengguna sah boleh lihat rekod ujian bertutur"
  on public.speaking_submissions for select
  to authenticated
  using (true);

drop policy if exists "Murid boleh hantar ujian bertutur" on public.speaking_submissions;
create policy "Murid boleh hantar ujian bertutur"
  on public.speaking_submissions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Cikgu & murid boleh kemas kini ulasan atau status dibaca" on public.speaking_submissions;
create policy "Cikgu & murid boleh kemas kini ulasan atau status dibaca"
  on public.speaking_submissions for update
  to authenticated
  using (true);

-- Polisi RLS: custom_questions (Guru tambah/edit soalan; semua pengguna baca)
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

-- ============================================================
-- KEBENARAN JADUAL (GRANT) — WAJIB!
-- Tanpa bahagian ini, semua operasi akan gagal dengan
-- "permission denied for table ..." (kod 42501) walaupun RLS
-- polisi sudah betul. Ini menyebabkan Ujian Bertutur/Kuiz murid
-- tidak sampai ke Dashboard Cikgu.
-- ============================================================
grant usage on schema public to anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.student_progress to authenticated;
grant select, insert, update on public.speaking_submissions to authenticated;
grant select on public.custom_questions to anon, authenticated;
grant insert, update, delete on public.custom_questions to authenticated;
grant all on public.custom_questions to service_role;

grant all on public.profiles to service_role;
grant all on public.student_progress to service_role;
grant all on public.speaking_submissions to service_role;

