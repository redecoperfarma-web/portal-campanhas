// Painel do administrador: aprovar cadastros, subir listas de ganhadores e gerenciar as campanhas da página inicial.
// Depende de: supabase-js, xlsx (SheetJS), config.js, util.js, planilha.js, auth.js
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const aviso = (tipo, texto) => { mostrar($('msg'), tipo, texto); scrollTo({ top: 0, behavior: 'smooth' }); };

let enviosCache = [];          // envios já feitos (para avisar repetição)
let linhasArquivo = null;      // linhas cruas do arquivo escolhido
let previa = null;             // { validas, erros }

// ------------------------------------------------------------ início
async function iniciarAdmin() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return location.replace('entrar.html');
  const { data: admin } = await sb.rpc('is_admin');
  if (!admin) return location.replace('index.html');
  $('corpo').hidden = false;

  document.querySelectorAll('#abas button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#abas button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('section.painel').forEach(sec => { sec.hidden = sec.id !== 'aba-' + b.dataset.aba; });
    $('msg').className = 'msg';
  }));

  $('c-tipo').addEventListener('change', recarregarCadastros);
  $('c-status').addEventListener('change', recarregarCadastros);
  $('c-tabela').addEventListener('click', acaoCadastro);

  $('g-arquivo').addEventListener('change', escolherArquivo);
  $('g-tipo').addEventListener('change', atualizarPrevia);
  ['g-campanha', 'g-data'].forEach(id => $(id).addEventListener('input', atualizarBotaoSalvar));
  $('g-salvar').addEventListener('click', salvar);
  $('g-envios').addEventListener('click', apagarEnvio);

  $('k-form').addEventListener('submit', salvarCampanha);
  $('k-imagem').addEventListener('change', escolherImagem);
  ['k-nome', 'k-tipo', 'k-periodo'].forEach(id => $(id).addEventListener('input', previaCampanha));
  ['k-inicio', 'k-fim'].forEach(id => $(id).addEventListener('change', mesesMudaram));
  document.querySelectorAll('input[name="k-sit"]').forEach(r => r.addEventListener('change', situacaoMudou));
  $('k-logo').addEventListener('change', escolherLogo);
  $('k-lista-enc').addEventListener('click', acaoCampanha);
  $('k-cancelar').addEventListener('click', limparFormCampanha);
  $('k-lista').addEventListener('click', acaoCampanha);

  recarregarCadastros();
  carregarEnvios();
  imagemDaPrevia(null);
  carregarCampanhasAdmin();
  iniciarSorteio();
}

// ------------------------------------------------------------ CADASTROS
const recarregarCadastros = () => carregarCadastros($('c-tipo').value, $('c-status').value);

