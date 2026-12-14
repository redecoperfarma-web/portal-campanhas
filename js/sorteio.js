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

// Quantidade de cupons: só número inteiro (aceita "1.200"); vazio = 0; qualquer outra coisa = null (erro)
function lerCupons(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : null;
  const t = String(v ?? '').trim();
  if (!t) return 0;
  return /^\d{1,3}(\.\d{3})+$|^\d+$/.test(t) ? Number(t.replace(/\./g, '')) : null;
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
    const cupons = lerCupons(r.cupons);
    if (cupons === null) motivos.push('CUPONS inválido');
    else if (!(cupons > 0)) motivos.push('CUPONS vazio ou zero');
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

// ------------------------------------------------------------ números e sorteio
// Inteiro em [0, max) com o gerador seguro do navegador/Node (sem viés: descarta o resto)
function inteiroSeguro(max) {
  const limite = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do { globalThis.crypto.getRandomValues(buf); } while (buf[0] >= limite);
  return buf[0] % max;
}

const LIMITE_POR_LETRA = 900000;

// Um número da sorte por cupom: "P-482913", sem repetir os já usados com a mesma letra
function gerarNumeros(participantes, letra, usados, aleatorio = inteiroSeguro) {
  const total = participantes.reduce((s, p) => s + p.cupons, 0);
  if (total + usados.size > LIMITE_POR_LETRA)
    throw new Error(`Cupons demais para a letra ${letra}: o limite é 900.000 números.`);
  const ja = new Set(usados), saida = [];
  for (const p of participantes) {
    for (let i = 0; i < p.cupons; i++) {
      let codigo;
      do { codigo = `${letra}-${100000 + aleatorio(LIMITE_POR_LETRA)}`; } while (ja.has(codigo));
      ja.add(codigo);
      saida.push({ tipo: p.tipo, codigo, cpf: p.cpf, cnpj: p.cnpj, nome: p.nome, razao_social: p.razao_social,
                   categoria: p.categoria, cupons: p.cupons });
    }
  }
  return saida;
}

// Sorteia qtd números do pool (cada cupom concorre sozinho; a mesma pessoa pode ganhar mais de uma vez)
function sortear(pool, qtd, aleatorio = inteiroSeguro) {
  if (!(qtd >= 1) || qtd > pool.length) throw new Error(`Há só ${pool.length} números para sortear.`);
  const a = pool.slice();
  for (let i = 0; i < qtd; i++) {                       // Fisher–Yates parcial
    const j = i + aleatorio(a.length - i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, qtd).map((n, i) => ({ ...n, posicao: i + 1 }));
}

// "08368815916" -> "***.***.***-16" (vai para a imagem pública: o nº da sorte já identifica o ganhador)
const mascararCpfPublico = cpf => `***.***.***-${cpf.slice(9)}`;

const linhasExcelCompleto = numeros => numeros.map(n => ({
  'Nº da sorte': n.codigo, 'Tipo': n.tipo, 'Categoria': n.categoria, 'Nome': n.nome || '',
  'CPF': n.cpf ? US.fmtCpf(n.cpf) : '', 'Razão social': n.razao_social || '', 'CNPJ': US.fmtCnpj(n.cnpj),
}));

const linhasExcelGanhadores = ganhadores => ganhadores.map(g => ({
  'Posição': g.posicao, 'Nome': g.nome || '', 'Razão social': g.razao_social || '',
  'CPF': g.cpf ? US.fmtCpf(g.cpf) : '', 'CNPJ': US.fmtCnpj(g.cnpj), 'Categoria': g.categoria,
  'Nº da sorte': g.codigo, 'Prêmio': g.premio || '',
}));

if (typeof module !== 'undefined') module.exports = {
  lerAbas, classificarAbas, processarCupons, sugerirLetra, letraValida, resumo,
  inteiroSeguro, gerarNumeros, sortear, mascararCpfPublico, linhasExcelCompleto, linhasExcelGanhadores,
};
