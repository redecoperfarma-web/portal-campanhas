const test = require('node:test');
const assert = require('node:assert/strict');
const XLSX = require('xlsx');
const s = require('../js/sorteio.js');

// ------------------------------------------------------------ leitura
test('classificarAbas reconhece pelo nome', () => {
  const lojas = [{ CNPJ: '1' }], equipes = [{ CPF: '1' }];
  const r = s.classificarAbas([{ nome: 'CNPJ', linhas: lojas }, { nome: 'COLABORADOR', linhas: equipes }]);
  assert.equal(r.Lojas, lojas);
  assert.equal(r.Equipes, equipes);
});

test('classificarAbas reconhece pelas colunas e aceita uma aba só', () => {
  const linhas = [{ 'C.P.F.': '1', CNPJ: '2' }];
  const r = s.classificarAbas([{ nome: 'Planilha1', linhas }]);
  assert.equal(r.Equipes, linhas);
  assert.equal(r.Lojas, null);
  const r2 = s.classificarAbas([{ nome: 'Planilha1', linhas: [{ CNPJ: '2', CUPONS: 3 }] }]);
  assert.equal(r2.Equipes, null);
  assert.ok(r2.Lojas);
  assert.deepEqual(s.classificarAbas([{ nome: 'X', linhas: [{ A: 1 }] }]), { Equipes: null, Lojas: null });
});

test('processarCupons Equipes lê a linha da planilha real', () => {
  const r = s.processarCupons([{ CNPJ: '08.971.973/0001-80', 'RAZÃO SOCIAL': 'CASSIANE SCALCO & CIA LTDA ME', CATEGORIA: ' g ',
    'COLABORADOR(A)': 'CASSIANE', CPF: '083.688.159-16', CUPONS: 337 }], 'Equipes');
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.participantes, [{ tipo: 'Equipes', cpf: '08368815916', cnpj: '08971973000180', nome: 'CASSIANE',
    razao_social: 'CASSIANE SCALCO & CIA LTDA ME', categoria: 'G', cupons: 337 }]);
});

test('processarCupons aceita CNPJ numérico (zero à esquerda perdido no Excel)', () => {
  const r = s.processarCupons([{ CNPJ: 8971973000180, 'RAZÃO SOCIAL': 'X', CATEGORIA: 'M', CUPONS: '2' }], 'Lojas');
  assert.equal(r.participantes[0].cnpj, '08971973000180');
  assert.equal(r.participantes[0].cpf, null);
  assert.equal(r.participantes[0].cupons, 2);
});

test('processarCupons aponta erros com a linha', () => {
  const ok = { CNPJ: '08.971.973/0001-80', CATEGORIA: 'G', CPF: '083.688.159-16', CUPONS: 1 };
  const r = s.processarCupons([
    { ...ok, CPF: '111.111.111-11' },
    { ...ok, CUPONS: 0 },
    { ...ok, CUPONS: '' },
    { ...ok, CNPJ: '' },
    { ...ok, CATEGORIA: '' },
  ], 'Equipes');
  assert.deepEqual(r.erros, [
    { linha: 2, motivo: 'CPF inválido' },
    { linha: 3, motivo: 'CUPONS vazio ou zero' },
    { linha: 4, motivo: 'CUPONS vazio ou zero' },
    { linha: 5, motivo: 'CNPJ faltando' },
  ]);
  assert.equal(r.participantes.length, 1);
  assert.equal(r.participantes[0].categoria, 'Geral');
  const lojas = s.processarCupons([{ CNPJ: '08.971.973/0001-80', CATEGORIA: 'G', CUPONS: 1 }], 'Lojas');
  assert.deepEqual(lojas.erros, []);
});

test('sugerirLetra e letraValida', () => {
  assert.equal(s.sugerirLetra('ÉRICA'), 'E');
  assert.equal(s.sugerirLetra(' 3 principia'), 'P');
  assert.equal(s.sugerirLetra('123'), '');
  assert.equal(s.letraValida('PR'), true);
  assert.equal(s.letraValida('P'), true);
  assert.equal(s.letraValida('P1'), false);
  assert.equal(s.letraValida('PRI'), false);
  assert.equal(s.letraValida('p'), false);
});

test('resumo soma participantes e cupons por tipo e categoria', () => {
  const p = (tipo, categoria, cupons) => ({ tipo, categoria, cupons });
  assert.deepEqual(s.resumo([p('Equipes', 'G', 3), p('Equipes', 'G', 2), p('Equipes', 'M', 1), p('Lojas', 'G', 7)]), {
    Equipes: { G: { participantes: 2, cupons: 5 }, M: { participantes: 1, cupons: 1 } },
    Lojas: { G: { participantes: 1, cupons: 7 } },
  });
});

test('lerAbas devolve todas as abas do arquivo', () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['CNPJ', 'CUPONS'], ['08.971.973/0001-80', 3]]), 'CNPJ');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['CPF', 'CUPONS'], ['083.688.159-16', 2]]), 'COLABORADOR');
  const abas = s.lerAbas(XLSX, XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  assert.deepEqual(abas.map(a => a.nome), ['CNPJ', 'COLABORADOR']);
  assert.equal(abas[1].linhas[0].CUPONS, 2);
});