async function carregarCadastros(tipo, status) {
  let q = sb.from(tipo).select('*').order('criado_em', { ascending: false });
  if (status !== 'todos') q = q.eq('status', status);
  const { data: contas, error } = await q;
  if (error) return aviso('erro', 'Erro ao carregar cadastros: ' + error.message);

  // Nomes que aparecem nos prêmios para estes documentos (aviso de possível cadastro com documento alheio)
  const campoDoc = tipo === 'balconistas' ? 'cpf' : 'cnpj';
  const campoNome = tipo === 'balconistas' ? 'nome' : 'razao_social';
  const docs = contas.map(c => c[campoDoc]);
  const nomesPremio = {};
  if (docs.length) {
    const { data: ps } = await sb.from('premios').select(`${campoDoc}, ${campoNome}`).in(campoDoc, docs);
    (ps || []).forEach(p => { if (p[campoNome]) (nomesPremio[p[campoDoc]] ||= new Set()).add(p[campoNome]); });
  }
  const conflito = c => [...(nomesPremio[c[campoDoc]] || [])].find(n => nomesDiferentes(n, c[campoNome]));

  $('c-contagem').textContent = contas.length + (contas.length === 1 ? ' cadastro' : ' cadastros');
  if (!contas.length) { $('c-tabela').innerHTML = '<tr><td class="vazio">Nenhum cadastro aqui.</td></tr>'; return; }

  const botoes = c => `
    ${c.status !== 'aprovado' ? `<button class="mini ok" data-acao="aprovado" data-id="${c.id}">Aprovar</button>` : ''}
    ${c.status !== 'recusado' ? `<button class="mini" data-acao="recusado" data-id="${c.id}">Recusar</button>` : ''}
    <button class="mini perigo" data-acao="excluir" data-id="${esc(c.id)}" data-nome="${esc(c[campoNome])}">Excluir</button>`;
  const alerta = c => { const n = conflito(c); return n ? `<div class="aviso">⚠ Nome diferente do ganhador: ${esc(n)}</div>` : ''; };
  const selo = s => `<span class="selo-status ${s}">${s}</span>`;
  const data = s => fmtData(s);

  if (tipo === 'balconistas') {
    $('c-tabela').innerHTML = `<thead><tr><th>Nome</th><th>CPF</th><th>CNPJ da loja</th><th>WhatsApp</th><th>E-mail</th><th>Cadastro</th><th>Situação</th><th></th></tr></thead><tbody>` +
      contas.map(c => `<tr><td>${esc(c.nome)}${alerta(c)}</td><td>${fmtCpf(c.cpf)}</td><td>${fmtCnpj(c.cnpj_loja)}</td><td>${esc(fmtTel(c.whatsapp))}</td><td>${esc(c.email)}</td><td>${data(c.criado_em)}</td><td>${selo(c.status)}</td><td class="acoes">${botoes(c)}</td></tr>`).join('') + '</tbody>';
  } else {
    $('c-tabela').innerHTML = `<thead><tr><th>Razão social</th><th>CNPJ</th><th>Responsável</th><th>WhatsApp</th><th>E-mail</th><th>Cadastro</th><th>Situação</th><th></th></tr></thead><tbody>` +
      contas.map(c => `<tr><td>${esc(c.razao_social)}${alerta(c)}</td><td>${fmtCnpj(c.cnpj)}</td><td>${esc(c.responsavel)}</td><td>${esc(fmtTel(c.whatsapp))}</td><td>${esc(c.email)}</td><td>${data(c.criado_em)}</td><td>${selo(c.status)}</td><td class="acoes">${botoes(c)}</td></tr>`).join('') + '</tbody>';
  }
}

async function acaoCadastro(e) {
  const b = e.target.closest('button[data-acao]');
  if (!b) return;
  const { acao, id, nome } = b.dataset;
  b.disabled = true;
  let error;
  if (acao === 'excluir') {
    if (!confirm(`Excluir o cadastro de "${nome}"? A conta é apagada e o CPF/CNPJ fica livre para um novo cadastro.`)) { b.disabled = false; return; }
    ({ error } = await sb.rpc('admin_excluir_conta', { alvo: id }));
  } else {
    ({ error } = await sb.rpc('admin_definir_status', { alvo: id, novo: acao }));
  }
  if (error) { b.disabled = false; return aviso('erro', 'Não foi possível concluir: ' + error.message); }
  aviso('ok', acao === 'excluir' ? 'Cadastro excluído.' : acao === 'aprovado' ? 'Cadastro aprovado.' : 'Cadastro recusado.');
  recarregarCadastros();
}

// ------------------------------------------------------------ GANHADORES
async function lerArquivo(file) {
  const ehCsv = /\.csv$/i.test(file.name);
  return linhasDaPlanilha(XLSX, ehCsv ? await file.text() : await file.arrayBuffer(), ehCsv);
}

async function escolherArquivo() {
  const file = $('g-arquivo').files[0];
  linhasArquivo = null; previa = null;
  if (!file) return atualizarPrevia();
  try { linhasArquivo = await lerArquivo(file); }
  catch (err) { aviso('erro', 'Não consegui ler o arquivo. Ele é mesmo .xlsx, .xls ou .csv?'); }
  atualizarPrevia();
}

