# Topo da página com o mascote — desenho curto

Data: 2026-12-03 · Tamanho: mudança pequena (só o topo do `index.html`)

## Por quê
O dono quer que o mascote da Coperfarma apareça logo no início da página e dê vida ao topo, no lugar da bola amarela. Também quer ícones modernos no lugar dos emojis e que a curva da onda termine no branco da seção seguinte.

## O que muda
1. **Mascote no lugar da bola amarela** (`.sol` sai do topo). O card "Em destaque" continua, flutuando à frente do mascote e sobrepondo um canto dele. *(Escolha minha: o pedido não dizia se o card saía; o dono pode corrigir.)*
2. **Movimento e interatividade (opção A, escolhida pelo dono):**
   - Em repouso, ele flutua de leve e troca de pose a cada ~6 s.
   - Passar o mouse ou dar foco em **Explorar campanhas** → ele aponta para o texto. Em **Sou balconista** → joinha com piscadinha. Em **Sou loja** → acenando.
   - Clique ou toque nele → aplaude e depois volta ao ciclo.
   - As poses trocam com transição suave (cross-fade) e ele acompanha o mouse com um leve deslocamento.
3. **Ícones abaixo dos botões:** os emojis 💊🏆🎁 dão lugar a 3 ícones de linha, no mesmo traço dos ícones da seção "proposta" (loja, equipe, prêmio). *(Escolha minha.)*
4. **Curva no branco:** a última camada da onda passa a ser branca (`#fff`), igual à seção seguinte, para a curva continuar sem a faixa clara.

## Poses (de `LP - Portal de Campanhas/mascote`)
As imagens com duas poses são separadas em arquivos individuais, recortadas e comprimidas em `img/mascote/`:
- apontando para o lado (avatar coper5): pose padrão e a de "Explorar"
- joinha com piscadinha (lado direito do coper4): "Sou balconista"
- acenando (lado direito do coper2): "Sou loja"
- aplaudindo (lado esquerdo do coper4): clique
- braços cruzados (lado esquerdo do coper2) e apontando o relógio (coper3): só no ciclo de repouso

## Restrições
- Mantém a identidade atual: cores, fontes, fundo azul, card, textos e botões.
- **Celular:** mascote menor, abaixo do texto; sem acompanhar o mouse; toque nele faz aplaudir.
- **Animações reduzidas no sistema:** pose fixa (apontando), sem flutuar nem trocar sozinha.
- O mascote é decorativo para leitores de tela (`alt=""`); o botão de clique tem um rótulo.
- Peso: cada pose em WebP com até ~1000 px de altura; só a pose padrão carrega de imediato, as outras depois.
- Ao mudar CSS ou JS, trocar o `?v=` nos links de todos os `.html` (cache do GitHub Pages).

## Fora do escopo
Textos novos, balão de fala, mudanças nas outras seções.

## Abordagens consideradas
- **A — poses conforme a ação (escolhida):** usa as 6 poses e a interação tem sentido.
- B — uma pose com flutuação e inclinação: mais simples, menos personalidade.
- C — A com balão de fala: mais vivo, mas exige textos novos para aprovar.

## Fica para quem constrói
A posição e o tamanho exatos do mascote e do card, os tempos das animações e o desenho exato dos 3 ícones, conferidos em 1440, 1280, 1024 e 390 px.
