# Página da campanha + topo com usuário logado

**Página da campanha** (`campanha.html?id=<id>`): "Explorar" no card leva a ela (antes abria o documento). Mostra imagem, tipo (Lojas/Equipes), período, "para quem", descrição, premiação (lista), como participar (lista) e o botão "Ver regulamento e manual" (link da campanha). Campos novos opcionais em `campanhas`: `descricao`, `premiacao`, `como_participar` (um item por linha) — `supabase/05-campanha-pagina.sql`. Editados na aba Campanhas do painel; vazio = bloco não aparece. Textos por `textContent`; links só `https://`.

**Topo logado** (`js/sessao.js`, na página inicial e na da campanha): com sessão ativa, "Entrar" some e "Cadastre-se" vira "Olá, <primeiro nome>" → `area.html`. Nome vem de `balconistas.nome` ou `lojas.responsavel` (RLS: só a própria linha).

**Fora:** reordenar campanhas, data do sorteio como campo próprio.
