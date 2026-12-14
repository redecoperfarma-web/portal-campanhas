// Sorteio no painel: leitura da planilha de cupons, números da sorte e sorteio. Funções puras.
// No navegador, carregar js/util.js antes deste arquivo.
const US = typeof module !== 'undefined'
  ? require('./util.js')
  : { documento, cpfValido, cnpjValido, normalizarTexto, fmtCpf, fmtCnpj };

const chaveCab = cab => US.normalizarTexto(cab).replace(/[^A-Z0-9]/g, '');

// ------------------------------------------------------------ leitura da planilha
const CAB_CUPONS = {
  COLABORADOR: 'nome', COLABORADORA: 'nome', NOME: 'nome',
  CPF: 'cpf',
  CNPJ: 'cnpj',
  RAZAOSOCIAL: 'razao_social',
  CATEGORIA: 'categoria',
  CUPONS: 'cupons', CUPOM: 'cupons',
};

// Todas as abas do arquivo: [{ nome, linhas }]
function lerAbas(XLSX, conteudo) {
  const wb = XLSX.read(conteudo);
  return wb.SheetNames.map(nome => ({
    nome, linhas: XLSX.utils.sheet_to_json(wb.Sheets[nome], { raw: true, defval: '' }),
  }));
}

// Qual aba é de Equipes (tem CPF) e qual é de Lojas. Pelo nome; se não der, pelas colunas.
function classificarAbas(abas) {
  const r = { Equipes: null, Lojas: null };
  const pelaColuna = a => {
    const cabs = Object.keys(a.linhas[0] || {}).map(chaveCab);
    return cabs.includes('CPF') ? 'Equipes' : cabs.includes('CNPJ') ? 'Lojas' : null;
  };
  const pelaNome = a => {
    const n = US.normalizarTexto(a.nome);
    return n.includes('COLABORADOR') ? 'Equipes' : (n.includes('CNPJ') || n.includes('LOJA')) ? 'Lojas' : null;
  };
  for (const a of abas) { const t = pelaNome(a); if (t && !r[t]) r[t] = a.linhas; }
  for (const a of abas) {
    if (r.Equipes === a.linhas || r.Lojas === a.linhas) continue;
    const t = pelaColuna(a); if (t && !r[t]) r[t] = a.linhas;
  }
  return r;
}

// Linhas de uma aba -> participantes (cada um com sua quantidade de cupons) e erros por linha
function processarCupons(linhas, tipo) {
  const participantes = [], erros = [];
  linhas.forEach((original, i) => {
    const linha = i + 2;
    const r = {};
    for (const [cab, valor] of Object.entries(original)) {
      const campo = CAB_CUPONS[chaveCab(cab)];
      if (campo && r[campo] === undefined) r[campo] = valor;
    }
    const texto = v => String(v ?? '').trim();
    const motivos = [];
    let cpf = null;
    if (tipo === 'Equipes') {
      cpf = US.documento(r.cpf, 11);
      if (!cpf) motivos.push('CPF faltando');
      else if (!US.cpfValido(cpf)) motivos.push('CPF inválido');
    }
    const cnpj = US.documento(r.cnpj, 14);
    if (!cnpj) motivos.push('CNPJ faltando');
    else if (!US.cnpjValido(cnpj)) motivos.push('CNPJ inválido');
    const cupons = parseInt(String(r.cupons ?? '').replace(/\D/g, ''), 10);
    if (!(cupons > 0)) motivos.push('CUPONS vazio ou zero');
    if (motivos.length) { motivos.forEach(motivo => erros.push({ linha, motivo })); return; }
    participantes.push({
      tipo, cpf, cnpj,
      nome: texto(r.nome),
      razao_social: texto(r.razao_social),
      categoria: texto(r.categoria).toUpperCase() || 'Geral',
      cupons,
    });
  });
  return { participantes, erros };
}

// "Principia" -> "P"
const sugerirLetra = campanha => (US.normalizarTexto(campanha).match(/[A-Z]/) || [''])[0];
const letraValida = l => /^[A-Z]{1,2}$/.test(String(l ?? ''));

// { Equipes: { G: { participantes, cupons } }, Lojas: {...} }
function resumo(participantes) {
  const r = {};
  for (const p of participantes) {
    const c = ((r[p.tipo] ||= {})[p.categoria] ||= { participantes: 0, cupons: 0 });
    c.participantes++; c.cupons += p.cupons;
  }
  return r;
}

if (typeof module !== 'undefined') module.exports = {
  lerAbas, classificarAbas, processarCupons, sugerirLetra, letraValida, resumo,
};
