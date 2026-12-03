const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../js/mascote.js');

test('cada ação tem a sua pose', () => {
  assert.equal(m.poseParaAcao('explorar'), 'apontando');
  assert.equal(m.poseParaAcao('balconista'), 'joinha');
  assert.equal(m.poseParaAcao('loja'), 'acenando');
  assert.equal(m.poseParaAcao('clique'), 'aplaudindo');
  assert.equal(m.poseParaAcao('repouso'), null);
  assert.equal(m.poseParaAcao('qualquer'), null);
});

test('ciclo de repouso dá a volta e se recupera', () => {
  assert.equal(m.proximaPoseRepouso('apontando'), 'bracos-cruzados');
  assert.equal(m.proximaPoseRepouso('joinha'), 'apontando');
  assert.equal(m.proximaPoseRepouso('aplaudindo'), 'apontando');
});
