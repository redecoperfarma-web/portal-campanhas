# Passo a passo — Portal Campanhas Coper com cadastro de balconista

## Estrutura da pasta
```
index.html        portal (página inicial)
cadastro.html     cadastro do balconista
entrar.html       login
area.html         área do balconista (mostra status do cadastro)
css/style.css     visual
js/campanhas.js   lista de campanhas (edite aqui para adicionar/remover; alimenta carrossel, filtros e números)
js/main.js        interatividade (carrossel, animações, contadores, menu)
js/config.js      URL e chave do Supabase  <-- você preenche
js/auth.js        validação CPF/CNPJ + conexão
supabase/schema.sql  banco de dados e segurança
```

## 1. Abrir no VS Code
Abra a pasta do portal no VS Code. Para testar localmente, instale a extensão **Live Server** e clique em "Go Live".

## 2. Criar o projeto no Supabase
1. supabase.com > **New project** (nome: `portal-campanhas`, defina e guarde a senha do banco, região **South America (São Paulo)**).
2. Menu **SQL Editor > New query**, cole todo o conteúdo de `supabase/schema.sql` e clique **Run**.
3. Menu **Project Settings > API**: copie **Project URL** e a chave **anon public**.
4. Cole os dois valores em `js/config.js`. (Nunca use a `service_role` no site.)

## 3. Configurar o login (Supabase)
- **Authentication > Providers > Email**: deixe ligado. Recomendo manter "Confirm email" ligado.
- **Authentication > URL Configuration**: em *Site URL* coloque o endereço final do site (passo 5). Em *Redirect URLs* adicione também `http://127.0.0.1:5500/**` para testes locais.
- O e-mail padrão do Supabase tem limite baixo de envios. Para produção, configure SMTP próprio em *Authentication > SMTP Settings* (ex.: Resend, Brevo).

## 4. Testar
1. Abra `cadastro.html`, cadastre-se, confirme o e-mail e entre.
2. Torne-se administrador: no SQL Editor rode (com seu e-mail):
   `insert into public.admins (user_id) select id from auth.users where email = 'SEU-EMAIL';`
3. Para aprovar um balconista por enquanto: **Table Editor > balconistas** e mude a coluna `status` para `aprovado`. (Próxima etapa: painel de aprovação dentro do site.)

## 5. Publicar no GitHub Pages
1. Na pasta, no terminal do VS Code: `git init`, `git add .`, `git commit -m "portal"`.
2. Crie um repositório no GitHub e rode os comandos que ele mostra (`git remote add origin ...` e `git push -u origin main`).
3. No repositório: **Settings > Pages > Source: Deploy from a branch > main / (root)**.
4. O endereço será `https://SEU-USUARIO.github.io/NOME-DO-REPO/`. Volte ao passo 3 e atualize *Site URL*.

## LGPD (importante)
Você coleta CPF e CNPJ. O formulário já pede aceite do termo; revise o texto do Termo de Adesão para citar o uso dos dados, e restrinja o acesso ao painel apenas a admins.
