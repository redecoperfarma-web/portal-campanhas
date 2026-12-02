# Portal Campanhas Coper — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ligar o portal ao Supabase e entregar contas de balconista e loja com aprovação, envio de listas de ganhadores e histórico "Meus prêmios", publicado no GitHub Pages.

**Architecture:** Páginas HTML estáticas com JS sem build. Lógica pura (validação, leitura de planilha, valores) em `js/util.js` e `js/planilha.js`, que funcionam no navegador (globais) e no Node (`module.exports`) para testes com `node --test`. Supabase faz login, banco e segurança: RLS nas tabelas e funções `security definer` para ações de admin e para "meus prêmios". SQL em arquivos numerados que o dono roda uma vez no SQL Editor.

**Tech Stack:** HTML/CSS/JS puro, supabase-js v2 (CDN), SheetJS `xlsx` 0.20.x (CDN `https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js`), Node 26 `node --test`, Supabase (Postgres + Auth), GitHub Pages.

**Spec:** `docs/specs/2026-12-02-portal-campanhas-design.md`

## Global Constraints

- Sem servidor próprio e sem build; arquivos abertos direto no navegador (Live Server em `http://127.0.0.1:5500`).
- Nunca colocar a chave `service_role` em arquivo do site; só `anon public` em `js/config.js`.
- CPF completo só aparece para admin; para o balconista, mascarado `***.***.XXX-XX`.
- Toda conta (balconista ou loja) começa `pendente`; só `aprovado` vê prêmios.
- Confirmação de e-mail **desligada** no Supabase.
- E-mail interno da loja: `<14 dígitos do CNPJ>@lojas.campanhascoper.com.br`.
- Tipos de campanha: exatamente `'Equipes'` e `'Lojas'`.
- Textos de interface em português do Brasil; visual com as classes existentes de `css/style.css`.
- O dono é iniciante: toda ação manual no Supabase/GitHub vai para `PASSO-A-PASSO.md` com o caminho exato dos menus.

## Review Focus

1. **CPF/CNPJ que o Excel virou número** (`9876543229`, sem o zero inicial) → deve ser completado com zeros e aceito como válido. Teste em Task 1 (`documento`).
2. **A mesma lista enviada duas vezes** (nova campanha+tipo+data idênticos) → o painel pede confirmação antes de salvar. Teste em Task 4 (`envioRepetido`) + uso na Task 6.
3. **Conta pendente ou recusada tentando ver prêmios** → `meus_premios()` devolve vazio. Teste manual na Task 7, passo de verificação.
4. **Prêmios variados** (`R$ 1.500,00`, `1500`, `200,50`, `Kit Principia`) → total soma só os em dinheiro, certo. Testes em Task 1 (`lerValor`, `totalEmDinheiro`).
5. **Loja digitando CNPJ com ou sem pontuação no login** → mesmo e-mail interno. Teste em Task 1 (`emailLoja`).

---

## Estrutura de arquivos

```
novo-portal/
  index.html                (sem mudança, exceto link "Entrar")
  cadastro.html             MODIFY: abas Sou balconista / Sou loja
  entrar.html               MODIFY: abas e-mail / CNPJ
  area.html                 MODIFY: balconista ou loja + Meus prêmios
  admin.html                CREATE: abas Cadastros / Ganhadores
  css/style.css             MODIFY: .abas, .tabela, .aviso
  js/config.js              (dono preenche)
  js/util.js                CREATE: validação, formatação, valores (puro)
  js/planilha.js            CREATE: leitura das linhas da planilha (puro)
  js/auth.js                MODIFY: só cliente Supabase + mostrar()
  js/admin.js               CREATE: lógica do painel (navegador)
  supabase/01-base.sql      RENAME de schema.sql (sem mudança de conteúdo)
  supabase/02-lojas.sql     CREATE
  supabase/03-premios.sql   CREATE
  tests/util.test.js        CREATE
  tests/planilha.test.js    CREATE
  package.json              CREATE: { "scripts": { "test": "node --test tests/" } }
  PASSO-A-PASSO.md          MODIFY ao longo das tasks
```

