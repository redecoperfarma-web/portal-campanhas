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

test('doBanco converte a linha da tabela campanhas para o formato do histórico', () => {
  const c = h.doBanco({ nome: 'Dahuer', inicio: '2025-10-01', fim: '2025-12-01', periodo: 'Out a Dez 2025', premio_total: '15000.00',
    premio_texto: null, logo_url: 'https://x/l.webp', imagem_url: 'https://x/c.png', logo_fundo: '#002d93', tipo: null });
  assert.deepEqual(c, { industria: 'Dahuer', inicio: '2025-10', fim: '2025-12', periodo: 'Out a Dez 2025', premio: 15000,
    premioTexto: null, logo: 'https://x/l.webp', ehLogo: true, fundo: '#002d93', tipo: null });
  const semLogo = h.doBanco({ nome: 'P', inicio: '2026-11-01', fim: '2027-01-01', periodo: 'p', premio_total: null, premio_texto: 'TVs',
    logo_url: null, imagem_url: 'https://x/c.png', logo_fundo: null, tipo: 'Lojas' });
  assert.equal(semLogo.logo, 'https://x/c.png');
  assert.equal(semLogo.ehLogo, false);
  assert.equal(semLogo.premio, null);
});

test('doBanco recusa cor de fundo que não seja #hex', () => {
  assert.equal(h.doBanco({ nome: 'a', inicio: '2025-01-01', logo_fundo: 'red;background:url(x)' }).fundo, null);
});
