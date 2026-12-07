const test = require('node:test');
const assert = require('node:assert/strict');
const u = require('../js/util.js');

const MB = 1024 * 1024;

test('conferirImagem aceita 600x880 JPG pequeno sem avisos', () => {
  assert.deepEqual(u.conferirImagem({ largura: 600, altura: 880, bytes: 300000, tipo: 'image/jpeg' }), { erros: [], avisos: [] });
});

test('conferirImagem recusa formato que não é JPG, PNG ou WebP', () => {
  const r = u.conferirImagem({ largura: 600, altura: 880, bytes: 1000, tipo: 'image/gif' });
  assert.equal(r.erros.length, 1);
});

test('conferirImagem avisa acima de 1 MB e recusa acima de 2 MB', () => {
  assert.equal(u.conferirImagem({ largura: 600, altura: 880, bytes: 1.5 * MB, tipo: 'image/png' }).avisos.length, 1);
  assert.equal(u.conferirImagem({ largura: 600, altura: 880, bytes: 1.5 * MB, tipo: 'image/png' }).erros.length, 0);
  assert.equal(u.conferirImagem({ largura: 600, altura: 880, bytes: 2.5 * MB, tipo: 'image/png' }).erros.length, 1);
});

test('conferirImagem avisa quando a proporção é diferente (imagem quadrada)', () => {
  const r = u.conferirImagem({ largura: 500, altura: 500, bytes: 1000, tipo: 'image/png' });
  assert.equal(r.erros.length, 0);
  assert.ok(r.avisos.some(a => /cortad/.test(a)));
  assert.ok(r.avisos.some(a => /borrad/.test(a)));
});

test('conferirImagem aceita o dobro do tamanho (1200x1760) sem avisos', () => {
  assert.deepEqual(u.conferirImagem({ largura: 1200, altura: 1760, bytes: 900000, tipo: 'image/webp' }).avisos, []);
});

const base = { nome: 'X', tipo: 'Lojas', periodo: 'Jan/2027', link: 'https://drive.google.com/x', inicio: '2027-01', fim: '2027-03' };

test('campanhaValida (ativa) exige nome, tipo, período, link https e meses', () => {
  assert.deepEqual(u.campanhaValida(base), []);
  assert.equal(u.campanhaValida({ ...base, nome: ' ' }).length, 1);
  assert.equal(u.campanhaValida({ ...base, tipo: 'Outro' }).length, 1);
  assert.equal(u.campanhaValida({ ...base, tipo: '' }).length, 1);
  assert.equal(u.campanhaValida({ ...base, periodo: '' }).length, 1);
  assert.equal(u.campanhaValida({ ...base, link: 'drive.google.com/x' }).length, 1);
  assert.equal(u.campanhaValida({ ...base, link: 'javascript:alert(1)' }).length, 1);
  assert.equal(u.campanhaValida({ ...base, inicio: '' }).length, 1);
  assert.equal(u.campanhaValida({ ...base, fim: '2026-12' }).length, 1);   // termina antes de começar
});

test('campanhaValida (encerrada) deixa tipo e link opcionais, mas confere se vierem', () => {
  const enc = { ...base, encerrada: true, tipo: '', link: '' };
  assert.deepEqual(u.campanhaValida(enc), []);
  assert.equal(u.campanhaValida({ ...enc, link: 'http://inseguro' }).length, 1);
  assert.equal(u.campanhaValida({ ...enc, tipo: 'Outro' }).length, 1);
  assert.equal(u.campanhaValida({ ...enc, inicio: '' }).length, 1);
});

test('periodoDosMeses escreve o período do card', () => {
  assert.equal(u.periodoDosMeses('2026-11', '2027-01'), 'Nov/2026 a Jan/2027');
  assert.equal(u.periodoDosMeses('2026-10', '2026-12'), 'Out a Dez/2026');
  assert.equal(u.periodoDosMeses('2026-05', '2026-05'), 'Mai/2026');
  assert.equal(u.periodoDosMeses('', '2026-05'), '');
});

test('periodoTerminou compara o mês de término com o mês atual', () => {
  assert.equal(u.periodoTerminou('2026-11-01', '2026-12-07'), true);
  assert.equal(u.periodoTerminou('2026-12-01', '2026-12-07'), false);
  assert.equal(u.periodoTerminou('2027-01-01', '2026-12-07'), false);
  assert.equal(u.periodoTerminou(null, '2026-12-07'), false);
});

test('extensaoImagem', () => {
  assert.equal(u.extensaoImagem('image/jpeg'), 'jpg');
  assert.equal(u.extensaoImagem('image/png'), 'png');
  assert.equal(u.extensaoImagem('image/webp'), 'webp');
});

test('linhas transforma texto em lista, ignorando linhas vazias e marcadores', () => {
  assert.deepEqual(u.linhas('1º lugar: R$ 1.000\n\n  2º lugar: R$ 500  \r\n- 3º lugar: kit\n• Brinde'), ['1º lugar: R$ 1.000', '2º lugar: R$ 500', '3º lugar: kit', 'Brinde']);
  assert.deepEqual(u.linhas(''), []);
  assert.deepEqual(u.linhas(null), []);
});

test('primeiroNome', () => {
  assert.equal(u.primeiroNome('  ana maria souza'), 'Ana');
  assert.equal(u.primeiroNome('JOÃO'), 'João');
  assert.equal(u.primeiroNome(''), '');
});
