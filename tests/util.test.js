const test = require('node:test');
const assert = require('node:assert/strict');
const u = require('../js/util.js');

test('documento completa zeros que o Excel removeu', () => {
  assert.equal(u.documento(9876543229, 11), '09876543229');
  assert.equal(u.documento('098.765.432-29', 11), '09876543229');
  assert.equal(u.documento('', 11), '');
  assert.equal(u.documento(1234567000195, 14), '01234567000195');
});

test('cpfValido e cnpjValido', () => {
  assert.equal(u.cpfValido('123.456.789-09'), true);
  assert.equal(u.cpfValido('111.111.111-11'), false);
  assert.equal(u.cnpjValido('11.222.333/0001-81'), true);
  assert.equal(u.cnpjValido('11.222.333/0001-82'), false);
});

test('mascararCpf mostra só o final', () => {
  assert.equal(u.mascararCpf('12345678909'), '***.***.789-09');
});

test('emailLoja ignora pontuação do CNPJ', () => {
  assert.equal(u.emailLoja('11.222.333/0001-81'), '11222333000181@lojas.campanhascoper.com.br');
  assert.equal(u.emailLoja('11222333000181'), '11222333000181@lojas.campanhascoper.com.br');
});

test('lerValor reconhece reais e recusa texto', () => {
  assert.equal(u.lerValor('R$ 200'), 200);
  assert.equal(u.lerValor('200'), 200);
  assert.equal(u.lerValor('1.500,00'), 1500);
  assert.equal(u.lerValor('R$ 1.500'), 1500);
  assert.equal(u.lerValor('200,50'), 200.5);
  assert.equal(u.lerValor('Kit Principia'), null);
  assert.equal(u.lerValor(''), null);
});

test('totalEmDinheiro soma só valores', () => {
  assert.equal(u.totalEmDinheiro([{ valor: 200 }, { valor: null }, { valor: 150.5 }]), 350.5);
  assert.equal(u.totalEmDinheiro([]), 0);
});

test('fmtReais formata em real', () => {
  assert.equal(u.fmtReais(1500).replace(/\u00a0/g, ' '), 'R$ 1.500,00');
});

test('nomesDiferentes ignora acento, caixa e espaços', () => {
  assert.equal(u.nomesDiferentes('Ana Clara da Costa Cordeiro', 'ANA CLARA DA COSTA  CORDEIRO '), false);
  assert.equal(u.nomesDiferentes('Jéssica', 'JESSICA'), false);
  assert.equal(u.nomesDiferentes('Jessica', 'Dejanira'), true);
});

test('fmtData converte data do banco sem mexer no fuso', () => {
  assert.equal(u.fmtData('2026-09-17'), '17/09/2026');
  assert.equal(u.fmtData('2026-01-01T00:00:00+00:00'), '01/01/2026');
});
