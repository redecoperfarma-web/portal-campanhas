-- ============================================================
-- 04 — Campanhas (cards da página inicial) + imagens
-- Rode DEPOIS do 03-premios.sql. Supabase > SQL Editor > New query > cole tudo > Run
-- Pode rodar de novo sem perder campanhas. ATENÇÃO: as 6 campanhas iniciais (item 4) entram de novo
-- se a tabela estiver vazia — se você excluiu todas de propósito, não rode este arquivo outra vez.
-- ============================================================

-- 1) Tabela de campanhas
create table if not exists public.campanhas (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (length(trim(nome)) > 0),
  tipo           text not null check (tipo in ('Lojas','Equipes')),
  periodo        text not null,
  link           text not null check (link ~* '^https://'),
  imagem_url     text not null check (imagem_url ~* '^https://'),
  imagem_caminho text,                       -- caminho no Storage (vazio = imagem hospedada fora)
  ordem          int  not null default 0,    -- menor aparece primeiro
  criado_em      timestamptz not null default now()
);

-- 2) Segurança: todo mundo vê; só o administrador cria, edita e exclui.
alter table public.campanhas enable row level security;
drop policy if exists "todos veem campanhas"  on public.campanhas;
drop policy if exists "admin cria campanha"   on public.campanhas;
drop policy if exists "admin edita campanha"  on public.campanhas;
drop policy if exists "admin exclui campanha" on public.campanhas;
create policy "todos veem campanhas"  on public.campanhas for select using (true);
create policy "admin cria campanha"   on public.campanhas for insert with check (public.is_admin());
create policy "admin edita campanha"  on public.campanhas for update using (public.is_admin()) with check (public.is_admin());
create policy "admin exclui campanha" on public.campanhas for delete using (public.is_admin());
grant select on public.campanhas to anon, authenticated;
grant insert, update, delete on public.campanhas to authenticated;

-- 3) Pasta de imagens (Storage): pública para ver, só o admin envia/troca/apaga. Máx. 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campanhas', 'campanhas', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "admin ve imagem de campanha"    on storage.objects;
drop policy if exists "admin envia imagem de campanha" on storage.objects;
drop policy if exists "admin troca imagem de campanha" on storage.objects;
drop policy if exists "admin apaga imagem de campanha" on storage.objects;
-- (o Supabase exige permissão de ver para conseguir apagar/trocar o arquivo)
create policy "admin ve imagem de campanha" on storage.objects for select to authenticated
  using (bucket_id = 'campanhas' and public.is_admin());
create policy "admin envia imagem de campanha" on storage.objects for insert to authenticated
  with check (bucket_id = 'campanhas' and public.is_admin());
create policy "admin troca imagem de campanha" on storage.objects for update to authenticated
  using (bucket_id = 'campanhas' and public.is_admin());
create policy "admin apaga imagem de campanha" on storage.objects for delete to authenticated
  using (bucket_id = 'campanhas' and public.is_admin());

-- 4) As 6 campanhas que já estavam no site (só se a tabela estiver vazia)
insert into public.campanhas (nome, tipo, periodo, link, imagem_url, ordem)
select * from (values
  ('PRINCIPIA',      'Equipes', 'Nov/2026 a Jan/2027', 'https://drive.google.com/file/d/1R9II5g22-TocA-L8EGhG49gz0ZreKwM_/view?usp=sharing', 'https://static.tildacdn.ink/tila3837-3735-4166-b038-313736363631/7.png', 1),
  ('VERÃO PREMIADO', 'Equipes', 'Nov/2026 a Jan/2027', 'https://veraopremiado.febrafar.com.br/', 'https://static.tildacdn.ink/tila3138-6666-4538-b832-653738666263/2.png', 2),
  ('EUROFARMA',      'Equipes', 'Out a Dez/2026',      'https://drive.google.com/file/d/14CHfGSwBkUh9PSGNGxoM9kT1jLnRpwNQ/view?usp=sharing', 'https://static.tildacdn.ink/tild3562-6464-4536-b230-353662633037/4.png', 3),
  ('HERBAMED',       'Equipes', 'Out a Dez/2026',      'https://drive.google.com/file/d/1zhV_Mf4WsOa0_7a-_on063ECtoXONxp0/view?usp=sharing', 'https://static.tildacdn.ink/tild3735-3239-4464-a662-356237616332/campanhas_de_vendas.png', 4),
  ('PRINCIPIA',      'Lojas',   'Nov/2026 a Jan/2027', 'https://drive.google.com/file/d/1M0LYkLSspzdQkwR9lWkvKfuLCpicfO1x/view?usp=sharing', 'https://static.tildacdn.ink/tila3064-3737-4238-b664-636461646230/8.png', 5),
  ('EUROFARMA',      'Lojas',   'Out a Dez/2026',      'https://drive.google.com/file/d/1-Q5KfceGbzgwQEr5yvHv47W1s3OCe7kN/view?usp=sharing', 'https://static.tildacdn.ink/tild3336-3334-4565-a336-396362366236/5.png', 6)
) as v(nome, tipo, periodo, link, imagem_url, ordem)
where not exists (select 1 from public.campanhas);
