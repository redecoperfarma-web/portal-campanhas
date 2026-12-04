-- ============================================================
-- 05 — Página da campanha: sobre, premiação e como participar
-- Rode DEPOIS do 04-campanhas.sql. Supabase > SQL Editor > New query > cole tudo > Run
-- Pode rodar de novo sem problema (não apaga nada).
-- ============================================================

alter table public.campanhas add column if not exists descricao       text;
alter table public.campanhas add column if not exists premiacao       text;  -- um prêmio por linha
alter table public.campanhas add column if not exists como_participar text;  -- um item por linha

-- Limites de tamanho (evita textos gigantes colados por engano)
alter table public.campanhas drop constraint if exists campanhas_textos_tamanho;
alter table public.campanhas add constraint campanhas_textos_tamanho check (
  coalesce(length(descricao), 0) <= 1000 and
  coalesce(length(premiacao), 0) <= 2000 and
  coalesce(length(como_participar), 0) <= 2000
);