async function atualizarPrevia() {
  if (!linhasArquivo) { previa = null; $('g-previa').innerHTML = ''; return atualizarBotaoSalvar(); }
  const tipo = $('g-tipo').value;
  previa = processarLinhas(linhasArquivo, tipo);
  const { validas, erros } = previa;

  // Quantos ganhadores já têm conta aprovada (informativo)
  let comConta = 0;
  if (validas.length) {
    const [tabela, campo] = tipo === 'Equipes' ? ['balconistas', 'cpf'] : ['lojas', 'cnpj'];
    const docs = [...new Set(validas.map(v => v[campo]))];
    const { data } = await sb.from(tabela).select(campo).eq('status', 'aprovado').in(campo, docs);
    const aprovados = new Set((data || []).map(d => d[campo]));
    comConta = validas.filter(v => aprovados.has(v[campo])).length;
  }

  const doc = v => tipo === 'Equipes' ? fmtCpf(v.cpf) : fmtCnpj(v.cnpj);
  const quem = v => tipo === 'Equipes' ? (v.nome || '—') : (v.razao_social || '—');
  $('g-previa').innerHTML = `
    <p class="resumo"><b>${validas.length}</b> ganhador(es) prontos · <b>${erros.length}</b> problema(s) · ${comConta} já têm conta aprovada no portal</p>
    ${erros.length ? `<div class="erros-lista">${erros.map(e => `<div>Linha ${e.linha}: ${esc(e.motivo)}</div>`).join('')}</div>` : ''}
    ${validas.length ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Posição</th><th>${tipo === 'Equipes' ? 'Nome' : 'Razão social'}</th><th>${tipo === 'Equipes' ? 'CPF' : 'CNPJ'}</th><th>Nº da sorte</th><th>Prêmio</th></tr></thead><tbody>
      ${validas.map(v => `<tr><td>${v.posicao}º</td><td>${esc(quem(v))}</td><td>${doc(v)}</td><td>${esc(v.numero_sorte)}</td><td>${v.valor !== null ? fmtReais(v.valor) : esc(v.premio)}</td></tr>`).join('')}
    </tbody></table></div>` : ''}`;
  atualizarBotaoSalvar();
}

function atualizarBotaoSalvar() {
  const n = previa ? previa.validas.length : 0, m = previa ? new Set(previa.erros.map(e => e.linha)).size : 0;
  $('g-salvar').disabled = !n || !$('g-campanha').value.trim() || !$('g-data').value;
  $('g-salvar').textContent = n ? `Salvar ${n} ganhador(es)` + (m ? ` (${m} linha(s) com erro ignorada(s))` : '') : 'Salvar ganhadores';
}

async function salvar() {
  const novo = { campanha: $('g-campanha').value.trim(), tipo: $('g-tipo').value, data_sorteio: $('g-data').value,
                 arquivo_nome: $('g-arquivo').files[0]?.name || null };
  if (envioRepetido(enviosCache, novo) &&
      !confirm('Já existe um envio desta campanha, tipo e data. Salvar mesmo assim?')) return;
  $('g-salvar').disabled = true;

  const { data: envio, error: e1 } = await sb.from('envios').insert(novo).select().single();
  if (e1) { atualizarBotaoSalvar(); return aviso('erro', 'Erro ao salvar o envio: ' + e1.message); }
  const { error: e2 } = await sb.from('premios').insert(previa.validas.map(v => ({ ...v, envio_id: envio.id })));
  if (e2) {
    await sb.from('envios').delete().eq('id', envio.id);
    atualizarBotaoSalvar();
    return aviso('erro', 'Erro ao salvar os ganhadores (nada foi gravado): ' + e2.message);
  }
  aviso('ok', `${previa.validas.length} ganhador(es) salvos em ${novo.campanha} (${novo.tipo}).`);
  $('g-arquivo').value = ''; linhasArquivo = null; atualizarPrevia();
  carregarEnvios();
}

async function carregarEnvios() {
  const { data, error } = await sb.from('envios').select('id, campanha, tipo, data_sorteio, arquivo_nome, premios(count)')
    .order('data_sorteio', { ascending: false }).order('criado_em', { ascending: false });
  if (error) return aviso('erro', 'Erro ao carregar envios: ' + error.message);
  enviosCache = data;
  if (!data.length) { $('g-envios').innerHTML = '<tr><td class="vazio">Nenhum envio ainda.</td></tr>'; return; }
  $('g-envios').innerHTML = `<thead><tr><th>Data do sorteio</th><th>Campanha</th><th>Tipo</th><th>Ganhadores</th><th>Arquivo</th><th></th></tr></thead><tbody>` +
    data.map(e => `<tr><td>${fmtData(e.data_sorteio)}</td><td>${esc(e.campanha)}</td><td>${e.tipo}</td><td>${e.premios[0]?.count ?? 0}</td><td>${esc(e.arquivo_nome || '')}</td>
      <td class="acoes"><button class="mini perigo" data-id="${e.id}" data-nome="${esc(e.campanha)} de ${fmtData(e.data_sorteio)}">Apagar envio</button></td></tr>`).join('') + '</tbody>';
}

async function apagarEnvio(e) {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  if (!confirm(`Apagar o envio "${b.dataset.nome}" e todos os seus ganhadores?`)) return;
  const { error } = await sb.from('envios').delete().eq('id', b.dataset.id);
  if (error) return aviso('erro', 'Não foi possível apagar: ' + error.message);
  aviso('ok', 'Envio apagado.');
  carregarEnvios();
}

// ------------------------------------------------------------ CAMPANHAS
let campanhasCache = [];   // campanhas do banco
let editando = null;       // campanha em edição (ou null = adicionando)
let imagemNova = null;     // imagem do card escolhida e aprovada na conferência
let logoNovo = null;       // logo da indústria escolhido (histórico)
const BUCKET = 'campanhas';
const IMG_PADRAO = 'linear-gradient(160deg, #041936, #0a4a8f)';
const hojeISO = () => new Date().toISOString().slice(0, 10);
const situacao = () => document.querySelector('input[name="k-sit"]:checked').value;
const mes = d => (d || '').slice(0, 7);

async function carregarCampanhasAdmin() {
  const { data, error } = await sb.from('campanhas').select('*').order('ordem').order('criado_em', { ascending: false });
  if (error) return aviso('erro', 'Erro ao carregar campanhas: ' + error.message);
  campanhasCache = data;
  $('lista-campanhas').innerHTML = [...new Set(data.map(c => c.nome))].map(n => `<option value="${esc(n)}">`).join('');
  const ativas = data.filter(c => !c.encerrada);
  const encerradas = data.filter(c => c.encerrada).sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)));
  const thumb = c => (c.imagem_url || c.logo_url) ? `<img class="k-thumb${c.imagem_url ? '' : ' logo'}" src="${esc(c.imagem_url || c.logo_url)}" alt="" loading="lazy">` : '<span class="k-thumb"></span>';
  const linha = (c, botoes, extra = '') => `<tr class="${editando?.id === c.id ? 'k-editando' : ''}"><td>${thumb(c)}</td>
      <td><b>${esc(c.nome)}</b>${extra}</td><td>${esc(c.tipo || '—')}</td><td>${esc(c.periodo)}</td>
      <td class="acoes"><a class="mini" href="campanha.html?id=${esc(c.id)}" target="_blank" rel="noopener">Ver página</a>
        <button class="mini" data-acao="editar" data-id="${esc(c.id)}">Editar</button>${botoes}
        <button class="mini perigo" data-acao="excluir" data-id="${esc(c.id)}">Excluir</button></td></tr>`;
  const cab = '<thead><tr><th>Imagem</th><th>Campanha</th><th>Tipo</th><th>Período</th><th></th></tr></thead><tbody>';

  $('k-lista').innerHTML = ativas.length ? cab + ativas.map(c => linha(c,
    `<button class="mini k-encerrar" data-acao="encerrar" data-id="${esc(c.id)}">Encerrar</button>`,
    periodoTerminou(c.fim, hojeISO()) ? '<div class="aviso">⚠ Período terminou — encerrar?</div>' : '')).join('') + '</tbody>'
    : '<tr><td class="vazio">Nenhuma campanha ativa no site.</td></tr>';

  $('k-lista-enc').innerHTML = encerradas.length ? cab + encerradas.map(c => linha(c,
    `<button class="mini" data-acao="reabrir" data-id="${esc(c.id)}">Reabrir</button>`,
    (c.premio_total == null && !c.premio_texto) ? '<div class="aviso">Sem total em prêmios — complete no Editar</div>' : '')).join('') + '</tbody>'
    : '<tr><td class="vazio">Nenhuma campanha encerrada ainda.</td></tr>';
}

function previaCampanha() {
  $('kp-nome').textContent = $('k-nome').value.trim() || 'Nome da campanha';
  $('kp-tipo').textContent = $('k-tipo').value || 'Tipo';
  $('kp-periodo').textContent = $('k-periodo').value.trim() || 'Período';
}

// Ativa x encerrada: muda textos e o que é obrigatório
function situacaoMudou() {
  const enc = situacao() === 'encerrada';
  ['k-tipo-opc', 'k-link-opc', 'k-img-opc'].forEach(id => $(id).hidden = !enc);
  $('k-sub').textContent = enc ? 'Vai direto para o histórico de campanhas (não aparece no carrossel).' : 'A campanha aparece na página inicial assim que você salvar.';
  if (!editando) $('k-salvar').textContent = enc ? 'Adicionar ao histórico' : 'Adicionar campanha';
}

// Período automático a partir dos meses (só se o campo estiver vazio ou ainda com o texto automático)
let periodoAuto = '';
function mesesMudaram() {
  const novo = periodoDosMeses($('k-inicio').value, $('k-fim').value);
  if (!$('k-periodo').value.trim() || $('k-periodo').value === periodoAuto) $('k-periodo').value = novo;
  periodoAuto = novo;
  previaCampanha();
}

const imagemDaPrevia = src => { $('k-previa').style.backgroundImage = src ? `url("${src}")` : IMG_PADRAO; };

function medirImagem(file) {
  return new Promise((ok, falha) => {
    const img = new Image(), src = URL.createObjectURL(file);
    img.onload = () => ok({ largura: img.naturalWidth, altura: img.naturalHeight, src });
    img.onerror = () => falha(new Error('não é imagem'));
    img.src = src;
  });
}

async function escolherImagem() {
  const file = $('k-imagem').files[0];
  imagemNova = null;
  $('k-img-avisos').innerHTML = '';
  if (!file) { imagemDaPrevia(editando?.imagem_url); return; }
  let medida;
  try { medida = await medirImagem(file); }
  catch { $('k-img-avisos').innerHTML = '<div class="k-erro">Não consegui abrir esse arquivo como imagem.</div>'; return; }
  const { erros, avisos } = conferirImagem({ largura: medida.largura, altura: medida.altura, bytes: file.size, tipo: file.type });
  imagemDaPrevia(medida.src);
  $('k-img-avisos').innerHTML =
    erros.map(t => `<div class="k-erro">${esc(t)}</div>`).join('') +
    avisos.map(t => `<div class="aviso">⚠ ${esc(t)}</div>`).join('') +
    (!erros.length && !avisos.length ? `<div class="aviso k-ok">✓ ${medida.largura} × ${medida.altura} px — tamanho certo.</div>` : '');
  if (!erros.length) imagemNova = file;
}

async function escolherLogo() {
  const file = $('k-logo').files[0];
  logoNovo = null;
  $('k-logo-info').innerHTML = '';
  if (!file) return;
  // Para logo só valem formato e peso (as medidas do card não se aplicam)
  const { erros } = conferirImagem({ largura: 600, altura: 880, bytes: file.size, tipo: file.type });
  if (erros.length) { $('k-logo-info').innerHTML = erros.map(t => `<div class="k-erro">${esc(t)}</div>`).join(''); return; }
  let medida;
  try { medida = await medirImagem(file); }
  catch { $('k-logo-info').innerHTML = '<div class="k-erro">Não consegui abrir esse arquivo como imagem.</div>'; return; }
  $('k-logo-info').innerHTML = `<div class="k-logo-previa"><img src="${medida.src}" alt="Prévia do logo"></div>` +
    (medida.altura > medida.largura ? '<div class="aviso">⚠ Este logo está em pé; no histórico ele vai ficar pequeno. Prefira a versão deitada.</div>' : '');
  logoNovo = file;
}

function limparFormCampanha() {
  editando = null; imagemNova = null; logoNovo = null; periodoAuto = '';
  $('k-form').reset();
  $('k-img-avisos').innerHTML = ''; $('k-logo-info').innerHTML = '';
  $('k-titulo').textContent = 'Adicionar campanha';
  $('k-cancelar').hidden = true;
  situacaoMudou();
  imagemDaPrevia(null); previaCampanha();
  document.querySelectorAll('#aba-campanhas tr.k-editando').forEach(tr => tr.classList.remove('k-editando'));
}

function editarCampanha(c) {
  limparFormCampanha();
  editando = c;
  document.querySelector(`input[name="k-sit"][value="${c.encerrada ? 'encerrada' : 'ativa'}"]`).checked = true;
  $('k-nome').value = c.nome; $('k-tipo').value = c.tipo || ''; $('k-link').value = c.link || '';
  $('k-inicio').value = mes(c.inicio); $('k-fim').value = mes(c.fim);
  $('k-periodo').value = c.periodo; periodoAuto = periodoDosMeses(mes(c.inicio), mes(c.fim));
  $('k-descricao').value = c.descricao || ''; $('k-premiacao').value = c.premiacao || ''; $('k-como').value = c.como_participar || '';
  $('k-premio-total').value = c.premio_total != null ? fmtReais(c.premio_total).replace(/^R\$\s?/, '').replace(/,00$/, '') : '';
  $('k-premio-texto').value = c.premio_texto || '';
  $('k-img-avisos').innerHTML = c.imagem_url ? '<div class="aviso">A imagem atual será mantida. Escolha outra só se quiser trocar.</div>' : '';
  if (c.logo_url) $('k-logo-info').innerHTML = `<div class="k-logo-previa"${/^#[0-9a-f]{3,8}$/i.test(c.logo_fundo || '') ? ` style="background:${c.logo_fundo}"` : ''}><img src="${esc(c.logo_url)}" alt="Logo atual"></div><small class="k-dica" style="margin:0">Logo atual (mantido se você não escolher outro).</small>`;
  $('k-titulo').textContent = 'Editar campanha';
  $('k-salvar').textContent = 'Salvar alterações';
  $('k-cancelar').hidden = false;
  situacaoMudou();
  imagemDaPrevia(c.imagem_url); previaCampanha();
  document.querySelectorAll('#aba-campanhas tr').forEach(tr => tr.classList.toggle('k-editando', !!tr.querySelector(`button[data-id="${esc(c.id)}"]`)));
  $('aba-campanhas').scrollIntoView({ behavior: 'smooth' });
}

