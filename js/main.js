// Interatividade do portal
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Só aceita https:// e codifica caracteres que quebrariam o url(...) do CSS
  const url = u => /^https:\/\//i.test(u) ? u.replace(/[\s"'()\\]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')) : '#';
  let C = [];

  /* ---------- Menu ---------- */
  const nav = $('#nav'), voltar = $('#voltar');
  addEventListener('scroll', () => {
    nav.classList.toggle('solido', scrollY > 40);
    voltar.classList.toggle('on', scrollY > 700);
  }, { passive: true });
  $('#burger').onclick = () => nav.classList.toggle('aberto');
  $$('.nav-links a').forEach(a => a.addEventListener('click', () => nav.classList.remove('aberto')));
  voltar.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

  // Link ativo conforme a seção
  const secs = $$('.nav-links a').map(a => [a, $(a.getAttribute('href'))]).filter(([, s]) => s);
  const ioNav = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    secs.forEach(([a, s]) => a.classList.toggle('ativo', s === e.target));
  }), { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach(([, s]) => ioNav.observe(s));

  /* ---------- Revelar ao rolar ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { threshold: .15 });
  $$('.rev').forEach(el => io.observe(el));

  /* ---------- Lista de parceiros ---------- */
  const PARCEIROS = [
    ['Verão Premiado', 'https://static.tildacdn.ink/tild6233-6531-4133-a330-363835666337/2Logo_-_Vero_Premiad.png'],
    ['AF', 'https://static.tildacdn.ink/tild3563-3362-4765-a564-323731633035/1730234889_af_logo_h.webp'],
    ['Eurofarma', 'https://static.tildacdn.ink/tild6363-3863-4864-a431-346531633035/Eurofarma_logo.png'],
    ['Principia', 'https://static.tildacdn.ink/tild6561-3133-4564-b933-376263613232/principia.webp']
  ];

  /* ---------- Hero: parallax e card em destaque ---------- */
  const hero = $('#hero');
  if (!reduz && matchMedia('(pointer:fine)').matches) {
    hero.addEventListener('mousemove', e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      $$('[data-p]', hero).forEach(el => el.style.transform = `translate(${x * el.dataset.p}px, ${y * el.dataset.p}px)`);
    });
    $$('[data-tilt]').forEach(el => {
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.animation = 'none'; el.style.transform = `perspective(700px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; el.style.animation = ''; });
    });
  }
  function destaque() {
    if (!C.length) return;
    let k = 0;
    const pintar = () => {
      const c = C[k];
      $('#dest-img').style.backgroundImage = `url("${url(c.img)}")`;
      $('#dest-nome').textContent = c.nome; $('#dest-per').textContent = c.tipo + ' · ' + c.periodo;
      k = (k + 1) % C.length;
    };
    pintar(); setInterval(pintar, 4500);
  }

  /* ---------- Nossa proposta: abas ---------- */
  const abas = $('#abas-ico'), botoes = $$('button', abas);
  function abrirAba(b) {
    botoes.forEach(x => {
      const on = x === b;
      x.setAttribute('aria-selected', on);
      x.tabIndex = on ? 0 : -1;
      $('#' + x.getAttribute('aria-controls')).hidden = !on;
    });
  }
  abas.onclick = e => { const b = e.target.closest('button'); if (b) abrirAba(b); };
  abas.onkeydown = e => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!passo) return;
    const b = botoes[(botoes.indexOf(document.activeElement) + passo + botoes.length) % botoes.length];
    b.focus(); abrirAba(b);
  };

  /* ---------- Parceiros (marquee) ---------- */
  const logos = PARCEIROS.map(([n, s]) => `<img src="${s}" alt="${n}" loading="lazy">`).join('');
  $('#trilha').innerHTML = logos.repeat(6);

  /* ---------- Carrossel ---------- */
  const palco = $('#palco'), pontos = $('#pontos');
  let filtro = 'Todas', lista = [], cur = 0, pausa = false, palcoMsg = 'Carregando campanhas…';

  function montar() {
    lista = C.filter(c => filtro === 'Todas' || c.tipo === filtro);
    cur = Math.max(0, Math.min(Math.floor(lista.length / 2), lista.length - 1));
    palco.innerHTML = lista.length ? lista.map((c, i) => `
      <div class="cartao" data-i="${i}" style="background-image:url('${esc(url(c.img))}')">
        <div class="info">
          <span class="tipo">${esc(c.tipo)}</span>
          <h3>${esc(c.nome)}</h3><p>${esc(c.periodo)}</p>
          <a class="explorar" href="${esc(url(c.link))}" target="_blank" rel="noopener">Explorar</a>
        </div>
      </div>`).join('') : `<p class="palco-vazio">${esc(palcoMsg)}</p>`;
    pontos.innerHTML = lista.map((_, i) => `<i data-i="${i}"></i>`).join('');
    pos();
  }
  function pos() {
    const larg = innerWidth < 960 ? 260 : 300, passo = larg * .86;
    $$('.cartao', palco).forEach((el, i) => {
      const d = i - cur, a = Math.abs(d);
      el.style.transform = `translateX(${d * passo}px) translateZ(${-a * 110}px) rotateY(${-d * 7}deg) scale(${1 - a * .07})`;
      el.style.zIndex = 20 - a;
      el.style.opacity = a > 2 ? 0 : 1;
      el.style.pointerEvents = a > 2 ? 'none' : 'auto';
      el.classList.toggle('ativo', d === 0);
    });
    $$('i', pontos).forEach((p, i) => p.classList.toggle('on', i === cur));
  }
  const ir = i => { if (!lista.length) return; cur = (i + lista.length) % lista.length; pos(); };
  $('#prev').onclick = () => ir(cur - 1);
  $('#next').onclick = () => ir(cur + 1);
  pontos.onclick = e => { if (e.target.dataset.i) ir(+e.target.dataset.i); };
  $('#filtros').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#filtros button').forEach(x => x.classList.toggle('on', x === b));
    filtro = b.dataset.f; montar();
  };

  // Arrastar / deslizar
  let x0 = null, arrastou = false;
  palco.addEventListener('pointerdown', e => { x0 = e.clientX; arrastou = false; pausa = true; });
  addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) { arrastou = true; ir(cur + (dx < 0 ? 1 : -1)); }
    setTimeout(() => pausa = false, 4000);
  });
  palco.addEventListener('click', e => {
    if (arrastou) { e.preventDefault(); return; }
    const card = e.target.closest('.cartao');
    if (card && !card.classList.contains('ativo')) { e.preventDefault(); ir(+card.dataset.i); }
  });
  palco.tabIndex = 0;
  palco.addEventListener('keydown', e => { if (e.key === 'ArrowRight') ir(cur + 1); if (e.key === 'ArrowLeft') ir(cur - 1); });
  palco.addEventListener('mouseenter', () => pausa = true);
  palco.addEventListener('mouseleave', () => pausa = false);
  addEventListener('resize', pos);
  montar();
  window.carregarCampanhas()
    .then(l => { C = l; palcoMsg = 'Nenhuma campanha ativa no momento.'; })
    .catch(() => { palcoMsg = 'Não foi possível carregar as campanhas agora. Atualize a página em instantes.'; })
    .finally(() => { montar(); destaque(); });
  if (!reduz) setInterval(() => { if (!pausa && !document.hidden) ir(cur + 1); }, 5000);

  /* ---------- Passo a passo ---------- */
  const PASSOS = [
    ['Cadastre-se', 'Preencha seus dados. Leva menos de 2 minutos.'],
    ['Aguarde a aprovação', 'Nossa equipe confere seu cadastro e libera o seu acesso.'],
    ['Acompanhe e participe', 'Veja sua situação na área do balconista e participe das campanhas da sua equipe.']
  ];
  const passos = $('#passos');
  function passo(i) {
    $$('button', passos).forEach((b, j) => b.classList.toggle('on', i === j));
    $('#passo-t').textContent = PASSOS[i][0]; $('#passo-d').textContent = PASSOS[i][1];
  }
  passos.onclick = e => { const b = e.target.closest('button'); if (b) { passo(+b.dataset.i); } };
  $('#tg').onclick = e => e.currentTarget.classList.toggle('on');
})();
