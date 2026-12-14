-- ============================================================
-- 08 — Sorteio no painel: rodadas, números da sorte e encerramento
-- Rode DEPOIS do 07. Supabase > SQL Editor > New query > cole tudo > Run
-- Pode rodar de novo sem perder dados.
-- ============================================================

-- 1) Rodada = uma planilha de cupons enviada pelo painel (uma letra por rodada aberta)
--    'gravando' = números ainda sendo gravados (ninguém vê, não dá para sortear); 'aberta' = pronta
create table if not exists public.rodadas (
  id           uuid primary key default gen_random_uuid(),
  campanha     text not null check (length(trim(campanha)) > 0),
  letra        text not null check (letra ~ '^[A-Z]{1,2}$'),
  arquivo_nome text,
  situacao     text not null default 'gravando',
  criado_por   uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em    timestamptz not null default now()
);
alter table public.rodadas drop constraint if exists rodadas_situacao_check;
alter table public.rodadas add constraint rodadas_situacao_check check (situacao in ('gravando','aberta','encerrada'));
drop index if exists public.rodadas_letra_aberta;
create unique index rodadas_letra_aberta on public.rodadas (letra) where situacao in ('gravando','aberta');

-- 2) Números da sorte: um por cupom, ligados ao CPF (Equipes) ou ao CNPJ (Lojas), com ou sem cadastro
create table if not exists public.numeros_sorte (
  id           uuid primary key default gen_random_uuid(),
  rodada_id    uuid not null references public.rodadas(id) on delete cascade,
  tipo         text not null check (tipo in ('Equipes','Lojas')),
  codigo       text not null unique check (codigo ~ '^[A-Z]{1,2}-[1-9][0-9]{5}$'),
  cpf          text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  cnpj         text not null check (cnpj ~ '^[0-9]{14}$'),
  nome         text,
  razao_social text,
  categoria    text not null,
  cupons       int
);
create index if not exists numeros_sorte_cpf_idx    on public.numeros_sorte (cpf);
create index if not exists numeros_sorte_cnpj_idx   on public.numeros_sorte (cnpj);
create index if not exists numeros_sorte_rodada_idx on public.numeros_sorte (rodada_id, tipo, categoria);

-- 3) Ganhadores confirmados de uma rodada (ainda não publicados)
create table if not exists public.resultados_sorteio (
  id           uuid primary key default gen_random_uuid(),
  rodada_id    uuid not null references public.rodadas(id) on delete cascade,
  tipo         text not null check (tipo in ('Equipes','Lojas')),
  categoria    text not null,
  posicao      int  not null,
  codigo       text not null unique,
  cpf          text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  cnpj         text not null check (cnpj ~ '^[0-9]{14}$'),
  nome         text,
  razao_social text,
  cupons       int,
  premio       text not null check (length(trim(premio)) > 0),
  valor        numeric(12,2),
  criado_em    timestamptz not null default now()
);
create unique index if not exists resultados_posicao_unica on public.resultados_sorteio (rodada_id, tipo, categoria, posicao);

-- 3b) Registro de TODOS os sorteios feitos (inclusive os refeitos com "Sortear de novo"), para provar a lisura.
--     Fica guardado mesmo depois de encerrar a rodada (não apaga junto).
create table if not exists public.sorteios_log (
  id         uuid primary key default gen_random_uuid(),
  rodada_id  uuid,
  campanha   text not null,
  tipo       text not null,
  categoria  text not null,
  concorrendo int not null,
  codigos    text[] not null,
  feito_por  uuid default auth.uid() references auth.users(id) on delete set null,
  feito_em   timestamptz not null default now()
);

