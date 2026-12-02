// Leitura da lista de ganhadores (linhas vindas do Excel/CSV). Funções puras.
// No navegador, carregar js/util.js antes deste arquivo.
const U = typeof module !== 'undefined'
  ? require('./util.js')
  : { documento, cpfValido, cnpjValido, lerValor, normalizarTexto };

const CABECALHOS = {
  COLABORADOR: 'nome', NOME: 'nome',
  CPF: 'cpf',
  RAZAOSOCIAL: 'razao_social', LOJA: 'razao_social',
  CNPJ: 'cnpj',
  CUPONS: 'cupons', CUPOM: 'cupons',
  POSICAO: 'posicao', COLOCACAO: 'posicao',
  NDASORTE: 'numero_sorte', NUMERODASORTE: 'numero_sorte', NUMERO: 'numero_sorte',
  PREMIO: 'premio', VALOR: 'premio',
};

// "Nº DA SORTE" -> "numero_sorte"
function campoDoCabecalho(cab) {
  const chave = U.normalizarTexto(cab).replace(/[^A-Z0-9]/g, '');
  return CABECALHOS[chave] || null;
}

// "1º", "#1", "1°", 1 -> 1
function lerPosicao(v) {
  const m = String(v ?? '').trim().match(/^#?\s*(\d+)\s*[º°oª]?$/i);
  return m ? Number(m[1]) : null;
}

// linhas: resultado de linhasDaPlanilha() (células podem vir como texto ou número)
// tipo: 'Equipes' (ganhador por CPF) ou 'Lojas' (ganhador por CNPJ)
function processarLinhas(linhas, tipo) {
  const validas = [], erros = [], vistos = new Set();
  linhas.forEach((original, i) => {
    const linha = i + 2;                         // linha 1 da planilha é o cabeçalho
    const r = {};
    for (const [cab, valor] of Object.entries(original)) {
      const campo = campoDoCabecalho(cab);
      if (campo && r[campo] === undefined) r[campo] = valor;
    }
    const motivos = [];
    const texto = v => String(v ?? '').trim();

    let cpf = null;
    if (tipo === 'Equipes') {
      cpf = U.documento(r.cpf, 11);
      if (!cpf) motivos.push('CPF faltando');
      else if (!U.cpfValido(cpf)) motivos.push('CPF inválido');
    }
    const cnpj = U.documento(r.cnpj, 14);
    if (!cnpj) motivos.push('CNPJ faltando');
    else if (!U.cnpjValido(cnpj)) motivos.push('CNPJ inválido');

    const premioNumero = typeof r.premio === 'number' ? r.premio : null;   // célula numérica no Excel
    const premio = texto(r.premio);
    if (!premio) motivos.push('PRÊMIO vazio');

    const posicao = lerPosicao(r.posicao);
    if (posicao === null) motivos.push('POSIÇÃO não reconhecida');

    const numero_sorte = texto(r.numero_sorte);
    if (!numero_sorte) motivos.push('Nº DA SORTE faltando');
    else if (vistos.has(numero_sorte)) motivos.push('Nº DA SORTE repetido');
    if (numero_sorte) vistos.add(numero_sorte);

    if (motivos.length) { motivos.forEach(motivo => erros.push({ linha, motivo })); return; }

    const cupons = parseInt(String(r.cupons ?? '').replace(/\D/g, ''), 10);
    validas.push({
      cpf,
      nome: texto(r.nome),
      razao_social: texto(r.razao_social),
      cnpj,
      cupons: Number.isNaN(cupons) ? null : cupons,
      posicao,
      numero_sorte,
      premio,
      valor: premioNumero !== null ? premioNumero : U.lerValor(premio),
    });
  });
  return { validas, erros };
}

// Lê o arquivo com SheetJS e devolve as linhas (objetos cabeçalho -> valor).
// raw: true mantém números grandes (CNPJ) inteiros; CSV é lido como texto para não perder zeros nem acentos.
// conteudo: ArrayBuffer (xlsx/xls) ou string (csv)
function linhasDaPlanilha(XLSX, conteudo, ehCsv) {
  const wb = ehCsv ? XLSX.read(conteudo, { type: 'string', raw: true }) : XLSX.read(conteudo);
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { raw: true, defval: '' });
}

// Já existe envio da mesma campanha, tipo e data?
function envioRepetido(envios, novo) {
  return envios.some(e => U.normalizarTexto(e.campanha) === U.normalizarTexto(novo.campanha)
    && e.tipo === novo.tipo && e.data_sorteio === novo.data_sorteio);
}

if (typeof module !== 'undefined') module.exports = { campoDoCabecalho, lerPosicao, processarLinhas, envioRepetido, linhasDaPlanilha };
