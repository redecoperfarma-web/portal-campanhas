# Sorteio no painel + números da sorte — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O admin sobe a planilha de cupons, o portal gera e guarda números da sorte por CPF/CNPJ, sorteia no painel, publica ganhadores como prêmios e apaga os números restantes; balconistas/lojas aprovados veem seus números na Minha área.

**Architecture:** Lógica pura em `js/sorteio.js` (leitura das abas, geração de códigos, sorteio, linhas de Excel), testada com `node --test`. UI do painel em `js/admin-sorteio.js` (nova aba). Banco: SQL 08 com 3 tabelas admin-only + `meus_numeros()` e `admin_encerrar_rodada()` (transação).

**Tech Stack:** HTML/JS puro, supabase-js v2 (CDN), SheetJS 0.20.3, html-to-image (CDN), canvas-confetti (CDN), Supabase Postgres, GitHub Pages.

**Spec:** `docs/specs/2026-12-14-sorteio-no-painel-design.md`

## Global Constraints

- Código: `LETRA-NNNNNN`, letra `^[A-Z]{1,2}$`, número 100000–999999, único dentro da letra.
- Aleatoriedade sempre via `crypto.getRandomValues` (nunca `Math.random`).
- Mesma pessoa pode ganhar mais de uma vez (cada cupom concorre sozinho).
- Números só aparecem para conta **aprovada**; Equipes por CPF, Lojas por CNPJ (mesma regra de `meus_premios()`).
- Tabelas novas: RLS ligada, só `is_admin()` lê/escreve.
- PostgREST devolve no máx. 1000 linhas por consulta: toda leitura de `numeros_sorte` no painel pagina com `.range()`; gravação em lotes de 1000.
- Ao mudar CSS/JS: trocar `?v=` em **todos** os `.html` para `20261214a`.
- Textos em pt-BR, sem jargão.
- Ordem de publicação: dono roda SQL 08 → push → agentes `verificador-portal-no-ar` e `revisor-seguranca-supabase`.

## Review Focus

1. Planilha com abas renomeadas ("Planilha1") ou só uma aba → reconhecer pela presença da coluna CPF; sem nenhuma aba reconhecível → mensagem clara, nada gravado. (Task 2: `classificarAbas` tests)
2. Cabeçalho `COLABORADOR(A)` vira `COLABORADORA` após normalizar → precisa mapear para nome. (Task 2 test)
3. CNPJ/CPF vindos como número no Excel perdem zeros à esquerda (`8971973000180`) → `U.documento` completa; teste com número. (Task 2 test)
4. Rodada com > 1000 números → sorteio precisa ler o pool inteiro, não só os 1000 primeiros. (Task 4: `lerTodos` paginado; verificação manual com planilha real)
5. Gravação falha no meio (rede) → rodada fica marcada e o admin consegue excluí-la; nada publicado. (Task 4 passo manual)

---

### Task 1: SQL 08 — tabelas e funções

**Files:**
- Create: `supabase/08-sorteio.sql`
- Modify: `PASSO-A-PASSO.md` (linha da lista de SQLs + seção "Sorteio no painel")

**Interfaces:**
- Produces:
  - `rodadas(id uuid pk, campanha text not null, letra text not null check (letra ~ '^[A-Z]{1,2}$'), arquivo_nome text, situacao text not null default 'aberta' check in ('aberta','encerrada'), criado_por uuid default auth.uid(), criado_em timestamptz default now())`; `create unique index rodadas_letra_aberta on rodadas(letra) where situacao='aberta'`.
  - `numeros_sorte(id uuid pk, rodada_id uuid not null references rodadas on delete cascade, tipo text check in ('Equipes','Lojas'), codigo text not null unique check (codigo ~ '^[A-Z]{1,2}-[1-9][0-9]{5}$'), cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'), cnpj text not null check (cnpj ~ '^[0-9]{14}$'), nome text, razao_social text, categoria text not null, cupons int)`; índices em `cpf`, `cnpj`, `(rodada_id, tipo, categoria)`.
  - `resultados_sorteio(id uuid pk, rodada_id uuid not null references rodadas on delete cascade, tipo, categoria, posicao int not null, codigo text not null unique, cpf, cnpj not null, nome, razao_social, cupons int, premio text not null, valor numeric(12,2), criado_em timestamptz default now())`.
  - `meus_numeros() returns table (campanha text, tipo text, codigos text[])` — `security definer`, agrupa por rodada (uma linha por campanha/tipo, `array_agg(codigo order by codigo)`), só rodadas `aberta`, condição de aprovação idêntica a `meus_premios()`; `revoke` de `public, anon`, `grant` a `authenticated`.
  - `admin_encerrar_rodada(alvo uuid, data date) returns int` (qtde de prêmios publicados) — `security definer`, `if not is_admin() then raise`; se rodada não `aberta`, raise `'rodada já encerrada'`; para cada `tipo` distinto em `resultados_sorteio` da rodada: insere `envios(campanha, tipo, data_sorteio=data, arquivo_nome)` e `premios` (copiando cpf, nome, razao_social, cnpj, cupons, posicao, numero_sorte=codigo, premio, valor — a posição é por categoria, como foi sorteada); apaga `numeros_sorte` e `resultados_sorteio` da rodada; `update rodadas set situacao='encerrada'`. Mesmas regras de grant.