---

### Task 1: Git, testes e `js/util.js`

**Files:**
- Create: `js/util.js`, `tests/util.test.js`, `package.json`, `.gitignore` (`node_modules/`, `.vscode/`)
- Modify: `js/auth.js` (remove funções puras, mantém `sb` e `mostrar`), `cadastro.html`, `entrar.html`, `area.html` (incluir `<script src="js/util.js">` antes de `js/auth.js`)
- Rename: `supabase/schema.sql` → `supabase/01-base.sql`

**Interfaces:**
- Produces (globais no navegador e `module.exports` no Node):
  - `soDigitos(v: any): string`
  - `documento(v: any, tamanho: 11|14): string` — só dígitos; se tiver entre 1 e `tamanho-1` dígitos, completa com zeros à esquerda
  - `cpfValido(v): boolean`, `cnpjValido(v): boolean` (movidas de auth.js, mesmo algoritmo)
  - `fmtCpf(d)`, `fmtCnpj(d)`, `fmtTel(d)` (movidas)
  - `mascararCpf(cpf11: string): string` → `'***.***.999-03'`
  - `emailLoja(cnpj: any): string` → `'<14 dígitos>@lojas.campanhascoper.com.br'`
  - `lerValor(premio: string): number|null`
  - `totalEmDinheiro(premios: {valor:number|null}[]): number`
  - `fmtReais(n: number): string` → `'R$ 1.500,00'`
  - `normalizarTexto(s: string): string` — maiúsculas, sem acentos, espaços simples, trim
  - `nomesDiferentes(a: string, b: string): boolean` — compara via `normalizarTexto`

- [ ] **Step 1:** Na pasta `novo-portal`: `git init`, `git branch -M main`, criar `.gitignore` e `package.json`, commit inicial de tudo como está (`chore: estado inicial do portal`).
- [ ] **Step 2: Testes que falham** em `tests/util.test.js` (`require('../js/util.js')`, `node:test`, `node:assert/strict`). Só documentos **fictícios** (nunca CPF/CNPJ reais da planilha): CPFs `123.456.789-09`, `098.765.432-29`; CNPJs `11.222.333/0001-81`, `01.234.567/0001-95`. Asserções:
  - `documento(9876543229, 11) === '09876543229'`; `documento('098.765.432-29', 11) === '09876543229'`; `documento('', 11) === ''`; `documento(1234567000195, 14) === '01234567000195'`
  - `cpfValido('123.456.789-09') === true`; `cpfValido('111.111.111-11') === false`; `cnpjValido('11.222.333/0001-81') === true`; `cnpjValido('11.222.333/0001-82') === false`
  - `mascararCpf('12345678909') === '***.***.789-09'`
  - `emailLoja('11.222.333/0001-81') === '11222333000181@lojas.campanhascoper.com.br'`; `emailLoja('11222333000181')` igual
  - `lerValor('R$ 200') === 200`; `lerValor('200') === 200`; `lerValor('1.500,00') === 1500`; `lerValor('R$ 1.500') === 1500`; `lerValor('200,50') === 200.5`; `lerValor('Kit Principia') === null`; `lerValor('') === null`
  - `totalEmDinheiro([{valor:200},{valor:null},{valor:150.5}]) === 350.5`; `totalEmDinheiro([]) === 0`
  - `fmtReais(1500) === 'R$ 1.500,00'` (comparar após trocar ` ` por espaço)
  - `nomesDiferentes('Ana Clara da Costa Cordeiro', 'ANA CLARA DA COSTA  CORDEIRO ') === false`; `nomesDiferentes('Jéssica', 'JESSICA') === false`; `nomesDiferentes('Jessica', 'Dejanira') === true`

