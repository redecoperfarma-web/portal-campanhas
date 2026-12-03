# Topo com o mascote — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trocar a bola amarela do topo pelo mascote Coperfarma, que troca de pose conforme a ação; trocar os emojis por ícones de linha; fazer a onda terminar em branco.

**Architecture:** a regra de qual pose mostrar fica numa função pura em `js/mascote.js` (testada com `node --test`). O mesmo arquivo, no navegador, liga a função aos botões e ao clique e faz o cross-fade entre duas `<img>` sobrepostas. As poses são WebP gerados uma vez por um script Python a partir de `../mascote/*.png`.

**Tech Stack:** HTML/CSS/JS estático (GitHub Pages), `node --test`, Python + Pillow (só para gerar as imagens).

**Spec:** `docs/superpowers/specs/2026-12-03-hero-mascote-design.md`

## Global Constraints

- Mantém cores, fontes, fundo azul, card "Em destaque", textos e botões do topo.
- Poses em `img/mascote/<nome>.webp`, até ~1000 px de altura; só `apontando` carrega de imediato.
- Mascote decorativo: `alt=""`; o botão que o envolve tem `aria-label="Mascote Coperfarma: clique para ele aplaudir"`.
- `prefers-reduced-motion: reduce` → pose fixa `apontando`, sem flutuar, sem ciclo, sem seguir o mouse.
- Celular (≤ 960 px): mascote menor, abaixo do texto; não segue o mouse; toque → aplaude.
- Ao mudar CSS ou JS, trocar `?v=` em todos os `.html` para `20261203f`.

## Review Focus

- Mouse sai do botão → volta ao ciclo de repouso (não fica preso na pose do botão). Teste: `poseParaAcao('repouso')` + teste de `proximaPoseRepouso`.
- Clique durante uma troca → a pose `aplaudindo` vence e, após ~1,8 s, o ciclo retoma.
- Imagem de pose que falha ao carregar → continua mostrando a pose atual (não mostra ícone quebrado). Conferido no navegador.
- Teclado: foco por Tab nos botões muda a pose igual ao mouse; o mascote é alcançável por Tab e Enter aplaude.
- Card "Em destaque" não cobre o rosto do mascote em 1440, 1280, 1024 e 390 px.

---

### Task 1: Poses do mascote em WebP

**Files:**
- Create: `scripts/gerar-mascote.py`
- Create: `img/mascote/{apontando,joinha,acenando,aplaudindo,bracos-cruzados,relogio}.webp`

**Interfaces:**
- Produces: os 6 arquivos acima; nomes = chaves de pose usadas na Task 2.

- [ ] **Step 1:** Escrever `scripts/gerar-mascote.py`: lê de `../mascote/`, recorta cada pose, corta a transparência em volta (`getchannel('A').getbbox()`), reduz para altura máx. 1000 px e salva WebP (`quality=82`, com alfa). Recortes:
  - `apontando` ← `avatar coper5.png` (inteira)
  - `relogio` ← `avatar coper3.png` (inteira)
  - `bracos-cruzados` ← `avatar coper2.png`, metade esquerda (x < 740)
  - `acenando` ← `avatar coper2.png`, metade direita (x ≥ 740)
  - `aplaudindo` ← `avatar coper4.png`, metade esquerda (x < 760)
  - `joinha` ← `avatar coper4.png`, metade direita (x ≥ 760)
- [ ] **Step 2:** Rodar `python scripts/gerar-mascote.py`. Esperado: 6 arquivos, cada um < 200 KB. Abrir cada um (Read) e conferir que há uma pessoa inteira, sem pedaço da outra pose.
- [ ] **Step 3:** Commit `feat: poses do mascote em WebP`.

### Task 2: Regra das poses (função pura, com teste)

**Files:**
- Create: `js/mascote.js`
- Test: `tests/mascote.test.js`

**Interfaces:**
- Produces:
  - `POSES_REPOUSO: string[]` = `['apontando', 'bracos-cruzados', 'relogio', 'acenando', 'joinha']`
  - `poseParaAcao(acao: 'explorar'|'balconista'|'loja'|'clique'|'repouso'): string|null` → `'apontando'|'joinha'|'acenando'|'aplaudindo'|null` (`null` = seguir o ciclo)
  - `proximaPoseRepouso(atual: string): string` → próxima de `POSES_REPOUSO`, dando a volta; se `atual` não estiver na lista, devolve `POSES_REPOUSO[0]`
  - Exporta via `if (typeof module !== 'undefined') module.exports = {...}`, como `js/util.js`.

