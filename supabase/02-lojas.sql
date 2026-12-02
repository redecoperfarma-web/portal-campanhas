-- ============================================================
-- 02 — Contas de LOJA (login com CNPJ + senha)
-- Rode DEPOIS do 01-base.sql. Supabase > SQL Editor > New query > cole tudo > Run
-- ============================================================

-- 1) Tabela de lojas (1 linha por conta de loja)
create table if not exists public.lojas (
  id           uuid primary key references auth.users(id) on delete cascade,
  cnpj         text not null unique check (cnpj ~ '^[0-9]{14}$'),
  razao_social text not null,
  responsavel  text not null,
  whatsapp     text not null,
  email        text not null,               -- e-mail real de contato (o login usa um e-mail interno)
  status       text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
  aceitou_termos_em timestamptz not null default now(),
  criado_em    timestamptz not null default now()
);

-- 2) Ao criar um usuário, decide se é balconista ou loja pelo campo "tipo" do cadastro
create or replace function public.criar_conta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data->>'tipo' = 'loja' then
    insert into public.lojas (id, cnpj, razao_social, responsavel, whatsapp, email)
    values (
      new.id,
      regexp_replace(coalesce(new.raw_user_meta_data->>'cnpj',''), '\D', '', 'g'),
      new.raw_user_meta_data->>'razao_social',
      new.raw_user_meta_data->>'responsavel',
      regexp_replace(coalesce(new.raw_user_meta_data->>'whatsapp',''), '\D', '', 'g'),
      new.raw_user_meta_data->>'email_contato'
    );
  else
    insert into public.balconistas (id, nome, cpf, cnpj_loja, whatsapp, email)
    values (
      new.id,
      new.raw_user_meta_data->>'nome',
      regexp_replace(coalesce(new.raw_user_meta_data->>'cpf',''), '\D', '', 'g'),
      regexp_replace(coalesce(new.raw_user_meta_data->>'cnpj_loja',''), '\D', '', 'g'),
      regexp_replace(coalesce(new.raw_user_meta_data->>'whatsapp',''), '\D', '', 'g'),
      new.email
    );
  end if;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_conta();

-- 3) Segurança: a loja só vê a própria linha; admin vê todas. Ninguém edita pelo site.
alter table public.lojas enable row level security;
drop policy if exists "loja ve propria"   on public.lojas;
drop policy if exists "admin ve lojas"    on public.lojas;
create policy "loja ve propria" on public.lojas for select using (auth.uid() = id);
create policy "admin ve lojas"  on public.lojas for select using (public.is_admin());
revoke insert, update, delete on public.lojas from anon, authenticated;

-- 4) Aprovar/recusar vale para balconista e loja
create or replace function public.admin_definir_status(alvo uuid, novo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  if novo not in ('pendente','aprovado','recusado') then raise exception 'status inválido'; end if;
  update public.balconistas set status = novo where id = alvo;
  update public.lojas       set status = novo where id = alvo;
end $$;

-- 5) O site pergunta "sou admin?" com esta função
grant execute on function public.is_admin() to authenticated;

-- 6) WhatsApp só com números (10 ou 11 dígitos), nas duas tabelas
alter table public.balconistas drop constraint if exists whatsapp_so_numeros;
alter table public.balconistas add  constraint whatsapp_so_numeros check (whatsapp ~ '^[0-9]{10,11}$');
alter table public.lojas       drop constraint if exists whatsapp_so_numeros;
alter table public.lojas       add  constraint whatsapp_so_numeros check (whatsapp ~ '^[0-9]{10,11}$');
