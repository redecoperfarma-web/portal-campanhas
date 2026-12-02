-- ============================================================
-- Portal Campanhas Coper — cadastro de balconistas
-- Cole TUDO isto no Supabase > SQL Editor > New query > Run
-- ============================================================

-- 1) Tabela de balconistas (1 linha por usuário do Supabase Auth)
create table if not exists public.balconistas (
  id          uuid primary key references auth.users(id) on delete cascade,
  nome        text not null,
  cpf         text not null unique check (cpf ~ '^[0-9]{11}$'),
  cnpj_loja   text not null check (cnpj_loja ~ '^[0-9]{14}$'),
  whatsapp    text not null,
  email       text not null,
  status      text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
  aceitou_termos_em timestamptz not null default now(),
  criado_em   timestamptz not null default now()
);

-- 2) Administradores (quem pode aprovar cadastros)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 3) Cria a linha em "balconistas" automaticamente quando a pessoa se cadastra.
--    Os dados vêm do formulário (raw_user_meta_data). Funciona mesmo com confirmação de e-mail ligada.
create or replace function public.criar_balconista() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.balconistas (id, nome, cpf, cnpj_loja, whatsapp, email)
  values (
    new.id,
    new.raw_user_meta_data->>'nome',
    regexp_replace(coalesce(new.raw_user_meta_data->>'cpf',''), '\D', '', 'g'),
    regexp_replace(coalesce(new.raw_user_meta_data->>'cnpj_loja',''), '\D', '', 'g'),
    new.raw_user_meta_data->>'whatsapp',
    new.email
  );
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_balconista();

-- 4) Segurança (RLS): cada balconista só vê/edita os próprios dados
alter table public.balconistas enable row level security;
alter table public.admins      enable row level security;

drop policy if exists "ver proprio"   on public.balconistas;
drop policy if exists "admin ve tudo" on public.balconistas;
drop policy if exists "editar proprio" on public.balconistas;
drop policy if exists "admin edita"   on public.balconistas;

create policy "ver proprio"    on public.balconistas for select using (auth.uid() = id);
create policy "admin ve tudo"  on public.balconistas for select using (public.is_admin());
create policy "editar proprio" on public.balconistas for update using (auth.uid() = id);
create policy "admin edita"    on public.balconistas for update using (public.is_admin());

-- O balconista só pode alterar nome e whatsapp (nunca status/cpf). Admin altera status.
revoke update on public.balconistas from authenticated;
grant  update (nome, whatsapp) on public.balconistas to authenticated;
create or replace function public.admin_definir_status(alvo uuid, novo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  update public.balconistas set status = novo where id = alvo;
end $$;

-- 5) Depois de criar SUA conta pelo site, torne-se admin rodando (troque o e-mail):
-- insert into public.admins (user_id) select id from auth.users where email = 'SEU-EMAIL@exemplo.com';
