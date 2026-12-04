const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('../js/historico.js');

const amostra = [
  { industria: 'A', inicio: '2025-06', periodo: 'Jun a Ago 2025', premio: 1000 },
  { industria: 'B', inicio: '2025-10', periodo: 'Out a Dez 2025', premio: 500 },
  { industria: 'A', inicio: '2025-10', periodo: 'Out a Dez 2025', premio: null, premioTexto: 'TVs' },
  { industria: 'C', inicio: '2026-03', periodo: 'Mar a Mai 2026', premio: 250 }
];

test('resumo conta campanhas, indústrias distintas e prêmios em dinheiro', () => {
  assert.deepEqual(h.resumo(amostra), { campanhas: 4, industrias: 3, dinheiro: 1750 });
  assert.deepEqual(h.resumo([]), { campanhas: 0, industrias: 0, dinheiro: 0 });
});

test('agrupa por período, do mais recente para o mais antigo', () => {
  const g = h.agrupar(amostra);
  assert.deepEqual(g.map(x => x.periodo), ['Mar a Mai 2026', 'Out a Dez 2025', 'Jun a Ago 2025']);
  assert.equal(g[1].itens.length, 2);
  assert.equal(g[0].ano, '2026');
});

test('anos aparecem do mais recente para o mais antigo, sem repetir', () => {
  assert.deepEqual(h.anos(amostra), ['2026', '2025']);
});

test('reais formata em real brasileiro sem centavos', () => {
  assert.equal(h.reais(15000), 'R$ 15.000');
  assert.equal(h.reais(2250), 'R$ 2.250');
  assert.equal(h.reais(52050), 'R$ 52.050');
});

test('os dados reais do histórico estão completos', () => {
  for (const c of h.CAMPANHAS) {
    assert.ok(c.industria && c.logo && /^\d{4}-\d{2}$/.test(c.inicio) && c.periodo, c.industria);
    assert.ok(c.premio > 0 || c.premioTexto, c.industria);
  }
});
