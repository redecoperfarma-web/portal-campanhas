-- ============================================================
-- 03 — Prêmios (listas de ganhadores) + funções do administrador
-- Rode DEPOIS do 02-lojas.sql. Supabase > SQL Editor > New query > cole tudo > Run
-- ============================================================

-- 1) Um "envio" = uma lista de ganhadores enviada pelo painel
create table if not exists public.envios (
  id           uuid primary key default gen_random_uuid(),
  campanha     text not null,
  tipo         text not null check (tipo in ('Equipes','Lojas')),
  data_sorteio date not null,
  arquivo_nome text,
  criado_por   uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em    timestamptz not null default now()
);

-- 2) Um prêmio = uma linha da lista (um ganhador)
create table if not exists public.premios (
  id           uuid primary key default gen_random_uuid(),
  envio_id     uuid not null references public.envios(id) on delete cascade,
  cpf          text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  nome         text,
  razao_social text,
  cnpj         text not null check (cnpj ~ '^[0-9]{14}$'),
  cupons       int,
  posicao      int not null,
  numero_sorte text not null,
  premio       text not null,
  valor        numeric(12,2),
  criado_em    timestamptz not null default now(),
  unique (envio_id, numero_sorte)
);
create index if not exists premios_cpf_idx  on public.premios (cpf);
create index if not exists premios_cnpj_idx on public.premios (cnpj);

-- 3) Segurança: só o administrador lê e escreve direto nestas tabelas.
--    Balconistas e lojas veem os próprios prêmios pela função meus_premios() abaixo.
alter table public.envios  enable row level security;
alter table public.premios enable row level security;

drop policy if exists "admin envios"  on public.envios;
drop policy if exists "admin premios" on public.premios;
create policy "admin envios"  on public.envios  for all using (public.is_admin()) with check (public.is_admin());
create policy "admin premios" on public.premios for all using (public.is_admin()) with check (public.is_admin());

-- 4) Meus prêmios: devolve só os prêmios de quem está logado, e só se o cadastro estiver APROVADO.
--    Balconista -> campanhas de Equipes pelo CPF.  Loja -> campanhas de Lojas pelo CNPJ.
create or replace function public.meus_premios()
returns table (data_sorteio date, campanha text, tipo text, posicao int, numero_sorte text, premio text, valor numeric)
language sql stable security definer set search_path = public as $$
  select e.data_sorteio, e.campanha, e.tipo, p.posicao, p.numero_sorte, p.premio, p.valor
  from public.premios p
  join public.envios e on e.id = p.envio_id
  where (e.tipo = 'Equipes' and p.cpf = (
           select b.cpf from public.balconistas b where b.id = auth.uid() and b.status = 'aprovado'))
     or (e.tipo = 'Lojas' and p.cnpj = (
           select l.cnpj from public.lojas l where l.id = auth.uid() and l.status = 'aprovado'))
  order by e.data_sorteio desc, p.posicao;
$$;
revoke execute on function public.meus_premios() from public, anon;
grant  execute on function public.meus_premios() to authenticated;

-- 5) Excluir um cadastro (libera o CPF/CNPJ para o dono verdadeiro se cadastrar). Nunca exclui administradores.
create or replace function public.admin_excluir_conta(alvo uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  if exists (select 1 from public.admins where user_id = alvo) then raise exception 'não é possível excluir um administrador'; end if;
  delete from auth.users where id = alvo;
end $$;
revoke execute on function public.admin_excluir_conta(uuid) from public, anon;
grant  execute on function public.admin_excluir_conta(uuid) to authenticated;
