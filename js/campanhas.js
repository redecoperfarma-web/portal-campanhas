// Campanhas da página inicial: vêm do banco (Painel do administrador › aba Campanhas).
// Para adicionar, editar ou excluir uma campanha, use o painel — não precisa mexer no código.
// Depende de: config.js
window.carregarCampanhas = async () => {
  const r = await fetch(window.SUPABASE_URL + '/rest/v1/campanhas?select=nome,tipo,periodo,link,imagem_url&order=ordem.asc,criado_em.desc',
    { headers: { apikey: window.SUPABASE_ANON_KEY } });
  if (!r.ok) throw new Error('campanhas: ' + r.status);
  return (await r.json()).map(c => ({ nome: c.nome, tipo: c.tipo, periodo: c.periodo, link: c.link, img: c.imagem_url }));
};
