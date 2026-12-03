// Mascote do topo: qual pose mostrar e, no navegador, a troca entre elas.

const POSES_REPOUSO = ['apontando', 'bracos-cruzados', 'relogio', 'acenando', 'joinha'];
const POSE_DA_ACAO = { explorar: 'apontando', balconista: 'joinha', loja: 'acenando', clique: 'aplaudindo' };

// null = nenhuma ação: segue o ciclo de repouso
const poseParaAcao = acao => POSE_DA_ACAO[acao] || null;

const proximaPoseRepouso = atual => POSES_REPOUSO[(POSES_REPOUSO.indexOf(atual) + 1) % POSES_REPOUSO.length];

if (typeof module !== 'undefined') module.exports = { POSES_REPOUSO, poseParaAcao, proximaPoseRepouso };
