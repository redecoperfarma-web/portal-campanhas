# Passo a passo — Portal Campanhas Coper

## Estrutura da pasta
```
index.html          portal (página inicial)
cadastro.html       cadastro (abas: balconista / loja)
entrar.html         login (balconista por e-mail, loja por CNPJ)
nova-senha.html     tela aberta pelo link de "esqueci minha senha"
area.html           área do participante (situação + Meus prêmios)
admin.html          painel do administrador (Cadastros / Ganhadores / Campanhas / Sorteio)
css/style.css       visual
js/campanhas.js     busca no banco as campanhas da vitrine
js/main.js          animações da página inicial
js/config.js        endereço e chave pública do Supabase
js/util.js          validação de CPF/CNPJ, formatos, valores
js/planilha.js      leitura da lista de ganhadores
js/sorteio.js       números da sorte e sorteio (regras)
js/admin-sorteio.js aba Sorteio do painel
js/auth.js          conexão com o Supabase
js/admin.js         funcionamento do painel
supabase/01-base.sql … 08-sorteio.sql            banco de dados (rodar nessa ordem, uma vez)
tests/              testes automáticos (rodar com: npm test)
```

## 1. Criar o projeto no Supabase (uma vez)
1. Entre em supabase.com > **New project**. Nome: `portal-campanhas`. Crie e **guarde** a senha do banco. Região: **South America (São Paulo)**.
2. Menu lateral **SQL Editor** > **New query**. Abra `supabase/01-base.sql` no VS Code, copie tudo, cole e clique **Run**. Deve aparecer *Success*.
3. Repita com `supabase/02-lojas.sql`, `supabase/03-premios.sql` e `supabase/04-campanhas.sql` (nessa ordem).
4. **Project Settings** (engrenagem) > **API** (ou *Data API*): copie **Project URL** e a chave **anon public**. Cole em `js/config.js`. Nunca use a chave `service_role` no site.
5. **Authentication** > **Sign In / Providers** > **Email**: deixe ligado e **desligue "Confirm email"**. Salve. (A aprovação do administrador faz o papel da confirmação.)
6. **Authentication** > **URL Configuration**: em *Redirect URLs* adicione `http://127.0.0.1:5500/**` (testes no seu computador).

## 2. Testar no seu computador
1. No VS Code, instale a extensão **Live Server**, abra a pasta `novo-portal` e clique em **Go Live** (canto inferior direito).
2. Abra `cadastro.html` e crie a **sua** conta de balconista.
3. Torne-se administrador: no SQL Editor rode (troque pelo seu e-mail):
   `insert into public.admins (user_id) select id from auth.users where email = 'SEU-EMAIL';`
4. Entre em `entrar.html`. Na sua área aparece o botão **Painel do administrador**. No painel, aprove o seu próprio cadastro.

## 3. Rotina do dia a dia

### Aprovar cadastros
Painel > **Cadastros** > escolha Balconistas ou Lojas > **Aprovar** / **Recusar**.
Se aparecer **⚠ Nome diferente do ganhador**, alguém pode ter se cadastrado com o CPF/CNPJ de outra pessoa: confira antes de aprovar. **Excluir** apaga a conta e libera o CPF/CNPJ.

### Subir os ganhadores de um sorteio
1. Na planilha do sistema, deixe **só as linhas dos ganhadores** e acrescente as colunas **POSIÇÃO**, **Nº DA SORTE** e **PRÊMIO** (copiando do resultado do sorteador). Ex.: PRÊMIO = `R$ 200` ou `Kit Principia`.
2. Painel > **Ganhadores** > escolha o **Tipo** (Equipes = ganhador por CPF; Lojas = ganhador por CNPJ), a **Campanha**, a **Data do sorteio** e o **Arquivo** (.xlsx, .xls ou .csv).
3. Confira a prévia. Linhas com problema aparecem em vermelho e **não** são salvas.
4. Clique **Salvar**. Errou? Em *Envios já feitos*, clique **Apagar envio** e suba de novo.
5. **Não guarde planilhas de ganhadores dentro da pasta do projeto** (o código fica público no GitHub).

