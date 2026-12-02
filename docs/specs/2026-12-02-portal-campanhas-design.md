# Portal Campanhas Coper — Design

Data: 2026-12-02 · Status: para aprovação

## 1. Intenção e o porquê

A Rede Coperfarma comunica campanhas de vendas (com parceiros da indústria) para lojas e balconistas. O portal antigo é uma página no Tilda. O novo portal deve, além de divulgar as campanhas, dar a cada **balconista** e a cada **loja** uma área própria com o **histórico dos sorteios em que foi premiado**: campanha, prêmio e data.

O dono do projeto está começando do zero em programação; o projeto será construído em etapas pequenas, com cada passo explicado, para que ele consiga acompanhar e manter o site.

## 2. Como funciona o sorteio hoje (contexto, não muda)

1. A equipe extrai do sistema de controle interno uma planilha: COLABORADOR, CPF (formatado `000.000.000-00`), RAZÃO SOCIAL, CNPJ (formatado `00.000.000/0000-00`), CUPONS.
2. O sorteador próprio da Coperfarma gera um **número da sorte** por cupom (ex.: `361254`) e sorteia automaticamente. O resultado mostra campanha, data, colocação (#1, #2…) e número da sorte de cada ganhador (CPF aparece mascarado no resultado).
3. O sorteador **continua fora do portal**. Depois do sorteio, a equipe **sobe a lista de ganhadores** no portal, montada a partir da planilha (que tem CPF completo) mais as colunas copiadas à mão do resultado.

Público esperado: cerca de **150 a 250** contas.

## 3. Objetivos

- **Balconista** se cadastra (nome, CPF, CNPJ da loja, WhatsApp, e-mail, senha, aceite LGPD) e entra com e-mail + senha.
- **Loja** se cadastra (CNPJ, razão social, nome do responsável, WhatsApp, e-mail, senha, aceite LGPD) e entra com **CNPJ + senha**.
- Administrador aprova ou recusa cadastros (balconistas e lojas) dentro do site.
- Administrador sobe a lista de ganhadores de um sorteio (Excel ou CSV), indicando se a campanha é de **Equipes** ou **Lojas**, vê prévia com erros e confirma.
- Conta aprovada vê "Meus prêmios": data, campanha, colocação, número da sorte e prêmio, com total em dinheiro no topo.
  - Balconista: prêmios de campanhas de Equipes ligados ao **seu CPF**.
  - Loja: prêmios de campanhas de Lojas ligados ao **seu CNPJ**.
- Site publicado na internet, custo zero.

## 4. Fora do escopo (agora)

- Rodar o sorteio dentro do portal.
- Cadastro de campanhas pelo painel (a vitrine continua em `js/campanhas.js`).
- Avisos automáticos por WhatsApp/e-mail de aprovação ou prêmio.
- Conta editar o próprio perfil.
- Controle de pagamento/entrega do prêmio.
- Balconista ver prêmios da loja onde trabalha (e vice-versa).

## 5. O que seria fracasso mesmo funcionando (anti-objetivos)

- Uma conta conseguir ver dados ou prêmios de outra.
- Alguém tomar a conta de uma loja ou ver prêmios de outra pessoa só por saber CNPJ/CPF (por isso toda conta passa por aprovação).
- A chave `service_role` do Supabase aparecer no site.
- CPF completo exibido para quem não é admin.
- O site ficar complicado demais para o dono entender e manter.

## 6. Abordagens consideradas

### 6.1 Como construir

| | Abordagem | Prós | Contras |
|---|---|---|---|
| **A (escolhida)** | HTML/CSS/JS simples + Supabase (login, banco, segurança RLS) + GitHub Pages | Já metade pronta; R$ 0; cada arquivo é legível no VS Code; fácil de aprender | Organização do código fica mais trabalhosa se o portal crescer muito |
| B | Next.js + Supabase + Vercel | Mais estrutura para portal grande | Joga fora o feito; curva de aprendizado alta; mais peças |
| C | Tilda + Google Planilhas | Sem código | Não garante que cada um veja só os próprios dados (risco LGPD) |

Escolhida pelo dono: **A**, porque aproveita o que existe, é grátis e é o caminho mais fácil de aprender.

### 6.2 Como a loja ganha acesso

| | Opção | Prós | Contras |
|---|---|---|---|
| **A (escolhida)** | Loja se cadastra com CNPJ + senha; admin aprova | Seguro; mesmo fluxo do balconista; poucas lojas | Uma aprovação manual por loja |
| B | Admin cadastra lojas; portal gera código de 1º acesso enviado por WhatsApp | Sem aprovação depois | Mais coisas para construir (geração e envio de códigos) |
| C | Qualquer um digita o CNPJ e cria a senha | Totalmente automático | CNPJ é público: qualquer um tomaria a conta da loja |

Escolhida pelo dono: **A**.

## 7. O que já existe (`novo-portal/`)

- `index.html` + `js/main.js` + `js/campanhas.js` + `css/style.css`: página inicial pronta (hero, carrossel com filtro Lojas/Equipes, números, "como funciona", parceiros, CTA, documentos).
- `cadastro.html`, `entrar.html`, `area.html`, `js/auth.js`: cadastro do balconista com validação real de CPF/CNPJ, login, área mostrando status.
- `supabase/schema.sql`: tabela `balconistas` (CPF único e não editável), `admins`, `is_admin()`, gatilho que cria o balconista a partir dos dados do cadastro, RLS, `admin_definir_status`.
- `js/config.js` com valores de exemplo: **nada conectado ao Supabase ainda.** A pasta não é repositório git.

## 8. Decisões do dono

- Abordagem A (HTML simples + Supabase + GitHub Pages).
- Ganhador de campanha de **Equipes** identificado pelo **CPF**; de campanha de **Lojas**, pelo **CNPJ**.
- Sorteador continua separado; a equipe **sobe a lista só com os ganhadores**.
- Colunas da lista = colunas atuais + **POSIÇÃO**, **Nº DA SORTE**, **PRÊMIO**.
- Prêmio varia por campanha, então vem **linha a linha** na coluna PRÊMIO (texto livre: "R$ 200", "Kit Principia").
- Campanha, tipo (Equipes/Lojas) e data são escolhidos **uma vez na tela de envio**.
- Lojas têm login próprio com CNPJ + senha, com aprovação do admin (6.2 A).

## 9. Design

### 9.1 Contas e login

- Duas tabelas de perfil: `balconistas` (já existe) e `lojas` (nova: `id` → usuário, `cnpj` único, `razao_social`, `responsavel`, `whatsapp`, `email`, `status` pendente/aprovado/recusado, `aceitou_termos_em`, `criado_em`).
- O gatilho de novo usuário lê um campo `tipo` (`balconista` ou `loja`) nos dados do cadastro e cria a linha na tabela certa.
- **Login da loja por CNPJ:** no Supabase o login é por e-mail, então a conta da loja é criada com um e-mail interno derivado do CNPJ (ex.: `12345678000199@loja.campanhascoper`); o e-mail real da loja fica na tabela `lojas`. Na tela "Entrar" há duas abas: **Sou balconista** (e-mail + senha) e **Sou loja** (CNPJ + senha). *(Chamada minha.)*
- **Esqueci a senha:** balconista recebe e-mail do Supabase. Loja fala com a Coperfarma e o admin redefine a senha pelo painel do Supabase (passo documentado no PASSO-A-PASSO). *(Chamada minha, consequência do e-mail interno.)*
- **Confirmação de e-mail desligada**: a aprovação do admin cumpre esse papel, e evita o limite de envios do e-mail grátis do Supabase. *(Chamada minha.)*
- Só um cadastro de loja por CNPJ; só um de balconista por CPF.

### 9.2 Banco de prêmios

Tabela `envios` (uma por lista enviada): `id`, `campanha` (texto), `tipo` (`Equipes`/`Lojas`), `data_sorteio`, `arquivo_nome`, `criado_por`, `criado_em`.

Tabela `premios` (uma por ganhador): `id`, `envio_id` → `envios` (apagar o envio apaga os prêmios), `cpf` (11 dígitos; obrigatório em Equipes, vazio em Lojas), `nome`, `razao_social`, `cnpj` (14 dígitos), `cupons`, `posicao` (inteiro), `numero_sorte` (texto, preserva zeros à esquerda), `premio` (texto como veio), `valor` (número, só se o prêmio for dinheiro), `criado_em`.
- Único: (`envio_id`, `numero_sorte`) — evita duplicar linha ao reenviar.

Segurança (RLS):
- Admin: lê, insere e apaga `envios` e `premios`; lê e altera status de `balconistas` e `lojas`; pode excluir cadastros.
- Balconista **aprovado**: lê `premios` de envios tipo Equipes cujo `cpf` = seu CPF.
- Loja **aprovada**: lê `premios` de envios tipo Lojas cujo `cnpj` = seu CNPJ.
- Cada um lê só os `envios` ligados aos próprios prêmios. Ninguém além do admin escreve.

O vínculo é pelo documento, não pelo usuário: quem ganhar antes de ter conta vê o prêmio depois de se cadastrar e ser aprovado.

### 9.3 Painel do administrador (`admin.html`, novo)

Abre só para quem está em `admins`; os demais são mandados para a página inicial.

**Aba Cadastros**
- Filtro: Balconistas / Lojas; status (padrão: pendentes).
- Balconista: nome, **CPF completo** (só admin vê), CNPJ da loja, WhatsApp, e-mail, data. Aviso quando o CPF já aparece em `premios` **com nome diferente** do cadastrado (sinal de possível cadastro com CPF alheio).
- Loja: CNPJ, razão social, responsável, WhatsApp, e-mail, data. Aviso quando a razão social difere da que aparece em `premios` para aquele CNPJ.
- Botões **Aprovar**, **Recusar** e **Excluir cadastro** (excluir libera o CPF/CNPJ para o dono verdadeiro se cadastrar).

**Aba Ganhadores**
- Campos: **Tipo** (Equipes/Lojas), **Campanha** (texto com sugestões de `js/campanhas.js`, aceita campanhas antigas), **Data do sorteio**, **Arquivo** (.xlsx, .xls, .csv). Leitura no navegador com SheetJS (CDN).
- Colunas esperadas:
  - Equipes: COLABORADOR, CPF, RAZÃO SOCIAL, CNPJ, CUPONS, POSIÇÃO, Nº DA SORTE, PRÊMIO.
  - Lojas: RAZÃO SOCIAL, CNPJ, CUPONS, POSIÇÃO, Nº DA SORTE, PRÊMIO (COLABORADOR/CPF ignorados se vierem).
  - Cabeçalhos reconhecidos sem diferenciar maiúsculas, acentos e símbolos (`Nº DA SORTE` = `N DA SORTE` = `NUMERO DA SORTE`).
- Tolerância de formato: CPF/CNPJ com ou sem pontuação; CPF/CNPJ que o Excel transformou em número recebe zeros à esquerda; POSIÇÃO aceita `1`, `1º`, `#1`; Nº DA SORTE lido como texto.
- **Prévia** em tabela antes de salvar. Erros por linha: CPF inválido/faltando (Equipes), CNPJ inválido/faltando, PRÊMIO vazio, POSIÇÃO não reconhecida, Nº DA SORTE repetido. Linhas com erro não são salvas; botão: "Salvar N ganhadores (M com erro ignorados)".
- Informativo: quantos ganhadores da lista já têm conta aprovada.
- Lista de envios feitos (tipo, campanha, data, quantidade), com **Apagar envio** para corrigir engano e subir de novo.

### 9.4 Cadastro e área

- `cadastro.html`: duas abas, **Sou balconista** (formulário atual) e **Sou loja** (CNPJ, razão social, responsável, WhatsApp, e-mail, senha, aceite).
- `area.html` serve aos dois tipos:
  - Pendente ou recusado: só status e mensagem.
  - Aprovado: **Meus prêmios**
    ```
    Meus prêmios                          Total: R$ 350,00
     17/09/2026  PRINCIPIA   1º lugar · nº 361254   R$ 200,00
     20/11/2026  EUROFARMA   3º lugar · nº 936109   Kit Eurofarma
    ```
    Mais recente primeiro. Sem prêmios: "Você ainda não foi sorteado. Continue participando!"
  - Dados do cadastro abaixo (CPF mascarado para o balconista).

### 9.5 Regra do valor em dinheiro

Se PRÊMIO for valor em reais ("R$ 200", "200", "1.500,00"), `valor` recebe o número; senão fica vazio. O total soma só `valor`.

### 9.6 Etapas de construção (ordem)

1. **Ligar o Supabase**: criar projeto, rodar o schema, preencher `config.js`, desligar confirmação de e-mail, testar cadastro/login de balconista, tornar o dono admin. (Passos manuais guiados.)
2. **Contas de loja**: tabela `lojas`, aba "Sou loja" no cadastro e no login.
3. **Painel — aba Cadastros** (aprovar, recusar, excluir).
4. **Banco de prêmios** e **painel — aba Ganhadores** (upload, prévia, salvar, apagar envio).
5. **Meus prêmios** na área.
6. **Publicar**: git, GitHub, GitHub Pages, ajustar URLs no Supabase.

Cada etapa termina com um teste do dono no navegador antes da próxima.

## 10. Restrições

- Sem servidor próprio; toda proteção de dados via RLS do Supabase.
- Plano gratuito do Supabase e do GitHub Pages. Projeto gratuito do Supabase pausa após ~1 semana sem nenhum acesso; com uso semanal normal não pausa, e se pausar o dono reativa no painel do Supabase (documentar no PASSO-A-PASSO).
- Dados pessoais (CPF, WhatsApp): LGPD; o Termo de Adesão deve citar uso para sorteios e divulgação de prêmios.
- Visual segue o estilo já criado (`css/style.css`).

## 11. Chamadas minhas (o dono pode mudar)

- Total ganho no topo, somando só prêmios em dinheiro.
- Só conta **aprovada** vê prêmios.
- Confirmação de e-mail desligada.
- Login da loja com e-mail interno derivado do CNPJ; senha de loja redefinida pelo admin.
- Aviso no painel quando nome/razão social do cadastro difere do que está nos prêmios.
- Botão de excluir cadastro.
- Excel e CSV aceitos, leitura no navegador; linhas com erro ignoradas.
- "Apagar envio" como forma de corrigir (sem editar linha a linha).
- Campanha como texto com sugestões + tipo Equipes/Lojas, sem tabela de campanhas.

## 12. Deixado para quem construir

- Layout exato do painel e das abas dentro do estilo existente.
- Mensagens e textos de interface.
- Variações adicionais de escrita dos cabeçalhos.
