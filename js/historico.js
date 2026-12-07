// Histórico de campanhas: as campanhas ENCERRADAS da tabela "campanhas" (Painel do administrador › Campanhas).
// Para incluir uma campanha: no painel, "Encerrar" uma campanha ativa ou adicionar uma "Já encerrada".
// Depende de: config.js (no navegador)

// Linha do banco -> item do histórico
function doBanco(c) {
  const ehLogo = !!c.logo_url;
  return {
    industria: c.nome, inicio: String(c.inicio || '').slice(0, 7), fim: String(c.fim || '').slice(0, 7), periodo: c.periodo,
    premio: c.premio_total != null ? Number(c.premio_total) : null, premioTexto: c.premio_texto || null,
    logo: c.logo_url || c.imagem_url || null, ehLogo,
    fundo: /^#[0-9a-f]{3,8}$/i.test(c.logo_fundo || '') ? c.logo_fundo : null, tipo: c.tipo || null
  };
}

async function carregarHistorico() {
  const r = await fetch(window.SUPABASE_URL + '/rest/v1/campanhas?select=nome,tipo,periodo,inicio,fim,premio_total,premio_texto,logo_url,logo_fundo,imagem_url' +
    '&encerrada=is.true&order=inicio.desc', { headers: { apikey: window.SUPABASE_ANON_KEY } });
  if (!r.ok) throw new Error('historico: ' + r.status);
  return (await r.json()).map(doBanco);
}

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

if (typeof module !== 'undefined') module.exports = { doBanco, resumo, agrupar, anos, reais };

if (typeof document !== 'undefined') (async () => {
  const $ = s => document.querySelector(s);
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = t => String(t ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  const fundo = c => c.fundo ? ` style="background:${c.fundo}"` : '';
  const img = c => c.logo ? `<img src="${esc(c.logo)}" alt="${esc(c.industria)}" loading="lazy">` : `<b class="sem-logo">${esc(c.industria)}</b>`;
  let CAMPANHAS = [];
  try { CAMPANHAS = await carregarHistorico(); }
  catch { $('#linha').innerHTML = '<li class="h-vazio">Não foi possível carregar o histórico agora. Atualize a página em instantes.</li>'; return; }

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
      <div class="ind-logo${cs.find(c => c.ehLogo) ? '' : ' capa'}"${fundo(cs.find(c => c.ehLogo) || cs[0])}>${img(cs.find(c => c.ehLogo) || cs[0])}</div>
      <b>${esc(nome)}</b>
      <span>${cs.length} ${cs.length > 1 ? 'campanhas' : 'campanha'}</span>
    </li>`).join('');

  /* ---------- Linha do tempo ---------- */
  const linha = $('#linha'), filtros = $('#h-filtros');
  filtros.innerHTML = ['Todas', ...anos(CAMPANHAS)].map((a, i) => `<button type="button" class="${i ? '' : 'on'}" data-ano="${a}">${a}</button>`).join('');
  function montar(ano) {
    const lista = ano === 'Todas' ? CAMPANHAS : CAMPANHAS.filter(c => c.inicio.startsWith(ano));
    linha.innerHTML = agrupar(lista).map(g => `
      <li class="h-grupo">
        <div class="h-marca rev"><span class="h-ponto"></span><span class="h-periodo">${esc(g.periodo)}</span><small>${g.itens.length} ${g.itens.length > 1 ? 'campanhas' : 'campanha'}</small></div>
        <div class="h-cards">${g.itens.map((c, i) => `
          <article class="h-card rev" style="--d:${(i * .08).toFixed(2)}s">
            <div class="h-logo${c.ehLogo ? '' : ' capa'}"${fundo(c)}>${img(c)}</div>
            <div class="h-info">
              <span class="h-status">Encerrada${c.tipo ? ' · ' + esc(c.tipo) : ''}</span>
              <h3>${esc(c.industria)}</h3>
              ${c.premio ? `<p class="h-premio"><b>${reais(c.premio)}</b><small>em prêmios</small></p>` : c.premioTexto ? `<p class="h-premio"><b class="txt">${esc(c.premioTexto)}</b><small>em prêmios</small></p>` : ''}
            </div>
          </article>`).join('')}
        </div>
      </li>`).join('') || '<li class="h-vazio">Nenhuma campanha encerrada ainda.</li>';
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