- [ ] **Step 1:** Escrever o arquivo no estilo dos SQL 03/04 (cabeçalho "Rode DEPOIS do 07…", `if not exists`, `drop policy if exists`), policies `for all using (is_admin()) with check (is_admin())` nas 3 tabelas.
- [ ] **Step 2:** Conferir sintaxe: `grep -c "security definer" supabase/08-sorteio.sql` → 2; ler o arquivo inteiro uma vez procurando nome de coluna divergente das Interfaces.
- [ ] **Step 3:** PASSO-A-PASSO: adicionar 08 na lista e uma seção curta "Sorteio no painel" (subir planilha → gerar → sortear → confirmar → encerrar rodada).
- [ ] **Step 4:** Commit `SQL 08: rodadas, numeros da sorte e encerramento`.

### Task 2: `js/sorteio.js` — leitura da planilha de cupons

**Files:**
- Create: `js/sorteio.js`, `tests/sorteio.test.js`

**Interfaces:**
- Consumes: `util.js` (`documento`, `cpfValido`, `cnpjValido`, `normalizarTexto`) com o mesmo padrão de `U` do `planilha.js`.
- Produces:
  - `lerAbas(XLSX, conteudo: ArrayBuffer) -> [{ nome: string, linhas: object[] }]` (todas as abas, `sheet_to_json` com `{ raw: true, defval: '' }`).
  - `classificarAbas(abas) -> { Equipes: object[]|null, Lojas: object[]|null }` — nome normalizado contém `COLABORADOR` → Equipes; contém `CNPJ` ou `LOJA` → Lojas; senão, primeira linha tem cabeçalho que normaliza para `CPF` → Equipes, tem `CNPJ` → Lojas. Primeira aba que casar vence.
  - `processarCupons(linhas, tipo) -> { participantes: Participante[], erros: [{linha, motivo}] }` onde `Participante = { tipo, cpf|null, cnpj, nome, razao_social, categoria, cupons }`.
    - Cabeçalhos (chave normalizada sem não-alfanuméricos): `COLABORADOR`, `COLABORADORA`, `NOME` → nome; `CPF`; `CNPJ`; `RAZAOSOCIAL` → razao_social; `CATEGORIA`; `CUPONS`, `CUPOM` → cupons. Demais ignorados.
    - Motivos (texto exato): `'CPF faltando'`, `'CPF inválido'` (só Equipes), `'CNPJ faltando'`, `'CNPJ inválido'`, `'CUPONS vazio ou zero'`. Categoria vazia → `'Geral'`; categoria em maiúsculas e sem espaços nas pontas.
  - `sugerirLetra(campanha) -> string` (primeira letra A–Z do nome normalizado; `''` se não houver).
  - `letraValida(l) -> boolean` (`/^[A-Z]{1,2}$/`).
  - `resumo(participantes) -> { [tipo]: { [categoria]: { participantes, cupons } } }`.