- [ ] **Step 3:** `npm test` → FAIL (`Cannot find module '../js/util.js'`).
- [ ] **Step 4:** Implementar `js/util.js`. Regra de `lerValor`: aceita só texto que, removido `R$` e espaços, casa `^\d{1,3}(\.\d{3})*(,\d{1,2})?$` ou `^\d+(,\d{1,2})?$`; remove pontos de milhar, troca vírgula por ponto. Final do arquivo: `if (typeof module !== 'undefined') module.exports = { ...todas };`. `fmtReais` usa `toLocaleString('pt-BR',{style:'currency',currency:'BRL'})`.
- [ ] **Step 5:** `npm test` → todos PASS.
- [ ] **Step 6:** Ajustar `auth.js` e incluir `js/util.js` nas 3 páginas; abrir `cadastro.html` no Live Server e confirmar que a máscara de CPF ainda funciona (sem erro no console).
- [ ] **Step 7:** Commit `feat: utilitarios puros com testes`.

---

### Task 2: Ligar o Supabase (manual, guiada com o dono)

**Files:**
- Modify: `js/config.js` (valores reais), `PASSO-A-PASSO.md`

**Interfaces:**
- Produces: projeto Supabase com `01-base.sql` aplicado; dono na tabela `admins`.

O executor **para e conduz o dono** em cada passo, esperando confirmação.

- [ ] **Step 1:** Dono cria o projeto (supabase.com > New project, região São Paulo), roda `supabase/01-base.sql` no SQL Editor → "Success. No rows returned".
- [ ] **Step 2:** Dono copia Project URL e anon key para `js/config.js`.
- [ ] **Step 3:** Dono desliga **Authentication > Sign In / Providers > Email > Confirm email**; em URL Configuration adiciona `http://127.0.0.1:5500/**`.
- [ ] **Step 4: Verificar:** cadastro em `cadastro.html` com dados de teste (CPF válido fictício) → mensagem de sucesso; Table Editor > `balconistas` mostra a linha com `status = pendente`; `entrar.html` leva a `area.html` com "Olá, <nome>" e selo PENDENTE.
- [ ] **Step 5:** Dono cria a própria conta e roda o `insert into public.admins ...` com o e-mail dele → 1 linha em `admins`.
- [ ] **Step 6:** Atualizar `PASSO-A-PASSO.md` (renomear referências a `schema.sql` → `01-base.sql`; confirmação de e-mail desligada; mensagens de cadastro sem "confirme seu e-mail") e ajustar o texto de sucesso de `cadastro.html` para: "Cadastro enviado! Agora é só aguardar a aprovação da equipe. Você já pode entrar para acompanhar."
- [ ] **Step 7:** Commit `chore: conecta Supabase` (o `config.js` com anon key pode ir para o git; é pública).

---

### Task 3: Contas de loja

**Files:**
- Create: `supabase/02-lojas.sql`
- Modify: `cadastro.html`, `entrar.html`, `area.html`, `css/style.css` (`.abas`), `PASSO-A-PASSO.md`

**Interfaces:**
- Consumes: `emailLoja`, `cnpjValido`, `fmtCnpj`, `fmtTel`, `soDigitos` (Task 1)
- Produces:
  - Tabela `public.lojas(id uuid pk → auth.users on delete cascade, cnpj text unique not null check ^[0-9]{14}$, razao_social text not null, responsavel text not null, whatsapp text not null, email text not null, status text default 'pendente' check in (pendente,aprovado,recusado), aceitou_termos_em timestamptz default now(), criado_em timestamptz default now())`
  - Gatilho `criar_balconista()` substituído por `criar_conta()`: se `raw_user_meta_data->>'tipo' = 'loja'` insere em `lojas` (email = metadata `email_contato`); senão em `balconistas` como hoje. Recria o trigger `ao_criar_usuario` apontando para `criar_conta()`.
  - RLS `lojas`: select próprio (`auth.uid() = id`) e admin (`is_admin()`); sem update para `authenticated`.
  - `admin_definir_status(alvo uuid, novo text)` reescrita: atualiza `balconistas` e `lojas` onde `id = alvo`.
  - Função JS em `area.html`: `carregarConta(): Promise<{tipo:'balconista'|'loja', dados}|null>` (consulta `balconistas`, depois `lojas`, com `.maybeSingle()`).
  - Classe CSS `.abas` (botões em pílula, `.on` = ativo) para as abas de cadastro, login e admin.

