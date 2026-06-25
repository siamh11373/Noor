-- Keep profile avatars limited to local assets or Supabase public avatars storage.

alter table public.profiles
  drop constraint if exists profiles_avatar_url_safe_check;

alter table public.profiles
  add constraint profiles_avatar_url_safe_check
  check (
    avatar_url is null
    or (
      avatar_url like '/%'
      and avatar_url not like '//%'
      and substring(avatar_url from 2 for 1) <> chr(92)
    )
    or (
      avatar_url ~ '^https://[a-zA-Z0-9.-]+\.supabase\.co/storage/v1/object/public/avatars/.+'
      and avatar_url !~ '[[:space:]]'
    )
  );
