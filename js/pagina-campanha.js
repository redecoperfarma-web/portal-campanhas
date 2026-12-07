// Página de uma campanha: campanha.html?id=<id>. Dados editados no Painel do administrador › Campanhas.
// Depende de: config.js, util.js, campanhas.js
(async () => {
  const $ = id => document.getElementById(id);
  const estado = $('estado');
  const id = new URLSearchParams(location.search).get('id');
  let c;
  try { c = await window.carregarCampanha(id); }
  catch { estado.textContent = 'Não foi possível carregar a campanha agora. Atualize a página em instantes.'; return; }
  if (!c) { estado.innerHTML = 'Campanha não encontrada. Ela pode ter sido encerrada. <a href="index.html#campanhas">Ver campanhas ativas</a>'; return; }

  const https = u => /^https:\/\//i.test(u || '') ? u : null;
  const lista = (el, itens) => { el.replaceChildren(...itens.map(t => Object.assign(document.createElement('li'), { textContent: t }))); };

  document.title = c.nome + ' — Campanhas Coper';
  const tipoTxt = c.tipo === 'Lojas' ? 'Campanha para lojas' : c.tipo === 'Equipes' ? 'Campanha para equipes' : 'Campanha';
  $('cp-tipo').textContent = c.encerrada ? tipoTxt + ' · Encerrada' : tipoTxt;
  if (c.encerrada) $('cp-tipo').classList.add('encerrada');
  $('cp-nome').textContent = c.nome;
  $('cp-periodo').textContent = c.periodo;
  if (c.tipo) $('cp-quem').textContent = c.tipo === 'Lojas' ? 'Lojas da Rede (ganhador por CNPJ)' : 'Equipes de balcão (ganhador por CPF)';
  else $('cp-quem').parentElement.hidden = true;
  const img = https(c.imagem_url) || https(c.logo_url);
  if (img) $('cp-capa').style.backgroundImage = `url("${img.replace(/[\s"'()\\]/g, x => '%' + x.charCodeAt(0).toString(16).padStart(2, '0'))}")`;
  if (!https(c.imagem_url) && img) Object.assign($('cp-capa').style, { backgroundSize: '70% auto', backgroundColor: /^#[0-9a-f]{3,8}$/i.test(c.logo_fundo || '') ? c.logo_fundo : '#fff' });
  $('cp-capa').setAttribute('aria-label', 'Arte da campanha ' + c.nome);
  if (c.descricao?.trim()) { $('cp-desc').textContent = c.descricao.trim(); $('cp-desc').hidden = false; }
  const link = https(c.link);
  if (link) $('cp-link').href = link; else { $('cp-link').hidden = true; document.querySelector('.cp-doc-nota').hidden = true; }

  const premios = linhas(c.premiacao), como = linhas(c.como_participar);
  if (premios.length) { lista($('cp-premios'), premios); $('bl-premios').hidden = false; }
  if (como.length) { lista($('cp-como'), como); $('bl-como').hidden = false; }

  estado.hidden = true;
  $('campanha').hidden = false;
})();