### Fazer um sorteio no painel (aba Sorteio)
Requer o `supabase/08-sorteio.sql` rodado uma vez.
1. Painel > **Sorteio** > escolha a **Campanha**, confira a **Letra** (ex.: `P` → números `P-482913`) e escolha a planilha de cupons (abas **CNPJ** e **COLABORADOR**).
2. Confira a prévia e clique **Gerar números da sorte**. Na hora, cada balconista e cada loja aprovados já veem os seus números em *Minha área* (quem se cadastrar depois também vê).
3. Para sortear: escolha **Tipo**, **Categoria**, **Quantidade** e o **prêmio** de cada posição > **Sortear agora**. Não gostou? **Sortear de novo**. Valeu? **Confirmar este resultado**. Repita para as outras categorias.
4. No fim, **Encerrar rodada**: os ganhadores confirmados vão para *Meus prêmios* (e aparecem na aba Ganhadores) e os números não sorteados são apagados. Não dá para desfazer.
5. Planilha subiu errada? Em *Rodadas abertas*, clique **Excluir planilha** (ao lado da rodada). Isso apaga os números gerados e os ganhadores ainda não publicados; depois é só subir a planilha certa. Não mexe em rodadas já encerradas.
6. Cuidados (LGPD): o **Excel completo** traz o CPF de todo mundo — use só para conferência, não repasse por WhatsApp e apague depois do sorteio. **Encerre a rodada logo após o sorteio**: enquanto ela está aberta, o portal guarda CPF até de quem não tem cadastro. A imagem do resultado mostra só os 2 últimos dígitos do CPF.
7. Todo sorteio (inclusive os refeitos com **Sortear de novo**) fica registrado no banco (tabela `sorteios_log`), para provar a lisura se alguém contestar. Por isso, use **Sortear de novo** só por motivo real (ex.: prêmio digitado errado) e anote o motivo.

### Loja esqueceu a senha
No SQL Editor rode (troque a senha e os 14 números do CNPJ) e envie a nova senha à loja por WhatsApp:
`update auth.users set encrypted_password = crypt('NOVA-SENHA', gen_salt('bf')) where email = '00000000000000@lojas.campanhascoper.com.br';`

### Adicionar campanha na vitrine
Painel do administrador › aba **Campanhas**: preencha nome, tipo, período, link do Drive e imagem (**600 × 880 px**, até 1 MB) e clique em **Adicionar campanha**. Use **Editar** e **Excluir** na lista. Não precisa publicar o site de novo. (Requer o `supabase/04-campanhas.sql` rodado uma vez.)

### O projeto "dormiu"
O Supabase grátis pausa após ~1 semana sem nenhum acesso. Entre em supabase.com, abra o projeto e clique **Restore/Resume**. Nada é perdido.

## 4. Publicar no GitHub Pages (grátis)
1. Crie uma conta em github.com (se ainda não tiver) e um repositório **público** chamado `portal-campanhas` (sem README).
2. No terminal do VS Code, dentro da pasta `novo-portal`, rode os comandos que o GitHub mostra em *“…or push an existing repository”*:
   `git remote add origin https://github.com/SEU-USUARIO/portal-campanhas.git` e `git push -u origin main`
3. No repositório: **Settings > Pages > Source: Deploy from a branch > main / (root) > Save**. Em ~1 minuto o site fica em `https://SEU-USUARIO.github.io/portal-campanhas/`.
4. Para publicar mudanças depois: `git add -A`, `git commit -m "o que mudou"`, `git push`.
5. No Supabase > **Authentication > URL Configuration**: *Site URL* = endereço do site; em *Redirect URLs* adicione `https://SEU-USUARIO.github.io/portal-campanhas/**`.

## LGPD
O portal guarda CPF, CNPJ, WhatsApp e prêmios. Revise o Termo de Adesão para citar o uso dos dados nos sorteios e na divulgação dos prêmios. Só administradores veem CPF completo.