- [ ] **Step 1:** Escrever `02-lojas.sql` (idempotente: `create table if not exists`, `drop policy if exists`, `create or replace`).
- [ ] **Step 2:** Dono roda no SQL Editor → sucesso.
- [ ] **Step 3:** `cadastro.html`: abas **Sou balconista** / **Sou loja**. Formulário de loja: CNPJ, Razão social, Nome do responsável, WhatsApp, E-mail, Senha, Repetir senha, aceite. `signUp({ email: emailLoja(cnpj), password, options: { data: { tipo:'loja', cnpj, razao_social, responsavel, whatsapp, email_contato } } })`. Erro "already registered" → "Esta loja (CNPJ) já está cadastrada." Balconista envia `tipo:'balconista'`.
- [ ] **Step 4:** `entrar.html`: abas **Sou balconista** (e-mail) / **Sou loja** (CNPJ com máscara). Loja entra com `emailLoja(cnpj)`; na aba loja, "Esqueci minha senha" vira texto "Esqueceu a senha? Fale com a equipe Coperfarma." Título "Área do participante".
- [ ] **Step 5:** `area.html`: usa `carregarConta()`; loja mostra razão social, CNPJ, responsável, WhatsApp, e-mail; saudação "Olá, <primeiro nome do responsável>!".
- [ ] **Step 6: Verificar (dono):** cadastrar loja com CNPJ fictício válido → linha em `lojas` pendente; entrar digitando CNPJ **com** pontuação e depois **sem** → ambos entram; cadastrar o mesmo CNPJ de novo → mensagem de já cadastrada; balconista continua funcionando.
- [ ] **Step 7:** `PASSO-A-PASSO.md`: rodar `02-lojas.sql`; como redefinir senha de loja: no SQL Editor, `update auth.users set encrypted_password = crypt('NOVA-SENHA', gen_salt('bf')) where email = '<14 dígitos>@lojas.campanhascoper.com.br';` e passar a senha à loja por WhatsApp. Commit `feat: contas de loja`.

---

### Task 4: Banco de prêmios e leitura de planilha

**Files:**
- Create: `supabase/03-premios.sql`, `js/planilha.js`, `tests/planilha.test.js`

**Interfaces:**
- Consumes: `documento`, `cpfValido`, `cnpjValido`, `lerValor`, `normalizarTexto` (Task 1)
- Produces:
  - Tabela `envios(id uuid pk default gen_random_uuid(), campanha text not null, tipo text not null check in ('Equipes','Lojas'), data_sorteio date not null, arquivo_nome text, criado_por uuid default auth.uid(), criado_em timestamptz default now())`
  - Tabela `premios(id uuid pk default gen_random_uuid(), envio_id uuid not null → envios on delete cascade, cpf text check null or ^[0-9]{11}$, nome text, razao_social text, cnpj text not null check ^[0-9]{14}$, cupons int, posicao int not null, numero_sorte text not null, premio text not null, valor numeric(12,2), criado_em timestamptz default now(), unique(envio_id, numero_sorte))`; índices em `cpf` e `cnpj`.
  - RLS: `envios` e `premios` com políticas só para `is_admin()` (select, insert, delete). Nenhuma política para outros.
  - `meus_premios()` returns table `(data_sorteio date, campanha text, tipo text, posicao int, numero_sorte text, premio text, valor numeric)`, `security definer`, `stable`: se `auth.uid()` é balconista `aprovado` → prêmios de envios `Equipes` com `cpf` = CPF dele; se é loja `aprovada` → envios `Lojas` com `cnpj` = CNPJ dela; senão nada. Ordem `data_sorteio desc, posicao`. `grant execute ... to authenticated`.
  - `admin_excluir_conta(alvo uuid)` `security definer`: exige `is_admin()`, recusa se `alvo` está em `admins`, `delete from auth.users where id = alvo`.
  - JS (`js/planilha.js`, globais + `module.exports`):
    - `campoDoCabecalho(cab: string): string|null` → `'nome'|'cpf'|'razao_social'|'cnpj'|'cupons'|'posicao'|'numero_sorte'|'premio'|null`. Chaves via `normalizarTexto` sem não-alfanuméricos: `COLABORADOR`/`NOME`→nome, `CPF`, `RAZAOSOCIAL`/`LOJA`→razao_social, `CNPJ`, `CUPONS`/`CUPOM`, `POSICAO`/`COLOCACAO`, `NDASORTE`/`NUMERODASORTE`/`NUMERO`→numero_sorte, `PREMIO`/`VALOR`→premio.
    - `lerPosicao(v): number|null` — aceita `1`, `'1'`, `'1º'`, `'1°'`, `'#1'`, `' 2 '`.
    - `processarLinhas(linhas: object[], tipo: 'Equipes'|'Lojas'): { validas: Premio[], erros: {linha:number, motivo:string}[] }` onde `linhas` vem de `XLSX.utils.sheet_to_json(ws, { raw:false, defval:'' })`, `linha` = índice + 2, e `Premio = { cpf:string|null, nome:string, razao_social:string, cnpj:string, cupons:number|null, posicao:number, numero_sorte:string, premio:string, valor:number|null }`. Em `Lojas`, `cpf` = null e CPF ignorado.
    - `envioRepetido(envios: {campanha,tipo,data_sorteio}[], novo: {campanha,tipo,data_sorteio}): boolean` — compara campanha por `normalizarTexto`, tipo e data exatos.
  - Motivos de erro (texto exato): `'CPF faltando'`, `'CPF inválido'`, `'CNPJ faltando'`, `'CNPJ inválido'`, `'PRÊMIO vazio'`, `'POSIÇÃO não reconhecida'`, `'Nº DA SORTE faltando'`, `'Nº DA SORTE repetido'`. Uma linha pode ter vários erros (um registro por motivo); linha com qualquer erro não entra em `validas`.

