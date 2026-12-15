// Painel › aba Sorteio: planilha de cupons -> números da sorte -> sorteio -> encerrar rodada.
// Depende de: supabase-js, xlsx, html-to-image, canvas-confetti, util.js, sorteio.js e (em tempo de uso) admin.js ($, esc, aviso, carregarEnvios).
// Carregado ANTES de admin.js: só define funções; quem chama iniciarSorteio() é o iniciarAdmin().

let sPrevia = null;         // { participantes, erros, arquivo } da planilha escolhida
let rodadaAtual = null;     // rodada aberta selecionada
let numerosRodada = [];     // todos os números da rodada selecionada
let confirmados = [];       // resultados_sorteio da rodada selecionada
let ultimoSorteio = null;   // { tipo, categoria, ganhadores[] } — ainda não confirmado

const LOTE = 1000;
const hojeLocal = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const milhar = n => Number(n).toLocaleString('pt-BR');
const docDe = n => n.tipo === 'Equipes' ? mascararCpfPublico(n.cpf) : fmtCnpj(n.cnpj);
const quemDe = n => n.tipo === 'Equipes' ? (n.nome || '—') : (n.razao_social || '—');
const nomeArquivo = t => normalizarTexto(t).replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

// PostgREST devolve no máximo 1000 linhas por vez: busca de 1000 em 1000
async function lerTodos(montarConsulta) {
  const todos = [];
  for (let i = 0; ; i += LOTE) {
    const { data, error } = await montarConsulta().range(i, i + LOTE - 1);
    if (error) throw error;
    todos.push(...data);
    if (data.length < LOTE) return todos;
  }
}

// ------------------------------------------------------------ início
async function iniciarSorteio() {
  $('s-campanha').addEventListener('change', () => { $('s-letra').value = sugerirLetra($('s-campanha').value); atualizarBotaoGerar(); });
  $('s-letra').addEventListener('input', () => { $('s-letra').value = $('s-letra').value.toUpperCase().replace(/[^A-Z]/g, ''); atualizarBotaoGerar(); });
  $('s-arquivo').addEventListener('change', escolherPlanilhaCupons);
  $('s-gerar').addEventListener('click', gerarRodada);
  $('s-rodadas').addEventListener('click', e => {
    const x = e.target.closest('button[data-excluir]');
    if (x) return excluirRodada(x.dataset.excluir, x.dataset.nome);
    const b = e.target.closest('button[data-id]'); if (b) abrirRodada(b.dataset.id);
  });
  $('s-excel-completo').addEventListener('click', baixarExcelCompleto);
  $('s-excluir').addEventListener('click', () => { if (rodadaAtual) excluirRodada(rodadaAtual.id, `${rodadaAtual.campanha} (letra ${rodadaAtual.letra})`); });
  $('s-tipo').addEventListener('change', () => { montarCategorias(); atualizarConcorrendo(); });
  $('s-categoria').addEventListener('change', () => { montarPremios(); atualizarConcorrendo(); });
  $('s-qtd').addEventListener('input', montarPremios);
  $('s-copiar').addEventListener('click', () => {
    const ins = [...$('s-premios').querySelectorAll('input')];
    if (ins[0]) ins.forEach(i => { i.value = ins[0].value; });
  });
  $('s-sortear').addEventListener('click', sortearAgora);
  $('s-resultado').addEventListener('click', acaoResultado);
  $('s-encerrar').addEventListener('click', encerrarRodada);

  const { data } = await sb.from('campanhas').select('nome').eq('encerrada', false).order('nome');
  const nomes = [...new Set((data || []).map(c => c.nome.trim().toUpperCase()))];
  $('s-campanha').innerHTML = '<option value="">Escolha…</option>' + nomes.map(n => `<option>${esc(n)}</option>`).join('');
  carregarRodadas();
}

