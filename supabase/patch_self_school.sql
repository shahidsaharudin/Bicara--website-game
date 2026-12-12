-- Jalankan selepas patch_school_access.sql dan patch_profile_settings.sql dalam Supabase SQL Editor.
-- Membuang pengesahan pentadbir: pengguna memilih sekolah sendiri dalam Tetapan Profil
-- dan akses rekod berubah serta-merta. Peranan (cikgu/murid) masih dilindungi.
begin;

create or replace function public.bicara_lindungi_sekolah()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and tg_op = 'UPDATE'
     and new.peranan is distinct from old.peranan then
    raise exception 'Peranan hanya boleh ditukar oleh pentadbir' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.bicara_lindungi_sekolah() from public, anon, authenticated;

-- Semua pengguna log masuk boleh melihat senarai sekolah untuk dipilih.
drop policy if exists bicara_sekolah_sendiri on public.schools;
drop policy if exists bicara_senarai_sekolah on public.schools;
create policy bicara_senarai_sekolah on public.schools for select to authenticated using (true);

-- Permohonan teks tidak lagi digunakan.
update public.profiles set requested_school_name = null where requested_school_name is not null;

commit;
