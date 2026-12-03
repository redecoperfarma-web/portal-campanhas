# Campanhas gerenciadas pelo painel do admin

**Por quê:** hoje as campanhas estão escritas no código (`js/campanhas.js`); trocar uma exige mexer no código e publicar.

**O que muda**
- Tabela `campanhas` no Supabase (nome, tipo Lojas/Equipes, período, link https, imagem) + pasta de imagens `campanhas` no Storage (pública, máx. 2 MB, JPG/PNG/WebP). Arquivo `supabase/04-campanhas.sql`, que já traz as 6 campanhas atuais.
- RLS: todos leem; só `is_admin()` cria, edita, exclui e envia imagem.
- Painel do admin › aba **Campanhas**: adicionar, **editar** (imagem opcional na edição) e excluir (com confirmação; apaga a imagem do Storage). Prévia ao vivo do card.
- Imagem do card: **600 × 880 px**, até 1 MB (aviso), máx. 2 MB (bloqueia). Proporção ou largura diferentes geram aviso, não bloqueio. O essencial na metade de cima.
- Página inicial lê do banco (REST com a chave publishable); sem campanhas ou com erro, mostra mensagem no lugar do carrossel. Valores do banco são escapados e só `https://` é aceito em link e imagem.
- Ordem: `ordem` asc e mais novas primeiro (as 6 iniciais têm ordem 1–6; novas entram com 0, antes delas).

**Fora:** reordenar pelo painel, ocultar sem excluir.
