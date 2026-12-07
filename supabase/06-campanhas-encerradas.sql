-- ============================================================
-- 06 — Encerrar campanhas e histórico no banco
-- Rode DEPOIS do 05-campanha-pagina.sql. Supabase > SQL Editor > New query > cole tudo > Run
-- Pode rodar de novo sem problema: não apaga nada e as 7 campanhas antigas só entram uma vez.
-- ============================================================

-- 1) Colunas novas
alter table public.campanhas add column if not exists encerrada    boolean not null default false;
alter table public.campanhas add column if not exists encerrada_em timestamptz;
alter table public.campanhas add column if not exists inicio       date;           -- 1º dia do mês de início
alter table public.campanhas add column if not exists fim          date;           -- 1º dia do mês de término
alter table public.campanhas add column if not exists premio_total numeric(12,2);  -- total em prêmios (R$), para o histórico
alter table public.campanhas add column if not exists premio_texto text;           -- prêmio que não é dinheiro (ex.: TVs)
alter table public.campanhas add column if not exists logo_url     text;           -- logo da indústria (histórico)
alter table public.campanhas add column if not exists logo_caminho text;           -- caminho no Storage (vazio = hospedado fora)
alter table public.campanhas add column if not exists logo_fundo   text;           -- cor atrás do logo (ex.: #002d93)

-- 2) Campanha encerrada pode não ter tipo, imagem do card nem link (campanhas antigas).
--    Campanha ATIVA continua exigindo os três.
alter table public.campanhas alter column tipo       drop not null;
alter table public.campanhas alter column link       drop not null;
alter table public.campanhas alter column imagem_url drop not null;
alter table public.campanhas drop constraint if exists campanhas_tipo_check;
alter table public.campanhas drop constraint if exists campanhas_link_check;
alter table public.campanhas drop constraint if exists campanhas_imagem_url_check;
alter table public.campanhas drop constraint if exists campanhas_ativa_completa;
alter table public.campanhas drop constraint if exists campanhas_formatos;
alter table public.campanhas add constraint campanhas_formatos check (
  (tipo is null or tipo in ('Lojas','Equipes')) and
  (link is null or link ~* '^https://') and
  (imagem_url is null or imagem_url ~* '^https://') and
  (logo_url is null or logo_url ~* '^https://') and
  (logo_fundo is null or logo_fundo ~* '^#[0-9a-f]{3,8}$') and
  (premio_total is null or premio_total >= 0) and
  (fim is null or inicio is null or fim >= inicio)
);
alter table public.campanhas add constraint campanhas_ativa_completa check (
  encerrada or (tipo is not null and link is not null and imagem_url is not null)
);

-- 3) Meses das 6 campanhas que já estavam no site
update public.campanhas set inicio = '2026-11-01', fim = '2027-01-01' where inicio is null and periodo = 'Nov/2026 a Jan/2027';
update public.campanhas set inicio = '2026-10-01', fim = '2026-12-01' where inicio is null and periodo = 'Out a Dez/2026';

-- 4) As 7 campanhas que estavam escritas na página do histórico (só se ainda não houver encerradas)
insert into public.campanhas (nome, periodo, inicio, fim, premio_total, premio_texto, logo_url, logo_fundo, encerrada, encerrada_em, ordem)
select v.nome, v.periodo, v.inicio::date, v.fim::date, v.premio::numeric, v.texto,
       'https://redecoperfarma-web.github.io/portal-campanhas/img/industrias/' || v.logo || '.webp', v.fundo, true, now(), 0
from (values
  ('Baston',       'Jun a Ago/2025', '2025-06-01', '2025-08-01', '15000', null,          'baston',    null),
  ('ISDIN',        'Out a Dez/2025', '2025-10-01', '2025-12-01', '2400',  null,          'isdin',     null),
  ('SC Johnson',   'Out a Dez/2025', '2025-10-01', '2025-12-01', '2400',  null,          'scjohnson', null),
  ('Dahuer',       'Out a Dez/2025', '2025-10-01', '2025-12-01', '15000', null,          'dahuer',    '#002d93'),
  ('Amakha Paris', 'Out a Dez/2025', '2025-10-01', '2025-12-01', null,    'TVs Smart 43"', 'amakha',  null),
  ('Eurofarma',    'Out a Dez/2025', '2025-10-01', '2025-12-01', '2250',  null,          'eurofarma', null),
  ('Eurofarma',    'Mar a Mai/2026', '2026-03-01', '2026-05-01', '15000', null,          'eurofarma', null)
) as v(nome, periodo, inicio, fim, premio, texto, logo, fundo)
where not exists (select 1 from public.campanhas where encerrada);