- [ ] **Step 1: Testes que falham** em `tests/planilha.test.js`:
  - `campoDoCabecalho('Nº DA SORTE') === 'numero_sorte'`; `campoDoCabecalho('Razão Social') === 'razao_social'`; `campoDoCabecalho('CUPO') === null`; `campoDoCabecalho('Posição') === 'posicao'`
  - `lerPosicao('1º') === 1`; `lerPosicao('#3') === 3`; `lerPosicao(2) === 2`; `lerPosicao('primeiro') === null`
  - Equipes, entrada com cabeçalhos da planilha real:
    ```js
    const linhas = [
      { 'COLABORADOR':'MARIA TESTE', 'CPF':'123.456.789-09', 'RAZÃO SOCIAL':'FARMACIA TESTE LTDA', 'CNPJ':'11.222.333/0001-81', 'CUPONS':'12', 'POSIÇÃO':'1º', 'Nº DA SORTE':'361254', 'PRÊMIO':'R$ 200' },
      { 'COLABORADOR':'X', 'CPF':'111.111.111-11', 'RAZÃO SOCIAL':'Y', 'CNPJ':'11.222.333/0001-81', 'CUPONS':'1', 'POSIÇÃO':'2', 'Nº DA SORTE':'361254', 'PRÊMIO':'' },
    ];
    const r = processarLinhas(linhas, 'Equipes');
    ```
    `r.validas.length === 1`; `r.validas[0]` deepEqual `{ cpf:'12345678909', nome:'MARIA TESTE', razao_social:'FARMACIA TESTE LTDA', cnpj:'11222333000181', cupons:12, posicao:1, numero_sorte:'361254', premio:'R$ 200', valor:200 }`; `r.erros` deepEqual `[{linha:3,motivo:'CPF inválido'},{linha:3,motivo:'PRÊMIO vazio'},{linha:3,motivo:'Nº DA SORTE repetido'}]`
  - Lojas: `[{ 'RAZÃO SOCIAL':'FARMACIA TESTE LTDA', 'CNPJ':'01.234.567/0001-95', 'CUPONS':'5', 'POSIÇÃO':'1', 'Nº DA SORTE':'000123', 'PRÊMIO':'Kit Principia' }]` → `validas[0].cpf === null`, `valor === null`, `numero_sorte === '000123'`, `erros.length === 0`.
  - Excel numérico: Equipes com `CPF: 9876543229` (número) e `CNPJ: 1234567000195` (número) → `validas[0].cpf === '09876543229'`, `cnpj === '01234567000195'`.
  - `envioRepetido([{campanha:'Principia',tipo:'Equipes',data_sorteio:'2026-09-17'}], {campanha:'PRINCIPIA ',tipo:'Equipes',data_sorteio:'2026-09-17'}) === true`; mudando tipo para `'Lojas'` → `false`.
