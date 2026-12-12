-- Jalankan selepas patch_school_access.sql dalam Supabase SQL Editor.
begin;

alter table public.profiles add column if not exists requested_school_name text;
alter table public.profiles drop constraint if exists profiles_requested_school_name_length;
alter table public.profiles add constraint profiles_requested_school_name_length
  check (requested_school_name is null or char_length(btrim(requested_school_name)) between 1 and 150);

-- Kekalkan permohonan sebagai teks. Polisi akses hanya menggunakan school_id.
-- Hadkan bacaan medan permohonan kepada pemilik akaun dan pentadbir.
revoke select on public.profiles from authenticated;
grant select (id, peranan, nama, kelas_atau_sekolah, emel, created_at, school_id) on public.profiles to authenticated;

create or replace function public.bicara_permohonan_sekolah_sendiri()
returns text language sql stable security definer set search_path = '' as $$
  select requested_school_name from public.profiles where id = (select auth.uid());
$$;
revoke all on function public.bicara_permohonan_sekolah_sendiri() from public, anon, authenticated;
grant execute on function public.bicara_permohonan_sekolah_sendiri() to authenticated;

commit;

-- Pentadbir menyemak permohonan melalui Table Editor (profiles.requested_school_name).
-- Selepas mengesahkan akaun dan sekolah, kemas kini school_id dan kosongkan
-- requested_school_name dalam baris yang sama. Kosongkan permohonan sahaja jika ditolak.