-- 4) Segurança: só o administrador lê e escreve direto nestas tabelas.
alter table public.rodadas            enable row level security;
alter table public.numeros_sorte      enable row level security;
alter table public.resultados_sorteio enable row level security;
alter table public.sorteios_log       enable row level security;
drop policy if exists "admin rodadas"    on public.rodadas;
drop policy if exists "admin numeros"    on public.numeros_sorte;
drop policy if exists "admin resultados" on public.resultados_sorteio;
drop policy if exists "admin ve log"     on public.sorteios_log;
drop policy if exists "admin grava log"  on public.sorteios_log;
create policy "admin rodadas"    on public.rodadas            for all using (public.is_admin()) with check (public.is_admin());
create policy "admin numeros"    on public.numeros_sorte      for all using (public.is_admin()) with check (public.is_admin());
create policy "admin resultados" on public.resultados_sorteio for all using (public.is_admin()) with check (public.is_admin());
-- o registro só recebe linhas novas: ninguém edita nem apaga
create policy "admin ve log"     on public.sorteios_log for select using (public.is_admin());
create policy "admin grava log"  on public.sorteios_log for insert with check (public.is_admin());
revoke all on public.rodadas, public.numeros_sorte, public.resultados_sorteio, public.sorteios_log from anon;
grant select, insert, update, delete on public.rodadas, public.numeros_sorte, public.resultados_sorteio to authenticated;
revoke update, delete on public.sorteios_log from authenticated;
grant select, insert on public.sorteios_log to authenticated;

-- 5) Meus números: só os de quem está logado e APROVADO (mesma regra de meus_premios).
--    Uma linha por rodada, com a lista de códigos.
create or replace function public.meus_numeros()
returns table (campanha text, tipo text, codigos text[])
language sql stable security definer set search_path = public as $$
  select r.campanha, n.tipo, array_agg(n.codigo order by n.codigo)
  from public.numeros_sorte n
  join public.rodadas r on r.id = n.rodada_id
  where r.situacao = 'aberta'
    and ((n.tipo = 'Equipes' and n.cpf = (
            select b.cpf from public.balconistas b where b.id = auth.uid() and b.status = 'aprovado'))
      or (n.tipo = 'Lojas' and n.cnpj = (
            select l.cnpj from public.lojas l where l.id = auth.uid() and l.status = 'aprovado')))
  group by r.id, r.campanha, r.criado_em, n.tipo
  order by r.criado_em desc, n.tipo;
$$;
revoke execute on function public.meus_numeros() from public, anon;
grant  execute on function public.meus_numeros() to authenticated;

-- 6) Encerrar rodada: publica os ganhadores confirmados (um envio por tipo) e apaga os números.
--    Tudo ou nada: se der erro no meio, nada muda.
create or replace function public.admin_encerrar_rodada(alvo uuid, data date)
returns int
language plpgsql security definer set search_path = public as $$
declare
  r public.rodadas;
  t text;
  novo uuid;
  total int := 0;
  n int;
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  select * into r from public.rodadas where id = alvo for update;
  if not found then raise exception 'rodada não encontrada'; end if;
  if r.situacao <> 'aberta' then raise exception 'rodada já encerrada'; end if;

  for t in select distinct rs.tipo from public.resultados_sorteio rs where rs.rodada_id = alvo loop
    insert into public.envios (campanha, tipo, data_sorteio, arquivo_nome)
    values (r.campanha, t, data, r.arquivo_nome) returning id into novo;
    insert into public.premios (envio_id, cpf, nome, razao_social, cnpj, cupons, posicao, numero_sorte, premio, valor)
    select novo, rs.cpf, rs.nome, rs.razao_social, rs.cnpj, rs.cupons, rs.posicao, rs.codigo, rs.premio, rs.valor
    from public.resultados_sorteio rs where rs.rodada_id = alvo and rs.tipo = t
    order by rs.categoria, rs.posicao;
    get diagnostics n = row_count;
    total := total + n;
  end loop;

  delete from public.numeros_sorte      where rodada_id = alvo;
  delete from public.resultados_sorteio where rodada_id = alvo;
  update public.rodadas set situacao = 'encerrada' where id = alvo;
  return total;
end $$;
revoke execute on function public.admin_encerrar_rodada(uuid, date) from public, anon;
grant  execute on function public.admin_encerrar_rodada(uuid, date) to authenticated;
