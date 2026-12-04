// Topo das páginas públicas: se a pessoa já está logada, troca "Entrar / Cadastre-se" por "Olá, Nome" (leva à área dela).
// Depende de: supabase-js, config.js, util.js, auth.js
(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const uid = session.user.id, meta = session.user.user_metadata || {};
  let nome = meta.nome || meta.responsavel || '';
  const { data: b } = await sb.from('balconistas').select('nome').eq('id', uid).maybeSingle();
  if (b?.nome) nome = b.nome;
  else {
    const { data: l } = await sb.from('lojas').select('responsavel').eq('id', uid).maybeSingle();
    if (l?.responsavel) nome = l.responsavel;
  }
  document.querySelectorAll('[data-entrar]').forEach(a => a.remove());
  document.querySelectorAll('[data-cadastro]').forEach(a => {
    a.textContent = nome ? 'Olá, ' + primeiroNome(nome) : 'Minha área';
    a.href = 'area.html';
    a.title = 'Ir para a minha área';
    a.classList.add('btn-conta');
  });
})();
