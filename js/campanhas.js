// Campanhas da página inicial: vêm do banco (Painel do administrador › aba Campanhas).
// Para adicionar, editar ou excluir uma campanha, use o painel — não precisa mexer no código.
// Depende de: config.js
window.carregarCampanhas = async () => {
  const r = await fetch(window.SUPABASE_URL + '/rest/v1/campanhas?select=id,nome,tipo,periodo,link,imagem_url&encerrada=is.false&order=ordem.asc,criado_em.desc',
    { headers: { apikey: window.SUPABASE_ANON_KEY } });
  if (!r.ok) throw new Error('campanhas: ' + r.status);
  return (await r.json()).map(c => ({ id: c.id, nome: c.nome, tipo: c.tipo, periodo: c.periodo, link: c.link, img: c.imagem_url }));
};

// Uma campanha (página campanha.html?id=...). Devolve null se não existir.
window.carregarCampanha = async id => {
  if (!/^[0-9a-f-]{36}$/i.test(id || '')) return null;
  const r = await fetch(window.SUPABASE_URL + '/rest/v1/campanhas?select=*&id=eq.' + id,
    { headers: { apikey: window.SUPABASE_ANON_KEY } });
  if (!r.ok) throw new Error('campanha: ' + r.status);
  return (await r.json())[0] || null;
};
