-- MOSTECHNO software library. Run this whole script in Supabase SQL Editor.
-- Admin identity is restricted to the exact owner email configured below.
create extension if not exists pgcrypto;

create or replace function public.is_mostechno_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid())
      and lower(email) = 'mos3bko.technology@gmail.com'
  );
$$;

revoke all on function public.is_mostechno_admin() from public;
grant execute on function public.is_mostechno_admin() to anon, authenticated;

create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('windows','android','playstation','tools')),
  version text,
  platform text,
  file_size text,
  description text not null,
  file_path text not null,
  download_url text not null,
  image_url text,
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now()
);

alter table public.programs enable row level security;
grant select on public.programs to anon, authenticated;
grant insert, update, delete on public.programs to authenticated;

drop policy if exists "Public can read published programs" on public.programs;
create policy "Public can read published programs" on public.programs
for select to anon, authenticated using (status = 'published' or public.is_mostechno_admin());

drop policy if exists "Admin can insert programs" on public.programs;
create policy "Admin can insert programs" on public.programs
for insert to authenticated with check (public.is_mostechno_admin());

drop policy if exists "Admin can update programs" on public.programs;
create policy "Admin can update programs" on public.programs
for update to authenticated using (public.is_mostechno_admin()) with check (public.is_mostechno_admin());

drop policy if exists "Admin can delete programs" on public.programs;
create policy "Admin can delete programs" on public.programs
for delete to authenticated using (public.is_mostechno_admin());

-- Public downloads, but only the admin can upload, replace, or delete objects.
insert into storage.buckets (id, name, public, file_size_limit)
values ('software-files', 'software-files', true, 524288000)
on conflict (id) do update set public = true, file_size_limit = 524288000;

drop policy if exists "Public can download software files" on storage.objects;
create policy "Public can download software files" on storage.objects
for select to anon, authenticated using (bucket_id = 'software-files');

drop policy if exists "Admin can upload software files" on storage.objects;
create policy "Admin can upload software files" on storage.objects
for insert to authenticated with check (bucket_id = 'software-files' and public.is_mostechno_admin());

drop policy if exists "Admin can update software files" on storage.objects;
create policy "Admin can update software files" on storage.objects
for update to authenticated using (bucket_id = 'software-files' and public.is_mostechno_admin())
with check (bucket_id = 'software-files' and public.is_mostechno_admin());

drop policy if exists "Admin can delete software files" on storage.objects;
create policy "Admin can delete software files" on storage.objects
for delete to authenticated using (bucket_id = 'software-files' and public.is_mostechno_admin());
