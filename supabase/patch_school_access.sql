-- Selepas migrasi, tetapkan sekolah guru DAN murid melalui SQL Editor menggunakan UUID
-- sebenar daripada Authentication > Users. Jangan tentukan sekolah daripada nama atau kelas.
-- Contoh (gantikan nilai UUID dengan ID akaun yang sudah disahkan):
-- update public.profiles set school_id = 'muallim' where id = '<uuid-akaun-muallim>';
-- update public.profiles set school_id = 'sebuyau' where id = '<uuid-akaun-sebuyau>';
-- Rekod lama kekal milik user_id asal. Rekod tanpa user_id tidak dipaparkan kepada guru.


-- Jalankan selepas schema.sql. Gunakan SQL Editor sebagai pentadbir.
begin;

create table if not exists public.schools (
  id text primary key,
  nama text not null
);
alter table public.schools enable row level security;
revoke all on public.schools from public, anon, authenticated;
grant select on public.schools to authenticated;
grant all on public.schools to service_role;

insert into public.schools (id, nama) values ('muallim', 'Muallim'), ('sebuyau', 'Sebuyau')
on conflict (id) do nothing;

alter table public.profiles add column if not exists school_id text references public.schools (id);
create index if not exists profiles_school_id_idx on public.profiles (school_id);
create index if not exists speaking_submissions_user_id_idx on public.speaking_submissions (user_id);

-- Profil lama dan akaun baharu bermula tanpa sekolah. Hanya pentadbir boleh menetapkan
-- sekolah atau menukar peranan selepas profil dicipta, termasuk melalui REST upsert.
create or replace function public.bicara_lindungi_sekolah()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.school_id is not null then
        raise exception 'Sekolah hanya boleh ditetapkan oleh pentadbir' using errcode = '42501';
      end if;
    elsif new.school_id is distinct from old.school_id or new.peranan is distinct from old.peranan then
      raise exception 'Sekolah dan peranan hanya boleh ditukar oleh pentadbir' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.bicara_lindungi_sekolah() from public, anon, authenticated;
drop trigger if exists bicara_lindungi_sekolah on public.profiles;
create trigger bicara_lindungi_sekolah before insert or update on public.profiles
for each row execute function public.bicara_lindungi_sekolah();

-- SECURITY DEFINER avoids recursive RLS on profiles. The caller always comes from auth.uid().
create or replace function public.bicara_guru_sekolah_sama(murid_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles as guru
    join public.profiles as murid on guru.school_id = murid.school_id
    where guru.id = auth.uid() and guru.peranan = 'cikgu'
      and murid.id = murid_id and murid.peranan = 'murid'
  );
$$;
revoke all on function public.bicara_guru_sekolah_sama(uuid) from public, anon, authenticated;
grant execute on function public.bicara_guru_sekolah_sama(uuid) to authenticated;

-- Restrictive policies intersect with the legacy policies and any other permissive policies.
-- The base schema provides the permissive policies required by PostgreSQL RLS.
drop policy if exists bicara_sekolah_profil on public.profiles;
create policy bicara_sekolah_profil on public.profiles as restrictive for select to authenticated
using (id = (select auth.uid()) or public.bicara_guru_sekolah_sama(id));

drop policy if exists bicara_sekolah_kemajuan on public.student_progress;
create policy bicara_sekolah_kemajuan on public.student_progress as restrictive for select to authenticated
using (user_id = (select auth.uid()) or public.bicara_guru_sekolah_sama(user_id));

drop policy if exists bicara_sekolah_ujian on public.speaking_submissions;
create policy bicara_sekolah_ujian on public.speaking_submissions as restrictive for select to authenticated
using (user_id = (select auth.uid()) or public.bicara_guru_sekolah_sama(user_id));

drop policy if exists bicara_sekolah_kemas_kini_ujian on public.speaking_submissions;
create policy bicara_sekolah_kemas_kini_ujian on public.speaking_submissions as restrictive for update to authenticated
using (user_id = (select auth.uid()) or public.bicara_guru_sekolah_sama(user_id))
with check (user_id = (select auth.uid()) or public.bicara_guru_sekolah_sama(user_id));

revoke all on public.profiles, public.student_progress, public.speaking_submissions from public, anon;
revoke delete on public.profiles, public.student_progress, public.speaking_submissions from authenticated;

-- Read a school label only when it belongs to the signed-in account.
drop policy if exists bicara_sekolah_sendiri on public.schools;
create policy bicara_sekolah_sendiri on public.schools for select to authenticated
using (id = (select school_id from public.profiles where profiles.id = (select auth.uid())));

-- Keep submission ownership immutable for the application. Teachers can change feedback
-- only, while record owners can save their work and mark feedback as read.
create or replace function public.bicara_lindungi_rekod()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id then
      raise exception 'Pemilik rekod tidak boleh ditukar' using errcode = '42501';
    end if;
    if old.user_id = auth.uid() then
      if row(new.ulasan_cikgu, new.nama_cikgu, new.tarikh_ulasan)
        is distinct from row(old.ulasan_cikgu, old.nama_cikgu, old.tarikh_ulasan) then
        raise exception 'Murid tidak boleh mengubah maklum balas guru' using errcode = '42501';
      end if;
    elsif (to_jsonb(new) - array['ulasan_cikgu', 'nama_cikgu', 'tarikh_ulasan', 'dibaca_murid'])
      is distinct from (to_jsonb(old) - array['ulasan_cikgu', 'nama_cikgu', 'tarikh_ulasan', 'dibaca_murid']) then
      raise exception 'Guru hanya boleh mengubah maklum balas' using errcode = '42501';
    end if;
  elsif new.ulasan_cikgu is not null or new.nama_cikgu is not null or new.tarikh_ulasan is not null then
    raise exception 'Penghantaran baharu tidak boleh mengandungi maklum balas guru' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.bicara_lindungi_rekod() from public, anon, authenticated;
drop trigger if exists bicara_lindungi_rekod on public.speaking_submissions;
create trigger bicara_lindungi_rekod before insert or update on public.speaking_submissions
for each row execute function public.bicara_lindungi_rekod();

commit;
