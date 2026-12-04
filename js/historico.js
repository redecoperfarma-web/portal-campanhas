// Histórico de campanhas: dados + montagem da página historico.html
// Para incluir uma campanha nova, acrescente uma linha em CAMPANHAS (logo em img/industrias/).
const CAMPANHAS = [
  { industria: 'Baston',     logo: 'baston',    inicio: '2025-06', fim: '2025-08', periodo: 'Jun a Ago 2025', premio: 15000 },
  { industria: 'ISDIN',      logo: 'isdin',     inicio: '2025-10', fim: '2025-12', periodo: 'Out a Dez 2025', premio: 2400 },
  { industria: 'SC Johnson', logo: 'scjohnson', inicio: '2025-10', fim: '2025-12', periodo: 'Out a Dez 2025', premio: 2400 },
  { industria: 'Dahuer',     logo: 'dahuer',    inicio: '2025-10', fim: '2025-12', periodo: 'Out a Dez 2025', premio: 15000, fundo: '#002d93' },
  { industria: 'Amakha Paris', logo: 'amakha',  inicio: '2025-10', fim: '2025-12', periodo: 'Out a Dez 2025', premio: null, premioTexto: 'TVs Smart 43"', premioNota: 'para equipe e loja' },
  { industria: 'Eurofarma',  logo: 'eurofarma', inicio: '2025-10', fim: '2025-12', periodo: 'Out a Dez 2025', premio: 2250 },
  { industria: 'Eurofarma',  logo: 'eurofarma', inicio: '2026-03', fim: '2026-05', periodo: 'Mar a Mai 2026', premio: 15000 }
];

function resumo(lista) {
  return {
    campanhas: lista.length,
    industrias: new Set(lista.map(c => c.industria)).size,
    dinheiro: lista.reduce((s, c) => s + (c.premio || 0), 0)
  };
}

function agrupar(lista) {
  const mapa = new Map();
  for (const c of lista) {
    if (!mapa.has(c.inicio)) mapa.set(c.inicio, { chave: c.inicio, periodo: c.periodo, ano: c.inicio.slice(0, 4), itens: [] });
    mapa.get(c.inicio).itens.push(c);
  }
  return [...mapa.values()].sort((a, b) => b.chave.localeCompare(a.chave));
}

const anos = lista => [...new Set(lista.map(c => c.inicio.slice(0, 4)))].sort().reverse();
const reais = n => 'R$ ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

if (typeof module !== 'undefined') module.exports = { CAMPANHAS, resumo, agrupar, anos, reais };

if (typeof document !== 'undefined') (() => {
  const $ = s => document.querySelector(s);
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const logo = c => `img/industrias/${c.logo}.webp`;
  const hoje = new Date().toISOString().slice(0, 7);

  /* ---------- Contadores ---------- */
  const r = resumo(CAMPANHAS);
  const alvos = { campanhas: r.campanhas, industrias: r.industrias, dinheiro: Math.floor(r.dinheiro / 1000) };
  document.querySelectorAll('[data-conta]').forEach(el => { el.dataset.alvo = alvos[el.dataset.conta]; el.textContent = reduz ? el.dataset.alvo : '0'; });
  function contar(el) {
    const alvo = +el.dataset.alvo, t0 = performance.now(), dur = 1400;
    const passo = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(alvo * e);
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  /* ---------- Indústrias parceiras ---------- */
  const porIndustria = new Map();
  CAMPANHAS.forEach(c => porIndustria.set(c.industria, [...(porIndustria.get(c.industria) || []), c]));
  $('#ind-grade').innerHTML = [...porIndustria].map(([nome, cs], i) => `
    <li class="ind rev" style="--d:${(i * .07).toFixed(2)}s">
      <div class="ind-logo"${cs[0].fundo ? ` style="background:${cs[0].fundo}"` : ''}><img src="${logo(cs[0])}" alt="${nome}" loading="lazy"></div>
      <b>${nome}</b>
      <span>${cs.length} ${cs.length > 1 ? 'campanhas' : 'campanha'}</span>
    </li>`).join('');

  /* ---------- Linha do tempo ---------- */
  const linha = $('#linha'), filtros = $('#h-filtros');
  filtros.innerHTML = ['Todas', ...anos(CAMPANHAS)].map((a, i) => `<button type="button" class="${i ? '' : 'on'}" data-ano="${a}">${a}</button>`).join('');
  function montar(ano) {
    const lista = ano === 'Todas' ? CAMPANHAS : CAMPANHAS.filter(c => c.inicio.startsWith(ano));
    linha.innerHTML = agrupar(lista).map(g => `
      <li class="h-grupo">
        <div class="h-marca rev"><span class="h-ponto"></span><span class="h-periodo">${g.periodo}</span><small>${g.itens.length} ${g.itens.length > 1 ? 'campanhas' : 'campanha'}</small></div>
        <div class="h-cards">${g.itens.map((c, i) => `
          <article class="h-card rev" style="--d:${(i * .08).toFixed(2)}s">
            <div class="h-logo"${c.fundo ? ` style="background:${c.fundo}"` : ''}><img src="${logo(c)}" alt="${c.industria}" loading="lazy"></div>
            <div class="h-info">
              <span class="h-status ${c.fim >= hoje ? 'ativa' : ''}">${c.fim >= hoje ? 'Em andamento' : 'Encerrada'}</span>
              <h3>${c.industria}</h3>
              <p class="h-premio">${c.premio ? `<b>${reais(c.premio)}</b><small>em prêmios</small>` : `<b class="txt">${c.premioTexto}</b><small>${c.premioNota || 'em prêmios'}</small>`}</p>
            </div>
          </article>`).join('')}
        </div>
      </li>`).join('');
    observar();
  }
  filtros.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    filtros.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    montar(b.dataset.ano); progresso();
  };

  /* ---------- Revelar ao rolar ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('on');
    if (e.target.dataset.alvo && !reduz) contar(e.target);
    io.unobserve(e.target);
  }), { threshold: .15 });
  function observar() { document.querySelectorAll('.rev:not(.on), [data-alvo]').forEach(el => io.observe(el)); }

  /* Linha que "se preenche" conforme a rolagem */
  function progresso() {
    const box = linha.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (innerHeight * .6 - box.top) / box.height));
    linha.style.setProperty('--prog', p.toFixed(3));
  }
  addEventListener('scroll', progresso, { passive: true });
  addEventListener('resize', progresso);

  /* ---------- Confete no topo ---------- */
  if (!reduz) {
    const cores = ['#ffc20e', '#8fe3f0', '#ff8a3d', '#ffffff', '#2d8cff'];
    $('#confete').innerHTML = Array.from({ length: 22 }, (_, i) =>
      `<i style="left:${(i * 4.6 + Math.random() * 3).toFixed(1)}%;background:${cores[i % cores.length]};animation-delay:${(Math.random() * 6).toFixed(2)}s;animation-duration:${(6 + Math.random() * 5).toFixed(2)}s"></i>`).join('');
  }

  /* Mascote: bate palmas ao clicar */
  const masc = $('#h-mascote');
  if (masc) masc.onclick = () => { masc.classList.remove('festa'); void masc.offsetWidth; masc.classList.add('festa'); };

  montar('Todas');
  progresso();
})();