- [ ] **Step 1: Testes que falham** (`tests/sorteio.test.js`, mesmo estilo de `planilha.test.js`):
  - `classificarAbas reconhece pelo nome`: abas `CNPJ` e `COLABORADOR` → `Lojas` = linhas da 1ª, `Equipes` = da 2ª.
  - `classificarAbas reconhece pelas colunas`: aba `Planilha1` com `{CPF:..}` → Equipes; só uma aba → a outra é `null`.
  - `processarCupons Equipes`: linha `{ CNPJ: '08.971.973/0001-80', 'RAZÃO SOCIAL': 'CASSIANE…', CATEGORIA: ' g ', 'COLABORADOR(A)': 'CASSIANE', CPF: '083.688.159-16', CUPONS: 337 }` → participante `{ tipo:'Equipes', cpf:'08368815916', cnpj:'08971973000180', nome:'CASSIANE', categoria:'G', cupons:337 }`.
  - `processarCupons aceita CNPJ numérico`: `CNPJ: 8971973000180` → `'08971973000180'`.
  - `processarCupons erros`: CPF inválido → `{linha:2, motivo:'CPF inválido'}`; `CUPONS: 0` e `CUPONS: ''` → `'CUPONS vazio ou zero'`; Lojas sem CPF não dá erro.
  - `sugerirLetra('ÉRICA')` → `'E'`; `letraValida('PR')` true, `letraValida('P1')` false.
  - `resumo` soma cupons por tipo/categoria.
  - `lerAbas` com workbook de 2 abas gerado via `XLSX.utils` (como em `planilha.test.js`) → 2 itens com os nomes certos.
- [ ] **Step 2:** `npm test` → FAIL (`Cannot find module '../js/sorteio.js'`).
- [ ] **Step 3:** Implementar as funções acima em `js/sorteio.js`; exportar via `module.exports` quando `module` existir.
- [ ] **Step 4:** `npm test` → todos passam.
- [ ] **Step 5:** Commit `sorteio.js: leitura da planilha de cupons`.

### Task 3: `js/sorteio.js` — geração, sorteio e exportação

**Files:**
- Modify: `js/sorteio.js`, `tests/sorteio.test.js`

**Interfaces:**
- Produces:
  - `inteiroSeguro(max) -> int` em `[0, max)` com `crypto.getRandomValues` (Uint32 + rejeição para evitar viés).
  - `gerarNumeros(participantes, letra, usados: Set<string>, aleatorio = inteiroSeguro) -> NumeroSorte[]` onde `NumeroSorte = { tipo, codigo, cpf, cnpj, nome, razao_social, categoria, cupons }`; um por cupom; `usados` contém códigos completos já existentes; lança `Error('Cupons demais para a letra X: o limite é 900.000 números.')` se `total + usados.size > 900000`. Amostragem por rejeição: `100000 + aleatorio(900000)`.
  - `sortear(pool: NumeroSorte[], qtd, aleatorio = inteiroSeguro) -> (NumeroSorte & {posicao})[]` — Fisher–Yates parcial das `qtd` primeiras; posicao 1..qtd; lança `Error('Há só N números para sortear.')` se `qtd > pool.length` ou `qtd < 1`. Não muta `pool`.
  - `mascararCpfMeio(cpf11) -> '083.***.***-16'`.
  - `linhasExcelCompleto(numeros) -> object[]` colunas `'Nº da sorte','Tipo','Categoria','Nome','CPF','Razão social','CNPJ'` (CPF/CNPJ formatados com `fmtCpf`/`fmtCnpj`).
  - `linhasExcelGanhadores(ganhadores) -> object[]` colunas `'Posição','Nome','Razão social','CPF','CNPJ','Categoria','Nº da sorte','Prêmio'`.

- [ ] **Step 1: Testes que falham:**
  - `gerarNumeros gera um código por cupom, todos únicos e no formato`: 2 participantes (3 e 2 cupons), letra `'P'` → 5 itens, `new Set(codigos).size === 5`, todos casam `/^P-[1-9]\d{5}$/`, cada item carrega cpf/categoria do dono.
  - `gerarNumeros evita usados`: `aleatorio` falso que devolve 0,0,1 com `usados = new Set(['P-100000'])` e 1 cupom → `'P-100001'`.
  - `gerarNumeros acima do limite lança erro` (participante com `cupons: 900001`).
  - `sortear devolve qtd itens distintos com posicao 1..qtd e não muta o pool`.
  - `sortear permite a mesma pessoa duas vezes`: pool com 2 números do mesmo CPF, qtd 2 → os dois CPFs iguais.
  - `sortear com qtd maior que o pool lança erro`.
  - `inteiroSeguro(10)` 1000 vezes → sempre inteiro em [0,10).
  - `mascararCpfMeio('08368815916')` → `'083.***.***-16'`.
  - `linhasExcelGanhadores` tem exatamente as chaves acima, na ordem.