// ------------------------------------------------------------ nova rodada
async function escolherPlanilhaCupons() {
  const file = $('s-arquivo').files[0];
  sPrevia = null; $('s-previa').innerHTML = '';
  if (!file) return atualizarBotaoGerar();
  let abas;
  try { abas = lerAbas(XLSX, await file.arrayBuffer()); }
  catch { aviso('erro', 'Não consegui ler o arquivo. Ele é mesmo .xlsx ou .xls?'); return atualizarBotaoGerar(); }
  const porTipo = classificarAbas(abas);
  if (!porTipo.Equipes && !porTipo.Lojas) {
    aviso('erro', 'Não encontrei as abas de cupons. A planilha precisa ter a aba COLABORADOR (com CPF) e/ou a aba CNPJ, com a coluna CUPONS.');
    return atualizarBotaoGerar();
  }
  const participantes = [], erros = [];
  for (const tipo of ['Equipes', 'Lojas']) {
    if (!porTipo[tipo]) continue;
    const r = processarCupons(porTipo[tipo], tipo);
    participantes.push(...r.participantes);
    erros.push(...r.erros.map(e => ({ ...e, aba: tipo === 'Equipes' ? 'COLABORADOR' : 'CNPJ' })));
  }
  sPrevia = { participantes, erros, arquivo: file.name };
  const res = resumo(participantes);
  const linhas = Object.entries(res).flatMap(([tipo, cats]) => Object.entries(cats).sort()
    .map(([cat, v]) => `<tr><td>${tipo}</td><td>${esc(cat)}</td><td>${milhar(v.participantes)}</td><td>${milhar(v.cupons)}</td></tr>`));
  const total = participantes.reduce((s, p) => s + p.cupons, 0);
  $('s-previa').innerHTML = `
    <p class="resumo"><b>${milhar(total)}</b> cupons de <b>${milhar(participantes.length)}</b> linha(s) · <b>${erros.length}</b> problema(s)
      ${!porTipo.Equipes ? ' · sem aba de Equipes' : ''}${!porTipo.Lojas ? ' · sem aba de Lojas' : ''}</p>
    ${erros.length ? `<div class="erros-lista">${erros.map(e => `<div>Linha ${e.linha} (aba ${e.aba}): ${esc(e.motivo)}</div>`).join('')}</div>` : ''}
    ${linhas.length ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Tipo</th><th>Categoria</th><th>Participantes</th><th>Cupons</th></tr></thead><tbody>${linhas.join('')}</tbody></table></div>` : ''}`;
  atualizarBotaoGerar();
}

function atualizarBotaoGerar() {
  const total = sPrevia ? sPrevia.participantes.reduce((s, p) => s + p.cupons, 0) : 0;
  $('s-gerar').disabled = !total || !$('s-campanha').value || !letraValida($('s-letra').value);
  $('s-gerar').textContent = total ? `Gerar números da sorte (${milhar(total)} cupons)` : 'Gerar números da sorte';
}

async function gerarRodada() {
  const campanha = $('s-campanha').value, letra = $('s-letra').value;
  if (!sPrevia || !letraValida(letra)) return;
  $('s-gerar').disabled = true;
  const progresso = t => { $('s-progresso').textContent = t; };
  progresso('Preparando…');

  const { data: rodada, error: e1 } = await sb.from('rodadas').insert({ campanha, letra, arquivo_nome: sPrevia.arquivo, situacao: 'gravando' }).select().single();
  if (e1) {
    progresso(''); atualizarBotaoGerar();
    return aviso('erro', e1.code === '23505' ? `Já existe uma rodada aberta com a letra ${letra}. Encerre-a ou use outra letra.` : 'Não foi possível criar a rodada: ' + e1.message);
  }

  let numeros;
  try {
    // não repetir números desta letra que ainda existem nem os que já foram premiados em rodadas passadas
    const usados = await lerTodos(() => sb.from('numeros_sorte').select('codigo').like('codigo', letra + '-%').order('codigo'));
    const premiados = await lerTodos(() => sb.from('premios').select('numero_sorte').like('numero_sorte', letra + '-%').order('numero_sorte'));
    numeros = gerarNumeros(sPrevia.participantes, letra, new Set([...usados.map(u => u.codigo), ...premiados.map(p => p.numero_sorte)]));
  } catch (err) {
    await sb.from('rodadas').delete().eq('id', rodada.id);
    progresso(''); atualizarBotaoGerar();
    return aviso('erro', err.message || 'Não foi possível gerar os números.');
  }

  for (let i = 0; i < numeros.length; i += LOTE) {
    progresso(`Gravando ${milhar(Math.min(i + LOTE, numeros.length))} de ${milhar(numeros.length)}…`);
    const { error } = await sb.from('numeros_sorte').insert(numeros.slice(i, i + LOTE).map(n => ({ ...n, rodada_id: rodada.id })));
    if (error) {
      progresso('');
      aviso('erro', `A gravação parou no meio (${milhar(i)} de ${milhar(numeros.length)} gravados). Clique em Excluir planilha e tente de novo.`);
      await carregarRodadas();
      return abrirRodada(rodada.id);
    }
  }
  const { error: e3 } = await sb.from('rodadas').update({ situacao: 'aberta' }).eq('id', rodada.id);
  progresso('');
  if (e3) {
    aviso('erro', 'Os números foram gravados, mas a rodada não foi liberada. Clique em Excluir planilha e tente de novo.');
    await carregarRodadas();
    return abrirRodada(rodada.id);
  }
  aviso('ok', `${milhar(numeros.length)} números da sorte gerados para ${campanha} (letra ${letra}). Os participantes aprovados já podem vê-los em Minha área.`);
  $('s-arquivo').value = ''; sPrevia = null; $('s-previa').innerHTML = ''; atualizarBotaoGerar();
  await carregarRodadas();
  abrirRodada(rodada.id);
}

// ------------------------------------------------------------ rodadas abertas
async function carregarRodadas() {
  const { data, error } = await sb.from('rodadas').select('*').in('situacao', ['gravando', 'aberta']).order('criado_em', { ascending: false });
  if (error) return aviso('erro', 'Erro ao carregar as rodadas: ' + error.message);
  if (!data.length) {
    $('s-rodadas').innerHTML = '<p class="vazio">Nenhuma rodada aberta.</p>';
    rodadaAtual = null; $('s-rodada').hidden = true; return;
  }
  $('s-rodadas').innerHTML = data.map(r => `<div class="s-rodada-item${rodadaAtual && rodadaAtual.id === r.id ? ' on' : ''}" data-rodada="${r.id}">
      <button type="button" class="s-abrir" data-id="${r.id}">
        <b>${esc(r.campanha)}${r.situacao === 'gravando' ? ' <em class="s-incompleta">Incompleta — exclua e gere de novo</em>' : ''}</b><span>Letra ${esc(r.letra)} · ${fmtData(r.criado_em)}${r.arquivo_nome ? ' · ' + esc(r.arquivo_nome) : ''}</span></button>
      <button type="button" class="mini perigo" data-excluir="${r.id}" data-nome="${esc(r.campanha)} (letra ${esc(r.letra)})" title="Apaga a planilha enviada e todos os números gerados">Excluir planilha</button>
    </div>`).join('');
  if (rodadaAtual && !data.some(r => r.id === rodadaAtual.id)) { rodadaAtual = null; $('s-rodada').hidden = true; }
}

async function abrirRodada(id) {
  const { data: r, error } = await sb.from('rodadas').select('*').eq('id', id).single();
  if (error) return aviso('erro', 'Erro ao abrir a rodada: ' + error.message);
  rodadaAtual = r; ultimoSorteio = null; $('s-resultado').innerHTML = '';
  document.querySelectorAll('.s-rodada-item').forEach(b => b.classList.toggle('on', b.dataset.rodada === id));
  $('s-rodada').hidden = false;
  $('s-titulo').textContent = `${r.campanha} · letra ${r.letra}`;
  $('s-sub').textContent = 'Carregando números…';
  try {
    numerosRodada = await lerTodos(() => sb.from('numeros_sorte')
      .select('codigo,tipo,cpf,cnpj,nome,razao_social,categoria,cupons').eq('rodada_id', id).order('codigo'));
    await carregarConfirmados();
  } catch (err) { return aviso('erro', 'Erro ao carregar os números: ' + err.message); }
  mostrarTotais();
  montarTipos();
  const incompleta = r.situacao === 'gravando';
  $('s-sortear').disabled = incompleta;
  if (incompleta) {
    $('s-encerrar').disabled = true;
    $('s-encerrar-dica').textContent = 'Esta rodada ficou incompleta (a gravação dos números parou no meio). Exclua e gere de novo.';
  }
}

function mostrarTotais() {
  const r = rodadaAtual, grupos = new Map();
  for (const n of numerosRodada) {
    const k = n.tipo + '|' + n.categoria;
    const g = grupos.get(k) || { tipo: n.tipo, categoria: n.categoria, numeros: 0, pessoas: new Set() };
    g.numeros++; g.pessoas.add(n.tipo === 'Equipes' ? n.cpf : n.cnpj);
    grupos.set(k, g);
  }
  $('s-sub').textContent = `${milhar(numerosRodada.length)} números da sorte${r.arquivo_nome ? ' · ' + r.arquivo_nome : ''} · criada em ${fmtData(r.criado_em)}`;
  const linhas = [...grupos.values()].sort((a, b) => (a.tipo + a.categoria).localeCompare(b.tipo + b.categoria));
  $('s-totais').innerHTML = linhas.length
    ? '<thead><tr><th>Tipo</th><th>Categoria</th><th>Participantes</th><th>Números</th></tr></thead><tbody>' +
      linhas.map(g => `<tr><td>${g.tipo}</td><td>${esc(g.categoria)}</td><td>${milhar(g.pessoas.size)}</td><td>${milhar(g.numeros)}</td></tr>`).join('') + '</tbody>'
    : '<tr><td class="vazio">Nenhum número gravado nesta rodada.</td></tr>';
}

function baixarExcelCompleto() {
  if (!numerosRodada.length) return aviso('erro', 'Esta rodada não tem números.');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhasExcelCompleto(numerosRodada)), 'Números da sorte');
  XLSX.writeFile(wb, `numeros-${nomeArquivo(rodadaAtual.campanha)}-${rodadaAtual.letra}.xlsx`);
}

// Apaga a planilha enviada (a rodada): todos os números da sorte e os ganhadores ainda não publicados.
// Serve para quando subiu a planilha errada. O que já foi publicado com "Encerrar rodada" não é afetado.
async function excluirRodada(id, nome) {
  const contar = tabela => sb.from(tabela).select('id', { count: 'exact', head: true }).eq('rodada_id', id);
  const [{ count: nNumeros, error: e1 }, { count: nGanhadores, error: e2 }] = await Promise.all([contar('numeros_sorte'), contar('resultados_sorteio')]);
  if (e1 || e2) return aviso('erro', 'Não foi possível conferir a rodada: ' + (e1 || e2).message);
  const texto = `Excluir a planilha ${nome} e os ${milhar(nNumeros || 0)} números da sorte gerados?`
    + (nGanhadores ? `\n\nAtenção: os ${nGanhadores} ganhador(es) já confirmados também serão descartados (nada foi publicado ainda; os sorteios feitos continuam no registro).` : '')
    + '\n\nOs participantes deixam de ver esses números. Depois você pode subir a planilha certa. Isso não pode ser desfeito.';
  if (!confirm(texto)) return;
  const { error } = await sb.from('rodadas').delete().eq('id', id);
  if (error) return aviso('erro', 'Não foi possível excluir: ' + error.message);
  aviso('ok', 'Planilha excluída. Agora você pode subir a planilha certa.');
  if (rodadaAtual && rodadaAtual.id === id) { rodadaAtual = null; numerosRodada = []; confirmados = []; ultimoSorteio = null; $('s-rodada').hidden = true; }
  carregarRodadas();
}

// ------------------------------------------------------------ sortear
const tiposDaRodada = () => [...new Set(numerosRodada.map(n => n.tipo))].sort();
const categoriasDoTipo = tipo => [...new Set(numerosRodada.filter(n => n.tipo === tipo).map(n => n.categoria))].sort();
const jaSorteados = () => new Set(confirmados.map(c => c.codigo));

function montarTipos() {
  $('s-tipo').innerHTML = tiposDaRodada().map(t => `<option>${t}</option>`).join('');
  montarCategorias();
  atualizarConcorrendo();
}
function montarCategorias() {
  $('s-categoria').innerHTML = '<option value="Todas">Todas as categorias</option>' +
    categoriasDoTipo($('s-tipo').value).map(c => `<option>${esc(c)}</option>`).join('');
  montarPremios();
}

// Próxima posição: continua a numeração já confirmada no mesmo tipo + categoria
const posicaoInicial = () => 1 + confirmados.filter(c => c.tipo === $('s-tipo').value && c.categoria === $('s-categoria').value).length;

function montarPremios() {
  const qtd = Math.max(1, Math.min(100, parseInt($('s-qtd').value, 10) || 1));
  const antigos = [...$('s-premios').querySelectorAll('input')].map(i => i.value);
  const inicio = posicaoInicial();
  $('s-premios').innerHTML = Array.from({ length: qtd }, (_, i) =>
    `<label>Prêmio do ${inicio + i}º <input value="${esc(antigos[i] || '')}" placeholder="Ex.: R$ 200,00"></label>`).join('');
}

function poolAtual() {
  const tipo = $('s-tipo').value, cat = $('s-categoria').value, fora = jaSorteados();
  return numerosRodada.filter(n => n.tipo === tipo && (cat === 'Todas' || n.categoria === cat) && !fora.has(n.codigo));
}
function atualizarConcorrendo() {
  $('s-concorrendo').textContent = rodadaAtual ? `${milhar(poolAtual().length)} números concorrendo` : '';
}

async function sortearAgora() {
  const qtd = parseInt($('s-qtd').value, 10);
  if (!(qtd >= 1 && qtd <= 100)) return aviso('erro', 'Informe de 1 a 100 ganhadores.');
  const premios = [...$('s-premios').querySelectorAll('input')].map(i => i.value.trim());
  if (premios.length !== qtd) montarPremios();
  if (premios.length !== qtd || premios.some(p => !p)) return aviso('erro', 'Preencha o prêmio de cada posição.');
  const pool = poolAtual();
  let ganhadores;
  try { ganhadores = sortear(pool, qtd); } catch (err) { return aviso('erro', err.message); }
  const inicio = posicaoInicial();
  ganhadores = ganhadores.map((g, i) => ({ ...g, posicao: inicio + i, premio: premios[i] }));
  ultimoSorteio = null;
  // registra o sorteio ANTES de mostrar (fica guardado mesmo se for descartado com "Sortear de novo")
  const { error: eLog } = await sb.from('sorteios_log').insert({
    rodada_id: rodadaAtual.id, campanha: rodadaAtual.campanha, tipo: $('s-tipo').value, categoria: $('s-categoria').value,
    concorrendo: pool.length, codigos: ganhadores.map(g => g.codigo),
  });
  if (eLog) return aviso('erro', 'Não foi possível registrar o sorteio, então ele não valeu. Tente de novo: ' + eLog.message);
  ultimoSorteio = { tipo: $('s-tipo').value, categoria: $('s-categoria').value, ganhadores };
  $('msg').className = 'msg';

  await suspense(pool);
  mostrarResultado();
  if (typeof confetti === 'function') {
    confetti({ particleCount: 160, spread: 100, origin: { y: .35 }, colors: ['#ffc20e', '#06234a', '#2bd4c4', '#ffffff'] });
  }
}

// ~2,5 s mostrando números trocando na tela
function suspense(pool) {
  const caixa = $('s-suspense'), roleta = $('s-roleta');
  caixa.hidden = false;
  const tique = setInterval(() => { roleta.textContent = pool[inteiroSeguro(pool.length)].codigo; }, 70);
  return new Promise(ok => setTimeout(() => { clearInterval(tique); caixa.hidden = true; ok(); }, 2500));
}

function mostrarResultado() {
  const u = ultimoSorteio;
  const cat = u.categoria === 'Todas' ? 'todas as categorias' : 'categoria ' + u.categoria;
  $('s-resultado').innerHTML = `
    <div class="s-resultado">
      <h3>Resultado · ${u.tipo} · ${esc(cat)} <small>ainda não confirmado</small></h3>
      <ol class="s-ganhadores">${u.ganhadores.map(g => `
        <li><span class="s-pos">${g.posicao}º</span>
          <div class="s-quem"><b>${esc(quemDe(g))}</b><small>${g.tipo === 'Equipes' ? esc(g.razao_social || '') + ' · ' : ''}Categoria ${esc(g.categoria)} · ${docDe(g)}</small></div>
          <span class="s-num">${esc(g.codigo)}</span><span class="s-premio">${esc(g.premio)}</span></li>`).join('')}
      </ol>
      <div class="s-linha-botoes">
        <button class="mini" data-acao="imagem">Baixar imagem</button>
        <button class="mini" data-acao="excel">Excel dos ganhadores</button>
        <button class="mini" data-acao="refazer">Sortear de novo</button>
        <button class="btn btn-navy btn-sm" data-acao="confirmar">Confirmar este resultado</button>
      </div>
    </div>`;
  $('s-resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function acaoResultado(e) {
  const b = e.target.closest('button[data-acao]');
  if (!b || !ultimoSorteio) return;
  const acao = b.dataset.acao;
  if (acao === 'refazer') return sortearAgora();
  if (acao === 'excel') return baixarExcelGanhadores(ultimoSorteio.ganhadores);
  if (acao === 'imagem') { b.disabled = true; await baixarImagem(); b.disabled = false; return; }
  if (acao === 'confirmar') {
    b.disabled = true;
    const u = ultimoSorteio;
    const { error } = await sb.from('resultados_sorteio').insert(u.ganhadores.map(g => ({
      rodada_id: rodadaAtual.id, tipo: u.tipo, categoria: u.categoria, posicao: g.posicao, codigo: g.codigo,
      cpf: g.cpf, cnpj: g.cnpj, nome: g.nome, razao_social: g.razao_social, cupons: g.cupons,
      premio: g.premio, valor: lerValor(g.premio),
    })));
    if (error) { b.disabled = false; return aviso('erro', 'Não foi possível confirmar: ' + error.message); }
    ultimoSorteio = null; $('s-resultado').innerHTML = '';
    await carregarConfirmados();
    montarPremios(); atualizarConcorrendo();
    aviso('ok', `${u.ganhadores.length} ganhador(es) confirmados. Faça os outros sorteios ou clique em Encerrar rodada para publicar.`);
  }
}

function baixarExcelGanhadores(ganhadores) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhasExcelGanhadores(ganhadores)), 'Ganhadores');
  XLSX.writeFile(wb, `ganhadores-${nomeArquivo(rodadaAtual.campanha)}-${hojeLocal()}.xlsx`);
}

// Card 1080 px para Instagram/WhatsApp (CPF mascarado)
async function baixarImagem() {
  const u = ultimoSorteio, card = $('s-card');
  const cat = u.categoria === 'Todas' ? '' : ` · Categoria ${esc(u.categoria)}`;
  card.innerHTML = `
    <div class="sc-topo"><span class="sc-selo">Resultado oficial</span><h1>${esc(rodadaAtual.campanha)}</h1>
      <p>Ganhadores do sorteio · ${u.tipo}${cat} · ${fmtData(hojeLocal())}</p></div>
    <ol class="sc-lista">${u.ganhadores.map(g => `
      <li><span class="sc-pos">${g.posicao}º</span>
        <div class="sc-quem"><b>${esc(quemDe(g))}</b><small>${g.tipo === 'Equipes' ? esc(g.razao_social || '') + ' · ' : ''}${docDe(g)}</small></div>
        <div class="sc-dir"><span class="sc-num">${esc(g.codigo)}</span><span class="sc-premio">${esc(g.premio)}</span></div></li>`).join('')}
    </ol>
    <p class="sc-rodape">Rede Coperfarma · Campanhas Coper</p>
    <img class="sc-mascote${u.ganhadores.length > 3 ? ' pequeno' : ''}" src="img/mascote/aplaudindo.webp" alt="">`;
  try {
    await document.fonts.ready;
    let url;
    try { url = await htmlToImage.toPng(card, { pixelRatio: 1, cacheBust: true }); }
    catch { url = await htmlToImage.toPng(card, { pixelRatio: 1, skipFonts: true }); }
    const a = document.createElement('a');
    a.href = url; a.download = `resultado-${nomeArquivo(rodadaAtual.campanha)}-${hojeLocal()}.png`; a.click();
  } catch (err) {
    aviso('erro', 'Não consegui gerar a imagem: ' + (err.message || err));
  }
}

// ------------------------------------------------------------ confirmados e encerramento
async function carregarConfirmados() {
  const { data, error } = await sb.from('resultados_sorteio').select('*').eq('rodada_id', rodadaAtual.id)
    .order('tipo').order('categoria').order('posicao');
  if (error) throw error;
  confirmados = data;
  $('s-confirmados').innerHTML = data.length
    ? '<thead><tr><th>Tipo</th><th>Sorteio</th><th>Posição</th><th>Ganhador</th><th>Documento</th><th>Nº da sorte</th><th>Prêmio</th></tr></thead><tbody>' +
      data.map(c => `<tr><td>${c.tipo}</td><td>${c.categoria === 'Todas' ? 'Todas' : 'Categoria ' + esc(c.categoria)}</td><td>${c.posicao}º</td>
        <td>${esc(quemDe(c))}</td><td>${docDe(c)}</td><td>${esc(c.codigo)}</td><td>${esc(c.premio)}</td></tr>`).join('') + '</tbody>'
    : '<tr><td class="vazio">Nenhum ganhador confirmado ainda.</td></tr>';
  $('s-encerrar').disabled = !data.length;
  $('s-encerrar-dica').textContent = data.length
    ? 'Ao encerrar, os ganhadores confirmados vão para Meus prêmios e os números não sorteados são apagados.'
    : 'Confirme pelo menos um resultado para poder encerrar a rodada.';
}

async function encerrarRodada() {
  if (!rodadaAtual || !confirmados.length) return;
  const sobra = numerosRodada.length - confirmados.length;
  if (!confirm(`Os ${milhar(sobra)} números não sorteados serão apagados e os ganhadores confirmados serão publicados. Isso não pode ser desfeito.`)) return;
  $('s-encerrar').disabled = true;
  const { data: n, error } = await sb.rpc('admin_encerrar_rodada', { alvo: rodadaAtual.id, data: hojeLocal() });
  if (error) { $('s-encerrar').disabled = false; return aviso('erro', 'Não foi possível encerrar: ' + error.message); }
  aviso('ok', `${n} ganhador(es) publicados. Eles já aparecem na aba Ganhadores.`);
  rodadaAtual = null; numerosRodada = []; confirmados = []; $('s-rodada').hidden = true;
  carregarRodadas();
  if (typeof carregarEnvios === 'function') carregarEnvios();
}
