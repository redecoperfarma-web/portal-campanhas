// Funções puras (sem Supabase): validação, formatação e valores.
// Funcionam no navegador (viram globais) e no Node (testes em tests/).

const soDigitos = v => String(v ?? '').replace(/\D/g, '');

// Só dígitos; se o Excel tirou zeros à esquerda (CPF/CNPJ virou número), completa.
function documento(v, tamanho) {
  const d = soDigitos(v);
  return d.length > 0 && d.length < tamanho ? d.padStart(tamanho, '0') : d;
}

function cpfValido(v) {
  const c = soDigitos(v);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[t]) return false;
  }
  return true;
}

function cnpjValido(v) {
  const c = soDigitos(v);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 12; t < 14; t++) {
    let s = 0, p = t - 7;
    for (let i = 0; i < t; i++) { s += +c[i] * p--; if (p < 2) p = 9; }
    if (((s % 11) < 2 ? 0 : 11 - (s % 11)) !== +c[t]) return false;
  }
  return true;
}

const fmtCpf = d => d.slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
const fmtCnpj = d => d.slice(0, 14).replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2');
const fmtTel = d => d.slice(0, 11).replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d{1,4})$/, '$1-$2');

const mascararCpf = cpf => '***.***.' + cpf.slice(6, 9) + '-' + cpf.slice(9);

// Login da loja: o Supabase exige e-mail, então usamos um e-mail interno a partir do CNPJ.
const emailLoja = cnpj => soDigitos(cnpj) + '@lojas.campanhascoper.com.br';

// "R$ 1.500,00" -> 1500 ; "Kit Principia" -> null
function lerValor(premio) {
  const t = String(premio ?? '').replace(/R\$/i, '').replace(/\s/g, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(t) && !/^\d+(,\d{1,2})?$/.test(t)) return null;
  return Number(t.replace(/\./g, '').replace(',', '.'));
}

const totalEmDinheiro = premios => premios.reduce((s, p) => s + (p.valor || 0), 0);

const fmtReais = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const normalizarTexto = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase().replace(/\s+/g, ' ').trim();

const nomesDiferentes = (a, b) => normalizarTexto(a) !== normalizarTexto(b);

// '2026-09-17' -> '17/09/2026' (sem usar Date, para não mudar o dia por causa do fuso)
const fmtData = s => String(s ?? '').slice(0, 10).split('-').reverse().join('/');

// ---------- Campanhas (painel do admin) ----------
// Imagem do card: 600 x 880 px (o card na tela tem 300 x 440; o dobro fica nítido no celular).
const IMG_CARD = { largura: 600, altura: 880 };
const TIPOS_IMAGEM = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const extensaoImagem = tipo => TIPOS_IMAGEM[tipo];

function conferirImagem({ largura, altura, bytes, tipo }) {
  const erros = [], avisos = [];
  const MB = 1024 * 1024;
  if (!TIPOS_IMAGEM[tipo]) erros.push('Formato não aceito. Use JPG, PNG ou WebP.');
  if (bytes > 2 * MB) erros.push(`Arquivo grande demais (${(bytes / MB).toFixed(1)} MB). O máximo é 2 MB; o ideal é até 1 MB.`);
  else if (bytes > MB) avisos.push(`Arquivo de ${(bytes / MB).toFixed(1)} MB: vai funcionar, mas o ideal é até 1 MB (a página carrega mais rápido).`);
  const certo = IMG_CARD.largura / IMG_CARD.altura;
  if (Math.abs(largura / altura - certo) / certo > 0.05)
    avisos.push(`A imagem tem ${largura} × ${altura} px. O card é vertical (${IMG_CARD.largura} × ${IMG_CARD.altura} px), então parte dela vai ser cortada. Veja a prévia.`);
  if (largura < IMG_CARD.largura)
    avisos.push(`Largura de ${largura} px é menor que ${IMG_CARD.largura} px: a imagem pode ficar borrada no celular.`);
  return { erros, avisos };
}

function campanhaValida({ nome, tipo, periodo, link, encerrada, inicio, fim }) {
  const erros = [];
  const lnk = String(link ?? '').trim();
  if (!String(nome ?? '').trim()) erros.push('Preencha o nome da campanha.');
  if (encerrada ? (tipo && !['Lojas', 'Equipes'].includes(tipo)) : !['Lojas', 'Equipes'].includes(tipo)) erros.push('Escolha o tipo: Lojas ou Equipes.');
  if (!String(periodo ?? '').trim()) erros.push('Preencha o período (ex.: Nov/2026 a Jan/2027).');
  if ((!encerrada || lnk) && !/^https:\/\/\S+$/i.test(lnk)) erros.push('O link precisa começar com https:// (copie o link de compartilhamento do Drive).');
  if (!/^\d{4}-\d{2}/.test(inicio || '') || !/^\d{4}-\d{2}/.test(fim || '')) erros.push('Preencha o mês de início e o mês de término.');
  else if (fim.slice(0, 7) < inicio.slice(0, 7)) erros.push('O mês de término não pode ser antes do mês de início.');
  return erros;
}

// "um item por linha" -> lista (tira linhas vazias e marcadores como "-", "•", "*")
const linhas = t => String(t ?? '').split(/\r?\n/).map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);

// "  ana maria" -> "Ana" ; "JOÃO" -> "João"
const primeiroNome = n => { const p = String(n ?? '').trim().split(/\s+/)[0] || ''; return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : ''; };

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
// ('2026-11', '2027-01') -> 'Nov/2026 a Jan/2027' ; ('2026-10', '2026-12') -> 'Out a Dez/2026'
function periodoDosMeses(inicio, fim) {
  if (!/^\d{4}-\d{2}/.test(inicio || '') || !/^\d{4}-\d{2}/.test(fim || '')) return '';
  const m = s => MESES[+s.slice(5, 7) - 1], a = s => s.slice(0, 4);
  if (inicio.slice(0, 7) === fim.slice(0, 7)) return `${m(inicio)}/${a(inicio)}`;
  return a(inicio) === a(fim) ? `${m(inicio)} a ${m(fim)}/${a(fim)}` : `${m(inicio)}/${a(inicio)} a ${m(fim)}/${a(fim)}`;
}

// O mês de término já passou? (compara só ano-mês)
const periodoTerminou = (fim, hoje) => !!fim && String(fim).slice(0, 7) < String(hoje).slice(0, 7);

if (typeof module !== 'undefined') module.exports = {
  soDigitos, documento, cpfValido, cnpjValido, fmtCpf, fmtCnpj, fmtTel, mascararCpf,
  emailLoja, lerValor, totalEmDinheiro, fmtReais, normalizarTexto, nomesDiferentes, fmtData,
  IMG_CARD, extensaoImagem, conferirImagem, campanhaValida, linhas, primeiroNome, periodoDosMeses, periodoTerminou
};
