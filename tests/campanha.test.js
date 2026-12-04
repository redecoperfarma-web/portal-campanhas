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

test('campanhaValida exige nome, tipo, período e link https', () => {
  assert.deepEqual(u.campanhaValida({ nome: 'X', tipo: 'Lojas', periodo: 'Jan/2027', link: 'https://drive.google.com/x' }), []);
  assert.equal(u.campanhaValida({ nome: ' ', tipo: 'Lojas', periodo: 'a', link: 'https://a.b' }).length, 1);
  assert.equal(u.campanhaValida({ nome: 'X', tipo: 'Outro', periodo: 'a', link: 'https://a.b' }).length, 1);
  assert.equal(u.campanhaValida({ nome: 'X', tipo: 'Equipes', periodo: '', link: 'https://a.b' }).length, 1);
  assert.equal(u.campanhaValida({ nome: 'X', tipo: 'Equipes', periodo: 'a', link: 'drive.google.com/x' }).length, 1);
  assert.equal(u.campanhaValida({ nome: 'X', tipo: 'Equipes', periodo: 'a', link: 'javascript:alert(1)' }).length, 1);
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
