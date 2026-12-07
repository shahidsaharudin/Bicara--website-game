-- ============================================================
-- Skrip SQL Akaun Khas Murid & Guru — Permainan Interaktif BICARA
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> Run
--
-- Akaun yang dicipta:
-- 1. MURID : ID/Emel = murid.demo@bicara.app (atau taip: murid.demo)
--            Kata Laluan = bicara123
-- 2. GURU  : ID/Emel = cikgu.demo@bicara.app (atau taip: cikgu.demo)
--            Kata Laluan = bicara123
--
-- Nota: Akaun ini juga serasi terus dengan butang "Masuk Pantas (1-Klik)".
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_murid_id uuid;
  v_cikgu_id uuid;
  v_pwd_hash text;
begin
  v_pwd_hash := extensions.crypt('bicara123', extensions.gen_salt('bf'));

  -- ==========================================================
  -- 1. AKAUN KHAS MURID (murid.demo@bicara.app)
  -- ==========================================================
  select id into v_murid_id from auth.users where email = 'murid.demo@bicara.app' limit 1;

  if v_murid_id is null then
    v_murid_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_murid_id,
      'authenticated',
      'authenticated',
      'murid.demo@bicara.app',
      v_pwd_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"peranan":"murid","nama":"Pelajar Demo BICARA","kelas_atau_sekolah":"5 Bestari"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_murid_id,
      jsonb_build_object('sub', v_murid_id::text, 'email', 'murid.demo@bicara.app'),
      'email',
      v_murid_id::text,
      now(),
      now(),
      now()
    );
  end if;

  insert into public.profiles (id, peranan, nama, kelas_atau_sekolah, emel)
  values (
    v_murid_id,
    'murid',
    'Pelajar Demo BICARA',
    '5 Bestari',
    'murid.demo@bicara.app'
  )
  on conflict (id) do update
    set peranan = excluded.peranan,
        nama = excluded.nama,
        kelas_atau_sekolah = excluded.kelas_atau_sekolah,
        emel = excluded.emel;

  -- ==========================================================
  -- 2. AKAUN KHAS GURU (cikgu.demo@bicara.app)
  -- ==========================================================
  select id into v_cikgu_id from auth.users where email = 'cikgu.demo@bicara.app' limit 1;

  if v_cikgu_id is null then
    v_cikgu_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_cikgu_id,
      'authenticated',
      'authenticated',
      'cikgu.demo@bicara.app',
      v_pwd_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"peranan":"cikgu","nama":"Guru Demo BICARA","kelas_atau_sekolah":"Panitia Bahasa Melayu"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_cikgu_id,
      jsonb_build_object('sub', v_cikgu_id::text, 'email', 'cikgu.demo@bicara.app'),
      'email',
      v_cikgu_id::text,
      now(),
      now(),
      now()
    );
  end if;

  insert into public.profiles (id, peranan, nama, kelas_atau_sekolah, emel)
  values (
    v_cikgu_id,
    'cikgu',
    'Guru Demo BICARA',
    'Panitia Bahasa Melayu',
    'cikgu.demo@bicara.app'
  )
  on conflict (id) do update
    set peranan = excluded.peranan,
        nama = excluded.nama,
        kelas_atau_sekolah = excluded.kelas_atau_sekolah,
        emel = excluded.emel;
end $$;
