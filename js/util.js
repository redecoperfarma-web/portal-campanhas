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

if (typeof module !== 'undefined') module.exports = {
  soDigitos, documento, cpfValido, cnpjValido, fmtCpf, fmtCnpj, fmtTel, mascararCpf,
  emailLoja, lerValor, totalEmDinheiro, fmtReais, normalizarTexto, nomesDiferentes, fmtData
};
