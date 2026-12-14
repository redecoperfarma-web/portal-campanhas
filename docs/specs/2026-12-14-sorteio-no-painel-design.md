# Sorteio no painel + números da sorte — design

Data: 2026-12-14 · Status: aguardando aprovação do dono

## Por quê

Hoje o dono gera os números da sorte e sorteia num app à parte (Google AI Studio), baixa o Excel dos ganhadores e sobe esse Excel na aba **Ganhadores** do painel. Ele quer tudo dentro do portal, e quer que cada balconista e cada loja **vejam os próprios números da sorte** na área deles, mesmo que se cadastrem depois de a planilha ser enviada.

## O que o dono decidiu

1. Ao subir a planilha de cupons, o portal **gera e guarda** os números da sorte ligados ao **CPF** (aba COLABORADOR) ou ao **CNPJ** (aba CNPJ). Para isso a pessoa não precisa ter cadastro.
2. Quem se cadastra e é **aprovado** vê os seus números na área dele. A regra é a mesma dos prêmios (`meus_premios()`).
3. Na área, aparece um resumo por campanha ("Você tem 337 números da sorte na campanha PRINCIPIA"). A lista completa só abre **ao clicar**.
4. Os números levam uma **letra da campanha** na frente, no formato `P-482913`.
5. A mesma pessoa **pode ganhar mais de uma vez** no mesmo sorteio (cada cupom concorre sozinho).
6. Depois do sorteio, os números que não foram sorteados são **apagados**. Os ganhadores ficam salvos como prêmio. Isso acontece no botão **"Encerrar rodada"**, porque uma mesma planilha pode ter vários sorteios (G, M, Lojas).
7. Tudo fica numa aba nova do painel, **Sorteio**, com o fluxo do app do AI Studio: animação, lista de ganhadores, imagem PNG do resultado, Excel dos ganhadores e Excel completo.

## Não faz parte desta entrega

- Notificar ganhadores por WhatsApp ou e-mail.
- Cupons acumulados entre rodadas. Cada planilha começa do zero.
- Sorteio pela Loteria Federal ou com auditoria externa. O sorteio usa o gerador aleatório seguro do navegador (`crypto.getRandomValues`).
- Mudar a aba **Ganhadores** atual. Ela continua funcionando para quem quiser subir uma lista pronta.

## Formato da planilha (como o dono envia)

Um arquivo `.xlsx` com duas abas:

| Aba | Colunas usadas | Ignoradas |
|---|---|---|
| **CNPJ** (vale para Lojas) | CNPJ, RAZÃO SOCIAL, CATEGORIA, CUPONS | R$ LÍQUIDO FATURADO |
| **COLABORADOR** (vale para Equipes) | CNPJ, RAZÃO SOCIAL, CATEGORIA, COLABORADOR(A), CPF, CUPONS | — |

- As abas são reconhecidas pelo nome e, se o nome não bater, pelas colunas que têm (a que tem CPF é a de Equipes).
- O arquivo pode ter só uma das duas abas.
- O nome das colunas é lido sem acento e sem diferença entre maiúsculas e minúsculas, como já faz o `planilha.js`.
- CPF e CNPJ são validados com as funções de `util.js`. As linhas com erro aparecem na prévia, com o número da linha e o motivo, e não entram.
- CUPONS vazio, zero ou inválido: a linha fica de fora e aparece na prévia como aviso.
- O mesmo CPF pode aparecer em mais de uma linha (por exemplo, em duas lojas). Cada linha gera os seus números, que continuam ligados ao mesmo CPF.

## Como fica para o dono (aba Sorteio)

1. **Nova rodada**: o dono escolhe a campanha (lista de campanhas já cadastradas), informa a **letra** (sugerida pela inicial do nome, pode ser trocada, 1 ou 2 letras) e sobe o arquivo.
2. **Prévia**: o portal mostra quantos participantes e cupons há por aba e por categoria, e os erros encontrados. O botão **Gerar números da sorte** grava tudo.
3. **Rodada aberta**: mostra os totais e os botões **Baixar Excel completo** e **Excluir rodada**. Excluir serve para quando a planilha subiu errada e só funciona enquanto nada foi publicado.
4. **Sortear**: o dono escolhe o tipo (Equipes ou Lojas), a categoria (todas, G, M…), quantos ganhadores e o **prêmio de cada posição** (texto, por exemplo "R$ 200,00"; dá para copiar o mesmo prêmio para todas as posições). Clica em **Sortear agora**, vê a animação de cerca de 2,5 s e os confetes, e depois a lista de ganhadores com posição, nome, loja, categoria, CPF mascarado e número da sorte.
   - Ações: **Baixar imagem** (card 1080 px, visual Coper), **Excel dos ganhadores**, **Sortear de novo** (descarta este resultado, que ainda não foi salvo) e **Confirmar este resultado**.
   - Um resultado confirmado fica guardado na rodada. Os números sorteados ali não concorrem nos sorteios seguintes da mesma rodada.