- [ ] **Step 2:** `npm test` → FAIL nos novos.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → passa.
- [ ] **Step 5:** Commit `sorteio.js: geracao de numeros e sorteio`.

### Task 4: Painel — aba Sorteio: nova rodada, prévia, gravação, excluir

**Files:**
- Modify: `admin.html` (botão `data-aba="sorteio"`, `<section id="aba-sorteio">`, scripts), `js/admin.js` (troca de abas genérica: esconder todas as `section.painel` e mostrar `aba-` + `dataset.aba`; chamar `iniciarSorteio()`), `css/style.css`
- Create: `js/admin-sorteio.js`

**Interfaces:**
- Consumes: Task 2/3; `sb`, `aviso`, `esc`, `$` de `admin.js` (globais); `campanhasCache` para a lista de campanhas.
- Produces: `iniciarSorteio()`; estado `rodadaAtual` (`{id, campanha, letra, arquivo_nome}` ou null); `lerTodos(consulta) -> Promise<row[]>` (pagina `.range(i, i+999)` até vir < 1000); `carregarRodadaAberta()`.

Tela:
- Sem rodada aberta: campos Campanha (select com nomes únicos de `campanhas`), Letra (preenchida por `sugerirLetra`, `maxlength=2`, maiúsculas), Arquivo `.xlsx/.xls`. Ao escolher arquivo: `lerAbas` → `classificarAbas` → `processarCupons` por tipo → prévia (tabela resumo por tipo/categoria com participantes e cupons; lista de erros "Linha N (aba X): motivo"). Botão **Gerar números da sorte (N cupons)**.
- Gerar: valida `letraValida`; insere `rodadas` (erro de índice único → "Já existe uma rodada aberta com a letra X."); `usados` = `lerTodos(numeros_sorte.select('codigo').like('codigo', letra+'-%'))`; `gerarNumeros`; insere em lotes de 1000 com barra "Gravando 3.000 de 12.400…"; se um lote falhar → aviso "A gravação parou no meio. Clique em Excluir rodada e tente de novo." e mostra a rodada.
- Com rodada aberta (pode haver mais de uma; listar e escolher): totais por tipo/categoria (contagem via `lerTodos`), botões **Baixar Excel completo** (`linhasExcelCompleto` + `XLSX.writeFile`, nome `numeros-<CAMPANHA>-<letra>.xlsx`) e **Excluir rodada** (confirm; `delete rodadas` — só se não houver resultados confirmados, senão avisa "Já há ganhadores confirmados; use Encerrar rodada.").

- [ ] **Step 1:** HTML + troca de abas + CSS no estilo da aba Ganhadores (`painel-filtros`, `tabela`, `btn btn-navy`).
- [ ] **Step 2:** Implementar fluxo acima.
- [ ] **Step 3:** `npm test` → continua passando.
- [ ] **Step 4: Verificação manual** (servidor local `npx serve` ou Live Server, com SQL 08 rodado): planilha de exemplo gerada com 2 abas (≈1.500 cupons, para passar de 1000) → prévia correta → gerar → contagem no painel = total de cupons; Excel completo tem todas as linhas; excluir rodada apaga tudo. Simular falha (desligar rede no meio) → mensagem e excluir funciona. Agente `conferente-visual` no admin.
- [ ] **Step 5:** Commit `Painel: aba Sorteio gera e guarda numeros da sorte`.

### Task 5: Painel — sortear, resultado, confirmar e encerrar rodada

**Files:**
- Modify: `js/admin-sorteio.js`, `admin.html` (CDNs `html-to-image@1.11.11` e `canvas-confetti@1.9.3` via jsdelivr; card oculto `#s-card`), `css/style.css`

**Interfaces:**
- Consumes: `sortear`, `mascararCpfMeio`, `linhasExcelGanhadores`, `lerTodos`, `rodadaAtual`; `lerValor` de util.
- Produces: tabela `resultados_sorteio` preenchida; chamada `sb.rpc('admin_encerrar_rodada', { alvo, data: hojeISO() })`.