// Apaga arquivo do Storage; devolve false se não conseguiu (o arquivo ficou lá)
async function apagarImagem(caminho) {
  if (!caminho) return true;
  const { data, error } = await sb.storage.from(BUCKET).remove([caminho]);
  return !error && data?.length > 0;
}
const AVISO_IMG = ' (Uma imagem antiga não pôde ser apagada do armazenamento; isso não afeta o site.)';

async function enviarArquivo(file, prefixo = '') {
  const caminho = `${prefixo}${crypto.randomUUID()}.${extensaoImagem(file.type)}`;
  const { error } = await sb.storage.from(BUCKET).upload(caminho, file, { contentType: file.type, cacheControl: '31536000' });
  if (error) throw new Error('Erro ao enviar a imagem: ' + error.message);
  return { caminho, url: sb.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl };
}

async function salvarCampanha(e) {
  e.preventDefault();
  const opcional = id => $(id).value.trim() || null;
  const enc = situacao() === 'encerrada';
  const ini = $('k-inicio').value, fim = $('k-fim').value;
  const dados = { nome: $('k-nome').value.trim(), tipo: $('k-tipo').value || null, periodo: $('k-periodo').value.trim(), link: opcional('k-link'),
                  inicio: ini ? ini + '-01' : null, fim: fim ? fim + '-01' : null, encerrada: enc,
                  descricao: opcional('k-descricao'), premiacao: opcional('k-premiacao'), como_participar: opcional('k-como'),
                  premio_texto: opcional('k-premio-texto') };
  const erros = campanhaValida({ ...dados, inicio: ini, fim });
  const totalTxt = $('k-premio-total').value.trim();
  dados.premio_total = totalTxt ? lerValor(totalTxt) : null;
  if (totalTxt && dados.premio_total === null) erros.push('Total em prêmios: escreva só o valor, ex.: 15.000 ou 2.400,50.');
  const temImagem = imagemNova || editando?.imagem_url;
  if (!enc && !temImagem) erros.push($('k-imagem').files[0] ? 'A imagem escolhida não pode ser usada (veja o aviso em vermelho).' : 'Escolha a imagem do card.');
  if ($('k-logo').files[0] && !logoNovo) erros.push('O logo escolhido não pode ser usado (veja o aviso em vermelho).');
  if (erros.length) return aviso('erro', erros.join(' '));
  if (enc && !editando?.encerrada) dados.encerrada_em = new Date().toISOString();
  if (!enc) dados.encerrada_em = null;

  $('k-salvar').disabled = true;
  const enviados = [];
  try {
    if (imagemNova) { const a = await enviarArquivo(imagemNova); enviados.push(a.caminho); Object.assign(dados, { imagem_url: a.url, imagem_caminho: a.caminho }); }
    if (logoNovo)   { const a = await enviarArquivo(logoNovo, 'logo-'); enviados.push(a.caminho); Object.assign(dados, { logo_url: a.url, logo_caminho: a.caminho, logo_fundo: null }); }
    const { error } = editando
      ? await sb.from('campanhas').update(dados).eq('id', editando.id)
      : await sb.from('campanhas').insert(dados);
    if (error) throw new Error('Erro ao salvar a campanha: ' + error.message);
    // Trocou imagem/logo: apaga o arquivo antigo do Storage (se era nosso)
    let apagou = true;
    if (editando && imagemNova) apagou = await apagarImagem(editando.imagem_caminho) && apagou;
    if (editando && logoNovo) apagou = await apagarImagem(editando.logo_caminho) && apagou;
    const msg = editando ? `Campanha "${dados.nome}" atualizada.` : enc ? `Campanha "${dados.nome}" adicionada ao histórico.` : `Campanha "${dados.nome}" adicionada. Ela já aparece na página inicial.`;
    aviso('ok', msg + (apagou ? '' : AVISO_IMG));
    limparFormCampanha();
    carregarCampanhasAdmin();
  } catch (err) {
    for (const c of enviados) await apagarImagem(c);   // não deixa imagem solta
    aviso('erro', err.message);
  } finally {
    $('k-salvar').disabled = false;
  }
}

