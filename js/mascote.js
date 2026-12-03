// Mascote do topo: qual pose mostrar e, no navegador, a troca entre elas.

const POSES_REPOUSO = ['apontando', 'bracos-cruzados', 'relogio', 'acenando', 'joinha'];
const POSE_DA_ACAO = { explorar: 'apontando', balconista: 'joinha', loja: 'acenando', clique: 'aplaudindo' };

// null = nenhuma ação: segue o ciclo de repouso
const poseParaAcao = acao => POSE_DA_ACAO[acao] || null;

const proximaPoseRepouso = atual => POSES_REPOUSO[(POSES_REPOUSO.indexOf(atual) + 1) % POSES_REPOUSO.length];

// ---------- no navegador ----------
if (typeof document !== 'undefined') (() => {
  const botao = document.getElementById('mascote');
  if (!botao) return;
  const [a, b] = botao.querySelectorAll('.pose');
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const caminho = p => `img/mascote/${p}.webp`;
  let visivel = a, oculta = b, atual = 'apontando', pedida = atual, acao = null, fimClique = 0;

  // cross-fade: só troca depois que a nova pose carregou; se falhar, fica a atual
  function mostrar(pose) {
    if (!pose || pose === pedida) return;
    pedida = pose;
    const img = oculta, alvo = caminho(pose);
    const trocar = () => {
      if (pedida !== pose || img !== oculta) return;
      img.classList.add('on'); visivel.classList.remove('on');
      [visivel, oculta] = [oculta, visivel]; atual = pose;
    };
    img.onload = trocar;
    img.onerror = () => { if (pedida === pose) pedida = atual; };
    if (img.getAttribute('src') === alvo && img.complete && img.naturalWidth) trocar();
    else img.src = alvo;
  }

  document.querySelectorAll('[data-mascote]').forEach(el => {
    const entra = () => { acao = el.dataset.mascote; mostrar(poseParaAcao(acao)); };
    const sai = () => { acao = null; };
    el.addEventListener('mouseenter', entra); el.addEventListener('focus', entra);
    el.addEventListener('mouseleave', sai); el.addEventListener('blur', sai);
  });

  botao.addEventListener('click', () => {
    fimClique = Date.now() + 1800;
    mostrar('aplaudindo');
    setTimeout(() => { if (Date.now() >= fimClique) mostrar(poseParaAcao(acao) || 'apontando'); }, 1800);
  });

  if (reduz) return;
  setInterval(() => {
    if (!acao && Date.now() >= fimClique && !document.hidden) mostrar(proximaPoseRepouso(atual));
  }, 6000);

  const hero = document.getElementById('hero');
  if (hero && matchMedia('(pointer:fine)').matches) {
    hero.addEventListener('mousemove', e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      botao.style.translate = `${Math.round(x * 24)}px ${Math.round(y * 16)}px`;
    });
  }

  addEventListener('load', () => ['joinha', 'acenando', 'aplaudindo', 'bracos-cruzados', 'relogio']
    .forEach(p => { new Image().src = caminho(p); }));
})();

if (typeof module !== 'undefined') module.exports = { POSES_REPOUSO, poseParaAcao, proximaPoseRepouso };