Fluxo:
- Parâmetros: Tipo (só os tipos presentes na rodada), Categoria (Todas + presentes), Quantidade (1–100), prêmios por posição (N inputs gerados ao mudar quantidade; botão "Usar o 1º prêmio em todas").
- **Sortear agora**: pool = `lerTodos(numeros_sorte da rodada/tipo[/categoria])` menos códigos já em `resultados_sorteio` da rodada; `sortear`; somar às posições o número de ganhadores já confirmados no mesmo tipo+categoria (2º sorteio da G depois de 3 confirmados começa em 4º); animação ~2,5 s ("Sorteando números…" com códigos trocando); confete; lista (posição, nome/razão social, loja, categoria, CPF `mascararCpfMeio` ou CNPJ formatado, código, prêmio).
- Ações: **Baixar imagem** (`htmlToImage.toPng(#s-card)`, 1080 px de largura, fundo navy do portal, título "Resultado oficial", campanha, tipo, categoria, data; CPF mascarado), **Excel dos ganhadores**, **Sortear de novo** (descarta), **Confirmar este resultado** (insere em `resultados_sorteio` com `premio` e `valor = lerValor(premio)`; recarrega lista de confirmados).
- Lista "Já confirmados nesta rodada" (por tipo/categoria).
- **Encerrar rodada**: confirm com texto exato `Os X números não sorteados serão apagados e os ganhadores confirmados serão publicados. Isso não pode ser desfeito.` → rpc → aviso `N ganhador(es) publicados. Eles já aparecem na aba Ganhadores.` → recarrega envios (`carregarEnvios()`) e volta para "nova rodada". Sem confirmados → botão desabilitado com dica.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** `npm test` → passa.
- [ ] **Step 3: Verificação manual:** na rodada de teste, sortear 3 da G, conferir que os 3 códigos existem no Excel completo; confirmar; sortear 2 da G de novo → nenhum dos 3 primeiros sai; baixar imagem (abrir PNG); encerrar → aba Ganhadores mostra envio com 5 prêmios e posições 1–5; `numeros_sorte` da rodada vazio. Agente `conferente-visual` no PNG e na tela.
- [ ] **Step 4:** Commit `Painel: sorteio, confirmacao e encerramento da rodada`.

### Task 6: Minha área — "Meus números da sorte"

**Files:**
- Modify: `area.html` (seção `<section class="pf-numeros" id="numeros" hidden>` entre `#premios` e `#ativas`; função `mostrarNumeros()` chamada junto de `mostrarPremios()` quando aprovado), `css/style.css`

**Interfaces:**
- Consumes: `sb.rpc('meus_numeros')` → `[{campanha, tipo, codigos[]}]`.

- [ ] **Step 1:** Implementar: se lista vazia, seção fica escondida. Cada item é `<details>` com `<summary>` "**PRINCIPIA** · Equipes — 337 números da sorte" e, aberto, grade de códigos (`esc`). Título "Meus números da sorte" e linha "Cada número é um cupom. Boa sorte! 🍀". Pendente: mensagem existente passa a dizer "…seus prêmios e números da sorte aparecem aqui."
- [ ] **Step 2: Verificação manual:** com rodada de teste aberta, logar como balconista aprovado cujo CPF está na planilha → vê o total e abre a lista; conta pendente → não vê; loja aprovada → vê só os de Lojas. `conferente-visual` celular e computador.
- [ ] **Step 3:** Commit `Minha area: meus numeros da sorte`.

### Task 7: Publicação

- [ ] **Step 1:** Trocar `?v=` para `20261214a` em todos os `.html` (`grep -rl "v=20261210a" *.html`); conferir com grep que não sobrou o antigo.
- [ ] **Step 2:** Agente `revisor-seguranca-supabase` no SQL 08, `admin-sorteio.js` e `area.html`; corrigir achados graves.
- [ ] **Step 3:** Dono roda `supabase/08-sorteio.sql` no SQL Editor (guiar clique a clique).
- [ ] **Step 4:** Commit e `git push` (só com ok do dono).
- [ ] **Step 5:** Agente `verificador-portal-no-ar`; dono testa com a planilha real.