- [ ] **Step 1: Teste que falha** em `tests/mascote.test.js`:
```js
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../js/mascote.js');

test('cada ação tem a sua pose', () => {
  assert.equal(m.poseParaAcao('explorar'), 'apontando');
  assert.equal(m.poseParaAcao('balconista'), 'joinha');
  assert.equal(m.poseParaAcao('loja'), 'acenando');
  assert.equal(m.poseParaAcao('clique'), 'aplaudindo');
  assert.equal(m.poseParaAcao('repouso'), null);
  assert.equal(m.poseParaAcao('qualquer'), null);
});

test('ciclo de repouso dá a volta e se recupera', () => {
  assert.equal(m.proximaPoseRepouso('apontando'), 'bracos-cruzados');
  assert.equal(m.proximaPoseRepouso('joinha'), 'apontando');
  assert.equal(m.proximaPoseRepouso('aplaudindo'), 'apontando');
});
```
- [ ] **Step 2:** `npm test` → FALHA (`Cannot find module '../js/mascote.js'`).
- [ ] **Step 3:** Implementar as três exportações acima no topo de `js/mascote.js`.
- [ ] **Step 4:** `npm test` → 21 testes passando.
- [ ] **Step 5:** Commit `feat: regra das poses do mascote`.

### Task 3: Mascote no topo, ícones e onda branca

**Files:**
- Modify: `index.html` (hero: linhas ~33–57; scripts no fim)
- Modify: `css/style.css` (bloco "Hero" e responsivo)
- Modify: `js/mascote.js` (parte do navegador, abaixo das funções puras)
- Modify: todos os `.html` (`?v=20261203f`)

**Interfaces:**
- Consumes: `poseParaAcao`, `proximaPoseRepouso` (Task 2); `img/mascote/*.webp` (Task 1).
- Produces (marcação): `<button class="mascote" id="mascote" aria-label="…"><img class="pose on" alt="" src="img/mascote/apontando.webp"><img class="pose" alt=""></button>` dentro do `.container` do hero, no lugar visual da `.sol`; os 3 botões do hero recebem `data-mascote="explorar|balconista|loja"`.

- [ ] **Step 1: HTML.** Remover `<div class="sol" …>`. Inserir o botão `.mascote` à direita, com o card `#destaque` sobrepondo o canto inferior esquerdo dele. Trocar os spans de emoji de `.avatares` por 3 SVGs de linha (`viewBox="0 0 24 24"`, `stroke-width="1.5"`, `width/height="20"`): loja (mesmo desenho do ícone "rede" da seção proposta), equipe (duas pessoas) e prêmio (mesmo desenho do ícone "premios"). Mudar o `fill` do último `<path>` de `.ondas` de `#f3f8fc` para `#fff`. Incluir `<script src="js/mascote.js?v=20261203f"></script>` antes de `main.js`.
- [ ] **Step 2: CSS.** `.mascote`: sem borda e sem fundo, `cursor: pointer`, altura ~520 px no desktop; `.pose` em `position:absolute; bottom:0`, `opacity:0; transition: opacity .35s`; `.pose.on {opacity:1}`; animação `flutuar` (já existe) no `.mascote` com 6 s; foco visível (`outline` aqua). `.avatares span` vira círculo branco translúcido com o SVG em navy. Em ≤ 960 px: mascote com ~300 px de altura, centralizado abaixo do texto, card ao lado ou abaixo sem cobrir o rosto. Em `prefers-reduced-motion`, nada flutua (a regra global já cobre animação).
- [ ] **Step 3: JS do navegador** (em `js/mascote.js`, só roda se `document` existe): `mostrar(pose)` troca a imagem oculta para `img/mascote/${pose}.webp` e, no `onload`, inverte `.on` (cross-fade); se der `onerror`, mantém a atual. Ciclo: `setInterval` de 6000 ms chama `mostrar(proximaPoseRepouso(atual))` quando não há ação ativa. `mouseenter`/`focus` nos `[data-mascote]` → `mostrar(poseParaAcao(...))` e pausa o ciclo; `mouseleave`/`blur` → retoma. Clique no `.mascote` → `aplaudindo` por 1800 ms e retoma. Com `pointer:fine` e sem reduced-motion, `mousemove` no hero desloca o mascote até ±12 px. Com `prefers-reduced-motion`, não liga ciclo nem mousemove. Pré-carrega as outras 5 poses após `load`.
- [ ] **Step 4:** `npm test` → 21 passando. Gerar uma cópia do hero com `conferir.py site` (como `so_secao.py` do scratchpad, tirando a classe `rev`) e abrir as capturas em 1440, 1280, 1024 e 390 px: mascote inteiro, card sem cobrir o rosto, ícones nítidos, sem faixa clara abaixo da onda.
- [ ] **Step 5:** Commit `feat: mascote interativo no topo, ícones de linha e onda branca`.

### Task 4: Publicar e conferir ao vivo

- [ ] **Step 1:** `git push origin main`.
- [ ] **Step 2:** Esperar o GitHub Pages servir `style.css?v=20261203f` e `js/mascote.js?v=20261203f`; baixar os arquivos publicados e capturar o hero com eles (como `ao_vivo2.py`). Abrir as capturas.
- [ ] **Step 3:** Atualizar a memória do projeto se algo novo e não óbvio surgiu.