- [ ] **Step 2:** `npm test` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `js/planilha.js` (em Node faz `require('./util.js')`; no navegador usa as globais).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Escrever `03-premios.sql`; dono roda → sucesso. **Verificar** no SQL Editor: `select * from meus_premios();` → 0 linhas, sem erro.
- [ ] **Step 6:** Commit `feat: banco de premios e leitura de planilha`.

---

### Task 5: Painel admin — aba Cadastros

**Files:**
- Create: `admin.html`, `js/admin.js`
- Modify: `css/style.css` (`.tabela`, `.aviso`), `area.html` (link "Painel do administrador" visível só se `rpc('is_admin')` for true)

**Interfaces:**
- Consumes: `sb`, `mostrar` (auth.js); `fmtCnpj`, `fmtTel`, `fmtCpf`, `nomesDiferentes` (util); `admin_definir_status`, `admin_excluir_conta`, `is_admin` (SQL)
- Produces: `admin.html` com `.abas` **Cadastros** / **Ganhadores** (a segunda vazia até a Task 6) e, em `js/admin.js`, `iniciarAdmin()`, `carregarCadastros(tipo:'balconistas'|'lojas', status:string)`.

- [ ] **Step 1:** `admin.html`: sem sessão → `entrar.html`; `rpc('is_admin')` falso → `index.html`. Layout de página larga (não o `.auth` de duas colunas).
- [ ] **Step 2:** Aba Cadastros: seletor Balconistas/Lojas, filtro de status (padrão `pendente`), tabela com as colunas do spec 9.3 (CPF **completo** formatado). Botões Aprovar / Recusar (`rpc('admin_definir_status', {alvo, novo})`) e Excluir (`confirm()` com nome + `rpc('admin_excluir_conta', {alvo})`). Recarrega a tabela após cada ação.
- [ ] **Step 3:** Aviso de conflito: busca `premios` (`select cpf, nome, cnpj, razao_social`) dos documentos da página; balconista com `nomesDiferentes(cadastro.nome, premio.nome)` ou loja com `nomesDiferentes(cadastro.razao_social, premio.razao_social)` → selo `.aviso` "⚠ Nome diferente do ganhador: <nome do prêmio>".
- [ ] **Step 4: Verificar (dono):** entrar como admin → vê o balconista e a loja de teste pendentes; aprovar o balconista → selo APROVADO em `area.html` dele; recusar a loja → RECUSADO; excluir a loja → some de `lojas` e do Authentication; tentar `admin.html` logado como balconista → volta para a página inicial.
- [ ] **Step 5:** Commit `feat: painel admin - cadastros`.

---

### Task 6: Painel admin — aba Ganhadores

**Files:**
- Modify: `admin.html` (SheetJS CDN, `js/util.js`, `js/planilha.js`), `js/admin.js`, `js/campanhas.js` (nenhuma mudança de dados; só leitura dos nomes)

**Interfaces:**
- Consumes: `processarLinhas`, `envioRepetido` (Task 4); `window.CAMPANHAS` (nomes únicos para `<datalist>`); tabelas `envios`, `premios`
- Produces: `lerArquivo(file: File): Promise<object[]>` (primeira aba; `sheet_to_json(ws,{raw:false, defval:''})`), `salvarEnvio({campanha,tipo,data_sorteio,arquivo_nome}, validas): Promise<void>`, `carregarEnvios()`.

