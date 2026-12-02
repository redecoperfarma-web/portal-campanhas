const test = require('node:test');
const assert = require('node:assert/strict');
const p = require('../js/planilha.js');

test('campoDoCabecalho reconhece variações de escrita', () => {
  assert.equal(p.campoDoCabecalho('Nº DA SORTE'), 'numero_sorte');
  assert.equal(p.campoDoCabecalho('Razão Social'), 'razao_social');
  assert.equal(p.campoDoCabecalho('Posição'), 'posicao');
  assert.equal(p.campoDoCabecalho('CUPO'), null);
});

test('lerPosicao aceita 1, 1º, #1', () => {
  assert.equal(p.lerPosicao('1º'), 1);
  assert.equal(p.lerPosicao('#3'), 3);
  assert.equal(p.lerPosicao(2), 2);
  assert.equal(p.lerPosicao(' 2 '), 2);
  assert.equal(p.lerPosicao('primeiro'), null);
});

test('processarLinhas Equipes: separa válidas e erros', () => {
  const linhas = [
    { 'COLABORADOR': 'MARIA TESTE', 'CPF': '123.456.789-09', 'RAZÃO SOCIAL': 'FARMACIA TESTE LTDA', 'CNPJ': '11.222.333/0001-81', 'CUPONS': '12', 'POSIÇÃO': '1º', 'Nº DA SORTE': '361254', 'PRÊMIO': 'R$ 200' },
    { 'COLABORADOR': 'X', 'CPF': '111.111.111-11', 'RAZÃO SOCIAL': 'Y', 'CNPJ': '11.222.333/0001-81', 'CUPONS': '1', 'POSIÇÃO': '2', 'Nº DA SORTE': '361254', 'PRÊMIO': '' },
  ];
  const r = p.processarLinhas(linhas, 'Equipes');
  assert.equal(r.validas.length, 1);
  assert.deepEqual(r.validas[0], { cpf: '12345678909', nome: 'MARIA TESTE', razao_social: 'FARMACIA TESTE LTDA', cnpj: '11222333000181', cupons: 12, posicao: 1, numero_sorte: '361254', premio: 'R$ 200', valor: 200 });
  assert.deepEqual(r.erros, [
    { linha: 3, motivo: 'CPF inválido' },
    { linha: 3, motivo: 'PRÊMIO vazio' },
    { linha: 3, motivo: 'Nº DA SORTE repetido' },
  ]);
});

test('processarLinhas Lojas: ignora CPF e aceita prêmio em produto', () => {
  const r = p.processarLinhas([{ 'RAZÃO SOCIAL': 'FARMACIA TESTE LTDA', 'CNPJ': '01.234.567/0001-95', 'CUPONS': '5', 'POSIÇÃO': '1', 'Nº DA SORTE': '000123', 'PRÊMIO': 'Kit Principia' }], 'Lojas');
  assert.equal(r.erros.length, 0);
  assert.equal(r.validas[0].cpf, null);
  assert.equal(r.validas[0].valor, null);
  assert.equal(r.validas[0].numero_sorte, '000123');
});

test('processarLinhas completa zeros de CPF/CNPJ que viraram número no Excel', () => {
  const r = p.processarLinhas([{ 'COLABORADOR': 'ANA', 'CPF': 9876543229, 'RAZÃO SOCIAL': 'F', 'CNPJ': 1234567000195, 'CUPONS': 3, 'POSIÇÃO': 1, 'Nº DA SORTE': '9', 'PRÊMIO': '100' }], 'Equipes');
  assert.equal(r.erros.length, 0);
  assert.equal(r.validas[0].cpf, '09876543229');
  assert.equal(r.validas[0].cnpj, '01234567000195');
});

test('processarLinhas aponta campos faltando', () => {
  const r = p.processarLinhas([{ 'COLABORADOR': 'ANA', 'CPF': '', 'CNPJ': '', 'POSIÇÃO': 'x', 'Nº DA SORTE': '', 'PRÊMIO': 'R$ 10' }], 'Equipes');
  assert.deepEqual(r.erros.map(e => e.motivo), ['CPF faltando', 'CNPJ faltando', 'POSIÇÃO não reconhecida', 'Nº DA SORTE faltando']);
  assert.equal(r.validas.length, 0);
});

test('envioRepetido compara campanha sem caixa, tipo e data', () => {
  const envios = [{ campanha: 'Principia', tipo: 'Equipes', data_sorteio: '2026-09-17' }];
  assert.equal(p.envioRepetido(envios, { campanha: 'PRINCIPIA ', tipo: 'Equipes', data_sorteio: '2026-09-17' }), true);
  assert.equal(p.envioRepetido(envios, { campanha: 'PRINCIPIA', tipo: 'Lojas', data_sorteio: '2026-09-17' }), false);
});