async function acaoCampanha(e) {
  const b = e.target.closest('button[data-acao]');
  if (!b) return;
  const c = campanhasCache.find(x => x.id === b.dataset.id);
  if (!c) return;
  const acao = b.dataset.acao;
  if (acao === 'editar') return editarCampanha(c);

  if (acao === 'encerrar') {
    if (!confirm(`Encerrar a campanha "${c.nome}"${c.tipo ? ` (${c.tipo})` : ''}?\n\nEla sai do carrossel da página inicial e vai para o Histórico de campanhas. Dá para reabrir depois.`)) return;
    b.disabled = true;
    const { error } = await sb.from('campanhas').update({ encerrada: true, encerrada_em: new Date().toISOString() }).eq('id', c.id);
    if (error) { b.disabled = false; return aviso('erro', 'Não foi possível encerrar: ' + error.message); }
    if (editando?.id === c.id) limparFormCampanha();
    aviso('ok', `Campanha "${c.nome}" encerrada e enviada ao histórico.` +
      (c.premio_total == null && !c.premio_texto ? ' Dica: use Editar para informar o total em prêmios e o logo da indústria, assim o histórico fica completo.' : ''));
    return carregarCampanhasAdmin();
  }

  if (acao === 'reabrir') {
    const falta = [!c.tipo && 'tipo', !c.link && 'link do manual', !c.imagem_url && 'imagem do card'].filter(Boolean);
    if (falta.length) { aviso('erro', `Para voltar ao carrossel, a campanha precisa de: ${falta.join(', ')}. Clique em Editar, marque "Ativa no site" e complete.`); return; }
    if (!confirm(`Reabrir a campanha "${c.nome}"? Ela volta para o carrossel da página inicial e sai do histórico.`)) return;
    b.disabled = true;
    const { error } = await sb.from('campanhas').update({ encerrada: false, encerrada_em: null }).eq('id', c.id);
    if (error) { b.disabled = false; return aviso('erro', 'Não foi possível reabrir: ' + error.message); }
    aviso('ok', `Campanha "${c.nome}" reaberta. Ela voltou para a página inicial.`);
    return carregarCampanhasAdmin();
  }

  if (!confirm(`Excluir a campanha "${c.nome}"${c.tipo ? ` (${c.tipo})` : ''} de vez?\n\nEla some do site${c.encerrada ? ' e do histórico' : ''}. Para só tirar do carrossel e guardar no histórico, use Encerrar.`)) return;
  b.disabled = true;
  const { error } = await sb.from('campanhas').delete().eq('id', c.id);
  if (error) { b.disabled = false; return aviso('erro', 'Não foi possível excluir: ' + error.message); }
  const apagou = (await apagarImagem(c.imagem_caminho)) && (await apagarImagem(c.logo_caminho));
  if (editando?.id === c.id) limparFormCampanha();
  aviso('ok', `Campanha "${c.nome}" excluída.` + (apagou ? '' : AVISO_IMG));
  carregarCampanhasAdmin();
}

$('sair').addEventListener('click', async e => { e.preventDefault(); await sb.auth.signOut(); location.href = 'index.html'; });
iniciarAdmin();
