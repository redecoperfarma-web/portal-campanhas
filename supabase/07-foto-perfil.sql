-- ============================================================
-- 07 — Foto de perfil (balconistas e lojas)
-- Rode DEPOIS do 06. Supabase > SQL Editor > New query > cole tudo > Run
-- Pode rodar de novo sem problema.
-- ============================================================

-- 1) Coluna com o endereço da foto
alter table public.balconistas add column if not exists foto_url text check (foto_url is null or foto_url ~* '^https://');
alter table public.lojas       add column if not exists foto_url text check (foto_url is null or foto_url ~* '^https://');

-- 2) Cada pessoa só pode trocar a PRÓPRIA foto (nada além da foto)
grant update (foto_url) on public.balconistas to authenticated;
grant update (foto_url) on public.lojas to authenticated;
drop policy if exists "loja edita propria foto" on public.lojas;
create policy "loja edita propria foto" on public.lojas for update using (auth.uid() = id) with check (auth.uid() = id);

-- 3) Pasta de fotos (Storage): pública para ver; cada pessoa envia só na sua pasta. Máx. 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "foto: ver propria"    on storage.objects;
drop policy if exists "foto: enviar propria" on storage.objects;
drop policy if exists "foto: trocar propria" on storage.objects;
drop policy if exists "foto: apagar propria" on storage.objects;
create policy "foto: ver propria"    on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "foto: enviar propria" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "foto: trocar propria" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "foto: apagar propria" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