- [ ] **Step 1:** Formulário: Tipo (Equipes/Lojas), Campanha (`<input list>` com nomes de `CAMPANHAS`), Data do sorteio (`type=date`), Arquivo (`accept=".xlsx,.xls,.csv"`).
- [ ] **Step 2:** Ao escolher arquivo: `lerArquivo` → `processarLinhas` → prévia (colunas: Posição, Nome/Razão social, CPF ou CNPJ, Nº da sorte, Prêmio) + lista de erros "Linha N: motivo" + informativo "X destes já têm conta aprovada" (consulta `balconistas`/`lojas` aprovados pelos documentos). Botão "Salvar N ganhadores (M com erro ignorados)"; desabilitado se N = 0 ou campos vazios.
- [ ] **Step 3:** Salvar: se `envioRepetido(envios carregados, novo)` → `confirm('Já existe um envio desta campanha, tipo e data. Salvar mesmo assim?')`. Insere `envios` (`.select().single()`), depois `premios` com `envio_id`; se o insert de prêmios falhar, apaga o envio criado e mostra o erro.
- [ ] **Step 4:** Lista de envios (tipo, campanha, data, quantidade de prêmios) com **Apagar envio** (`confirm()` → `delete` em `envios`).
- [ ] **Step 5: Verificar (dono):** montar uma planilha de teste com os cabeçalhos reais, 3 linhas boas (uma com CPF do balconista de teste aprovado) e 1 com CPF inválido → prévia mostra 3 válidas e o erro da linha 5; salvar → envio aparece na lista; subir de novo → pergunta de repetido; apagar envio → some. Repetir com uma lista de Lojas em CSV.
- [ ] **Step 6:** Commit `feat: painel admin - envio de ganhadores`.

---

### Task 7: Meus prêmios

**Files:**
- Modify: `area.html`, `css/style.css` (`.premios` lista)

**Interfaces:**
- Consumes: `rpc('meus_premios')` (Task 4), `totalEmDinheiro`, `fmtReais` (Task 1), `carregarConta` (Task 3)

- [ ] **Step 1:** Se conta `aprovado`: seção "Meus prêmios" acima dos dados: cabeçalho com `Total: fmtReais(totalEmDinheiro(lista))` (só se total > 0); cada linha `dd/mm/aaaa · CAMPANHA · Nº lugar · nº XXXXX · prêmio` (prêmio em dinheiro formatado com `fmtReais(valor)`, senão o texto). Vazio → "Você ainda não foi sorteado. Continue participando!". Pendente/recusado: não chama a função.
- [ ] **Step 2: Verificar (dono):**
  - Balconista aprovado com CPF na lista de Equipes → vê o prêmio e o total certo.
  - Segundo balconista aprovado **sem** prêmio → mensagem de vazio (não vê o prêmio do primeiro).
  - Loja aprovada com CNPJ na lista de Lojas → vê o prêmio da loja; o balconista daquela loja **não** vê.
  - Voltar o balconista para `pendente` no painel → `area.html` não mostra prêmios; no console `await sb.rpc('meus_premios')` → `data: []`.
- [ ] **Step 3:** Commit `feat: meus premios na area`.

---

### Task 8: Publicar

**Files:**
- Modify: `PASSO-A-PASSO.md`

- [ ] **Step 1:** `npm test` → todos PASS.
- [ ] **Step 2 (dono, guiado):** criar repositório no GitHub, `git remote add origin ...`, `git push -u origin main`; Settings > Pages > main / (root).
- [ ] **Step 3 (dono):** Supabase > Authentication > URL Configuration: Site URL = endereço do Pages; manter `http://127.0.0.1:5500/**` nos Redirect URLs.
- [ ] **Step 4: Verificar:** no endereço publicado, cadastro, login (e-mail e CNPJ), painel e Meus prêmios funcionam; apagar as contas e envios de teste pelo painel.
- [ ] **Step 5:** `PASSO-A-PASSO.md` final: rotina do dia a dia (aprovar cadastros, montar e subir lista, corrigir envio, redefinir senha de loja, reativar projeto pausado, adicionar campanha em `js/campanhas.js` e publicar com `git push`). Commit `docs: passo a passo final` e push.