5. **Encerrar rodada**: o portal pede confirmação ("Os X números não sorteados serão apagados. Isso não pode ser desfeito.") e, numa única operação no banco, publica os ganhadores confirmados como prêmios (um envio por tipo, com a data de hoje) e apaga todos os números da rodada.

Há só **uma rodada aberta por letra**. A mesma letra pode ser usada de novo depois que a rodada anterior for encerrada.

## Como fica para o balconista e a loja (Minha área)

Uma seção nova, **"Meus números da sorte"**, que aparece só quando há números:

```
Meus números da sorte
┌───────────────────────────────────────────┐
│ PRINCIPIA · Equipes        337 números  ▸ │
└───────────────────────────────────────────┘
   (ao clicar) P-482913  P-100245  P-733019 …
```

O balconista vê os números ligados ao CPF dele, só das rodadas de Equipes. A loja vê os números ligados ao CNPJ, só das rodadas de Lojas. Os dois só aparecem com o cadastro aprovado.

## Dados (SQL 08)

- `rodadas`: id, campanha (texto), letra, arquivo_nome, situação (`aberta` ou `encerrada`), criado_por, criado_em. Índice único em `letra` quando a situação é `aberta`.
- `numeros_sorte`: id, rodada_id (apagado em cascata), tipo (`Equipes` ou `Lojas`), codigo (`P-482913`, único), cpf (só em Equipes), cnpj, nome, razao_social, categoria.
- `resultados_sorteio`: os ganhadores confirmados de uma rodada, antes de publicar (rodada_id, tipo, categoria, posicao, codigo, cpf, cnpj, nome, razao_social, cupons, premio, valor). Os números confirmados saem do sorteio seguinte porque o código fica guardado aqui.
- RLS: só o admin lê e escreve nas três tabelas.
- `meus_numeros()`: função `security definer`, como `meus_premios()`. Devolve campanha, tipo e codigo de quem está logado e aprovado.
- `admin_encerrar_rodada(id)`: só admin. Numa transação: cria os `envios` e `premios` a partir de `resultados_sorteio`, apaga os `numeros_sorte` e os `resultados_sorteio` da rodada e marca a rodada como `encerrada`.

## Abordagens consideradas

- **A — Gerar e sortear no navegador do admin, banco só guarda (escolhida).** É como o painel já trabalha: a planilha é lida no navegador com SheetJS e a lógica fica em funções puras testadas com `npm test`. O que precisa ser tudo-ou-nada (encerrar a rodada) fica numa função SQL.
- B — Gerar e sortear dentro do banco (funções SQL). Ficaria mais "fechado", mas é mais difícil para o dono, que está começando, manter, e não daria para testar com `npm test`. Foi descartada.
- C — Continuar no AI Studio e só importar os números. Não atende ao pedido de fazer tudo no portal.

## Regras para quem for construir

- Números: 6 dígitos, de 100000 a 999999, únicos dentro da letra. Antes de gerar, o portal busca os códigos que já existem com aquela letra para não repetir. O formato é `LETRA-NNNNNN`. O limite é de cerca de 900 mil cupons por letra; se a planilha passar disso, o portal mostra um erro claro.
- Gravação em lotes de 1000 linhas. Se falhar no meio, a rodada fica para ser excluída e o portal avisa.
- Sorteio: só concorrem os números da rodada daquele tipo e categoria que ainda não estão em `resultados_sorteio`. Embaralhamento Fisher–Yates com `crypto.getRandomValues`. Se pedirem mais ganhadores do que há números, o portal mostra um erro.
- O Excel completo tem: Nº da sorte, Tipo, Categoria, Nome, CPF, Razão social, CNPJ.
- A imagem é feita com `html-to-image` (CDN), usando as cores e a fonte do portal. O CPF aparece só com os 2 últimos dígitos (`***.***.***-16`, decidido na revisão de segurança) e o CNPJ aparece inteiro. Todo sorteio, inclusive os refeitos, fica em `sorteios_log`; a rodada nasce como `gravando` e só vira `aberta` depois de gravar todos os números.
- Trocar o `?v=` de todos os `.html` ao mudar CSS ou JS. Rodar o SQL 08 antes do push. Depois do push, rodar o agente `verificador-portal-no-ar` e o `revisor-seguranca-supabase`, por causa do CPF e da LGPD.

## O que fica a critério de quem construir

O layout exato da aba Sorteio e da seção na área (seguindo o estilo atual do portal), o texto dos avisos, a animação e a divisão do código em arquivos (sugestão: `js/sorteio.js` com as funções puras e testes em `tests/sorteio.test.js`).
