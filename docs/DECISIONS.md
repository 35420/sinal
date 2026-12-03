# Decisões

Registro de escolhas feitas quando o pedido estava ambíguo. Formato: data, decisão, motivo.

## 2026-11-26 — Fase 0

1. **Publicação na Vercel** (não GitHub Pages). Motivo: suporta rotas de SPA sem
   truque de 404 e tem HTTPS automático. Analytics da Vercel ficam desligados.
2. **"Pele" e "Corpo todo" ficam como botões ao lado do mapa**, não como áreas do
   desenho. Motivo: não têm um lugar único no corpo.
3. **Avançar sozinho só depois de tocar um botão** (intensidade e tempo). Motivo:
   o toque é uma ação esperada; Voltar e a revisão permitem corrigir.
4. **Sem senha ou bloqueio no MVP.** Motivo: em urgência, senha atrapalha. O risco
   do celular compartilhado é explicado ao usuário.
5. **Licenças separadas**: código com licença própria e pictogramas/conteúdo
   em CC BY-NC-SA (exigência do ARASAAC). Pendente: confirmar licença do código.
6. **Telas extras no código**: `features/about` e `features/onboarding`, para manter
   cada tela em sua pasta.
7. **Conteúdo de saúde com campo de revisão** (`review: "pending"`), separado do
   status do vídeo, porque texto e vídeo são revisados por pessoas diferentes.
8. **Informações externas** (Chamar 192, Decreto 5.626/2005) serão conferidas na
   fonte oficial na Fase 4/5, com data registrada aqui.

## 2026-11-26 — Respostas pendentes da Fase 0 (o "ok" veio sem resposta às perguntas)

Adotei o caminho mais simples, que pode ser revisto:

9. **Licença do código: MIT.** Pictogramas e conteúdo seguem em CC BY-NC-SA
   (arquivo LICENSE-CONTENT.md na fase de publicação).
10. **Validação com pessoas surdas e profissionais:** considero que ainda não há
    ninguém disponível. Todo conteúdo nasce `pending` e o README declara isso.
11. **"Surdo(a)"** fica como está no MVP. Deixar a pessoa escolher a forma no
    cartão fica como próximo passo.

## 2026-11-26 — Fase 1

12. **TypeScript 6.0 em vez de 7.0** e **ESLint 9 em vez de 10.** O typescript-eslint
    aceita TypeScript só até a versão 6.0, e o plugin jsx-a11y aceita ESLint só até a 9.
    Voltar a checar quando eles forem atualizados.
13. **Fonte pelo pacote @fontsource/atkinson-hyperlegible**, não arquivos manuais em
    public/fonts. O resultado é o mesmo: os arquivos são copiados para o build e
    servidos pelo próprio site, sem Google Fonts. A pasta public/fonts fica vazia.
14. **Atualização do app por pedido (`registerType: 'prompt'`)**, não automática.
    Uma recarga automática no meio do atendimento atrapalharia. Aparece uma faixa fixa
    "Nova versão disponível" com botão; ela não some sozinha.
15. **URLs em português** (/urgente, /explicar…). São parte da interface que a
    pessoa pode ver; o código continua em inglês. URLs nunca levam dados pessoais.
16. **Base de 16 px no html e texto em 1.125rem (18 px)**, para manter a escala
    padrão do Tailwind (gap-3 = 12 px, min-h-16 = 64 px) e respeitar o zoom.
17. **Política de segurança (CSP) e cabeçalhos no vercel.json**, só em produção:
    bloqueia qualquer script, fonte ou conexão de fora do próprio site.
18. **Ícones provisórios desenhados no projeto** (SVG simples) até os pictogramas
    do ARASAAC chegarem. O marcador tem borda tracejada para parecer provisório.

## 2026-11-26 — Fase 2

19. **Sintomas da região aparecem primeiro; os outros ficam logo abaixo, em "Outros".**
    A especificação fala em "filtrar pela região". Esconder sintomas poderia sumir
    com um alerta (ex.: falta de ar quando a pessoa marca "cabeça"). Por isso nada
    é escondido, só reordenado.
20. **Rótulos de botão com até 4 palavras** quando 3 mudariam o sentido:
    "Boca ou garganta inchada" e "Fraqueza num lado". No resumo, o texto completo
    da seção 5 é mantido ("Inchaço na boca ou garganta", "Fraqueza de um lado do corpo").
21. **Regras do resumo** (`src/lib/summary.ts`):
    - Ordem fixa dos sintomas (a do conteúdo, com dor primeiro), não a ordem dos
      toques. Assim o mesmo caso sempre gera o mesmo texto.
    - Intensidade e início vão junto do primeiro sintoma, como no exemplo da
      especificação ("Dor no peito, 8 de 10, desde hoje.").
    - A região só se junta a sintomas que têm lugar (dor, coceira, corte…). Se
      nenhum tiver, vira a frase "Local: …".
    - Campo vazio sempre vira "não informado", incluindo remédio e alergia.
22. **Continuar sempre ativo**, mesmo sem nada marcado. Travar o botão confunde quem
    não lê bem; o que ficar vazio aparece como "não informado" na revisão.
23. **"Passo X de 4" só nos passos a–d.** A revisão não conta como passo.
24. **Corrigir pela revisão volta direto para a revisão** (estado de navegação,
    não vai para a URL).
25. **Queixa salva no aparelho (IndexedDB)** para não se perder se a página
    recarregar. Ao abrir o app, se tiver 12 horas ou mais, é descartada.
    (O "Encerrar atendimento" vem na fase 3.)
26. **Escala de intensidade em grade 0–10** com número, cor de fundo clara e 5
    rostos desenhados do zero (grupos 0–1, 2–3, 4–6, 7–8, 9–10).
27. **Mapa do corpo**: as regiões do desenho funcionam por toque e por teclado
    (Espaço/Enter) e são lidas como caixas de seleção. A "Lista" é a alternativa
    equivalente, com alvos grandes, para quem não acerta olhos ou ouvidos no desenho.
28. **Desenho do corpo refeito** (pedido do usuário): silhueta humana simples, com
    ombros, mãos, pés, olhos, orelhas e cabelo; sem detalhes anatômicos.
    Olhos, orelhas e boca têm área de toque invisível maior que o desenho.
29. **Braço e perna separados por lado** (pedido do usuário): 14 regiões no lugar de 12
    ("Braço direito", "Braço esquerdo", "Perna direita", "Perna esquerda").
    De frente, o lado direito da pessoa aparece à esquerda da tela, como num espelho
    invertido. Para ninguém se confundir, o desenho mostra "Lado direito" e
    "Lado esquerdo" ao lado das pernas, nas duas vistas. O resumo diz o lado:
    "Dor no braço direito". Olhos e orelhas continuam juntos (não foi pedido).

## 2026-11-26 — Fase 3

30. **Categorias das perguntas**: Remédios e alergia, Saúde em geral, Sobre o que sente,
    Outras perguntas, e dois grupos de avisos (exames e cuidados; orientações).
31. **"NÃO" em azul, não em vermelho.** No app o vermelho fica reservado à urgência.
    Cada resposta tem cor + ícone + texto: SIM verde com ✓, NÃO azul com ✗,
    NÃO SEI neutro com ?, NÃO ENTENDI amarelo com ?.
32. **Depois de responder, volta para a lista**, que mostra a "Última resposta" em
    destaque no topo. Assim o profissional vê a resposta sem uma tela a mais.
33. **"Não entendi" também entra no histórico**, porque ajuda o profissional a saber
    o que precisa ser explicado de outro jeito. Opções: ver vídeo de novo (só quando
    houver vídeo), escrever ou desenhar, pedir intérprete (mensagem grande para o
    profissional), tentar de novo, voltar às perguntas.
34. **Busca sem acento e em qualquer ordem** ("pressao" acha "pressão").
35. **Quadro só na memória**: texto e desenho não são salvos no aparelho. Somem ao
    fechar o app ou ao encerrar o atendimento. "Limpar" pede confirmação.
36. **Encerrar atendimento** apaga queixa, histórico e quadro e mostra um aviso fixo
    no início. O cartão (fase 4) não é apagado.
37. **Histórico com a mesma regra de 12 horas** da queixa.

## 2026-11-26 — Revisão visual do app inteiro (pedido do usuário)

38. **Fundo cinza-claro (superfície) com conteúdo em cartões brancos.** Separa as áreas
    sem enfeites. As cores da seção 7 continuam as mesmas.
39. **Três tons de apoio derivados**, todos conferidos: `line` #64748B para bordas de
    controles (4.7:1 no branco), `muted` #475569 para texto secundário (7.6:1) e
    `primary-soft` #E6EEF6 para fundos de destaque (texto ink 15:1).
40. **Barra superior fixa** com Voltar sempre no mesmo lugar. No Início, ela mostra a
    marca do app. Nos passos, mostra "Passo X de 4" e uma barra de progresso (cheia ou
    vazia, não só cor). O html tem `scroll-padding`, para as barras fixas não
    esconderem o item com foco (WCAG 2.4.11).
41. **O título do Início passou a ser "O que você precisa?"**, porque a marca já
    aparece na barra.
42. **Botões grandes com ícone num quadrado e seta ">"** quando levam a outra tela.
    Os botões neutros agora são brancos com borda cinza-escura, e não mais cinza
    com borda preta.
43. **Escolhas com selo**: círculo vazio quando não marcado e círculo com ✓ quando
    marcado, além do fundo azul.
44. **Marcador de pictograma discreto** (quadrado claro com ícone), no lugar da borda
    tracejada, que deixava a tela com cara de inacabada. O status "aguardando
    pictograma" continua no conteúdo e na lista do ARASAAC.
45. **"Frente / Costas" dentro do cartão do desenho**, para o corpo aparecer mais.
46. **Telas estreitas e zoom de 200%** (pedido do usuário, a partir de uma captura em que
    "Pele" e "Corpo todo" quebravam letra por letra):
    - as listas de escolhas usam colunas que se ajustam à largura (`choice-grid`,
      mínimo de 14rem por coluna): uma coluna no celular, duas ou mais no tablet;
    - "Pele" e "Corpo todo" ficam dentro do cartão do desenho, logo abaixo do corpo;
    - quando um botão fica estreito, o pictograma e o selo sobem e o texto ocupa a linha
      inteira (consulta de contêiner). Nos botões grandes, o ícone e a seta somem e o
      texto diminui um pouco;
    - em telas baixas (altura de até 30rem), as barras fixas de cima e de baixo viram
      normais, para não cobrirem o conteúdo;
    - um teste ponta a ponta com tela de 180 px garante que não há rolagem lateral.

## 2026-11-27 — Fase 4

47. **Cartão: só o nome é obrigatório.** Os outros campos são opcionais, e campo vazio
    aparece como "não informado". Pelo menos uma forma de comunicação (começa com Libras).
48. **Erros em português simples**, mostrados ao lado de cada campo e num resumo
    "Confira:" que recebe o foco ao salvar (leitor de tela).
49. **Sem preenchimento automático do navegador** (`autoComplete="off"`), para o
    navegador não guardar dados de saúde fora do app.
50. **Cartão validado ao carregar**: se o dado salvo estiver estranho, é descartado.
    O cartão não expira; só é apagado em "Apagar tudo".
51. **"Apagar tudo" apaga cartão, queixa, respostas e quadro.** Fica só a informação de
    que a pessoa já viu as boas-vindas. Pede confirmação, com o foco em "Cancelar".
52. **Resumo do profissional usa o cartão**: alergia ("Alergia informada: …") e forma de
    comunicação ("Sou surdo(a). Uso Libras. Prefiro escrita.").
53. **Urgência em três partes na mesma tela** (mensagem; "Mostrar o que sinto"; "Pedir
    para alguém ligar 192"). Os alertas escolhidos não são salvos.
54. **"Mostrar o que sinto" lista só os 9 alertas da seção 5** ("Dor no peito" e os 8
    sintomas de alerta).
55. **Vibração ao abrir a urgência** (300 ms, pausa, 300 ms), só quando o aparelho
    permite. O iPhone não oferece vibração no navegador.
56. **Chamar 192 conferido em 27/11/2026.** Fonte: notícia da Prefeitura de Porto Alegre
    de julho de 2023 (https://prefeitura.poa.br/sms/noticias/surdos-poderao-utilizar-aplicativo-para-pedir-socorro-ao-samu).
    Ela diz que pessoas surdas podem pedir socorro ao SAMU por mensagens no app, com
    cadastro prévio. Acrescentei "(precisa de cadastro antes)" ao aviso da especificação.
    Não achei fonte mais recente: conferir de novo antes de publicar.

## 2026-11-27 — Fase 5

57. **Vídeos guardados inteiros.** O `<video>` pede o arquivo em pedaços (respostas
    206), que não podem ir para o cache. Por isso o app baixa o arquivo completo quando o
    vídeo toca bem, ou em "Baixar vídeos". O service worker responde aos pedaços a
    partir dele (`rangeRequests`, necessário no Safari/iPhone).
58. **"Baixar vídeos" só baixa vídeos gravados** (status diferente de `pending`). Hoje
    não há nenhum, então o botão aparece desativado, com explicação. Baixa um vídeo por
    vez, mostra "Baixando: X de Y", não para se um falhar e oferece "Tentar de novo".
    Pede ao navegador armazenamento persistente (`navigator.storage.persist`).
59. **Player**: sem som, dentro da página, repetindo, com capa (`/videos/<id>.jpg`),
    Tocar/Pausar, Ver de novo e Devagar 0,5x. Se a pessoa pediu menos movimento no
    aparelho, o vídeo não começa sozinho.
60. **Decreto 5.626/2005, art. 25, IX, conferido em 27/11/2026** no texto do Planalto
    (https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2005/decreto/d5626.htm). O
    inciso não aparece como revogado nem alterado. A tela traz um resumo simples e avisa
    que não é orientação jurídica.
61. **Boas-vindas com URGENTE visível**, além do "Pular": quem abre o app pela primeira
    vez numa emergência não fica preso nas telas de apresentação.
62. **Boas-vindas só no primeiro acesso.** O início decide isso depois de ler as
    preferências do IndexedDB. "Apagar tudo" não volta a mostrar as boas-vindas, mas dá
    para revê-las em Sobre.
63. **Vídeos das telas do app** (boas-vindas, direitos, privacidade) entram no conteúdo
    (`appMedia.json`) com status `pending`, como os demais.
64. **Testes ponta a ponta começam com as boas-vindas já vistas** (`tests/e2e/fixtures.ts`).
    Um arquivo de teste próprio cobre o primeiro acesso.

## 2026-11-27 — Fase 6

65. **Boas-vindas redesenhadas** (pedido do usuário): cada tela tem uma pequena cena
    montada com peças do próprio app (mostra o que a frase diz), bolinhas de progresso
    (forma e cor), título centralizado e botões fixos embaixo, com "Voltar" ao lado de
    "Continuar". Em tela estreita, a barra de cima mostra só o logo; o nome continua
    para o leitor de tela.
66. **Lighthouse rodado com o Chromium do Playwright** (porta de depuração), porque o
    Lighthouse não conseguiu abrir o navegador sozinho neste Windows. Resultado: 100 em
    acessibilidade nas 15 telas.
67. **Publicação não foi feita por mim**: precisa da conta do GitHub e da Vercel do autor.
    O passo a passo está em docs/DEPLOY.md, e o vercel.json está pronto.
68. **Licença MIT com "Autor(a) do SinalSaúde"** no lugar do nome: o autor deve trocar
    pelo próprio nome no arquivo LICENSE.
69. **Capturas de tela do README geradas por script** (`npm run screenshots`). O GIF fica
    para ser gravado à mão, porque o projeto não depende de ferramentas de vídeo.
70. **Boca e garganta separadas** (pedido do usuário: tocar na boca marcava também a
    garganta). A região "Boca e garganta" da seção 5 virou duas: "Boca" e "Garganta"
    (15 regiões). No desenho, as áreas de toque não se sobrepõem. O sintoma de alerta
    "Inchaço na boca ou garganta" continua igual. Falta de ar e tosse aparecem primeiro
    com "Garganta"; rosto torto, com "Boca".
71. **Novo formato do resumo** (pedido do usuário, a partir de "Febre, 3 de 10"):
    - "Quanto incomoda: X de 10." fica numa linha própria. O número responde à pergunta
      "Quanto incomoda?", que vale para tudo o que a pessoa sente, e não é nota de um
      sintoma. Usei "Quanto incomoda" e não "nível de dor" porque a pessoa pode não ter
      marcado dor (ex.: febre).
    - O início também ganha linha própria: "Começou hoje.", "Começou há 2 ou 3 dias.".
    - Isso muda o exemplo da especificação: "Dor no peito, 8 de 10, desde hoje." virou
      "Dor no peito. / Quanto incomoda: 8 de 10. / Começou hoje.".
72. **A região só vai junto do sintoma quando não há dúvida** (uma região só, ou um
    sintoma só). Com vários sintomas e várias regiões (ex.: febre + picada, em olhos +
    corpo todo), o app não sabe onde está cada sintoma; então escreve "Picada de animal."
    e, em outra linha, "Local: olhos e corpo todo.". Antes saía "Picada de animal nos
    olhos e no corpo todo", que podia enganar o profissional.
73. **Quadro de desenho mais fácil de usar com o dedo** (pedido do usuário): o quadro
    ocupava a largura toda e, como ele desenha ao toque, quase não sobrava onde arrastar
    a página até o botão "Limpar". Agora "Limpar" fica acima do quadro (sempre à vista)
    e o quadro tem uma moldura larga, com o aviso "Para rolar a tela, arraste por esta
    borda". A altura do quadro baixou para caber na tela junto com os botões.
74. **Quadro grande de novo** (pedido do usuário: a mudança anterior deixou o desenho
    pequeno). "Limpar" foi para a mesma linha de "Escrever / Desenhar"; a moldura ficou
    fina (12 px); o quadro ocupa a altura que sobra na tela (`100dvh - 19rem`). Num
    celular de 375 × 812, o quadro mede cerca de 332 × 508 px (antes das mudanças:
    343 × 487) e a página não precisa rolar. Com o botão só com a palavra "Limpar",
    o nome para o leitor de tela continua "Limpar desenho" / "Limpar texto".
75. **Quadro de desenho no tamanho original** (pedido do usuário): sem moldura e sem
    aviso de arrastar, largura toda e 60% da altura da tela. Fica só a mudança que
    resolveu o problema: "Limpar" ao lado de "Escrever / Desenhar", sempre à vista.

## 2026-11-27 — Reconhecimento de Libras (experimental), etapa 1

76. **Mudança de escopo** (pedido do usuário): a especificação original deixava o
    reconhecimento de sinais por câmera fora do MVP. Ele entra como **tela experimental
    separada** (`/sinais`), fora dos fluxos de atendimento, com o aviso "ainda não
    reconhece sinais" até existir um modelo treinado e medido.
77. **MediaPipe Holistic Landmarker 1.2.3 no navegador**, com o modelo e o WASM servidos
    pelo próprio app (sem CDN). A tela é carregada sob demanda e os arquivos (~28 MB) não
    entram na instalação do app; o service worker guarda depois do primeiro uso.
78. **Câmera só depois de tocar em "Ligar câmera"**, nunca ao abrir a tela. Imagem
    espelhada. Nada é gravado nem enviado.
79. **Segurança**: `Permissions-Policy` passa a permitir a câmera só para o próprio site
    (`camera=(self)`); a CSP ganha `'wasm-unsafe-eval'` (necessário para WASM). O item
    `interest-cohort` saiu (navegadores atuais não reconhecem). O `npm run preview` agora
    usa os mesmos cabeçalhos do `vercel.json`, para os testes rodarem com a CSP real.
80. **Estatísticas de uso do MediaPipe bloqueadas pela CSP.** A biblioteca tenta enviar
    dados a `odml.pa.googleapis.com` e não oferece opção para desligar. A CSP bloqueia em
    produção e no preview; no `npm run dev`, uma CSP mínima de `connect-src` faz o mesmo.
81. **Zod sem JIT** (`jitless`): evita a tentativa de `eval`, que a CSP bloqueia.
82. **Testes de câmera com a câmera falsa do Chromium.** O teste pesado (modelo real) roda
    uma vez só, no perfil de celular, com até 5 minutos. A permissão negada é simulada,
    porque o Chromium de teste não mostra a pergunta de permissão. `PW_PORT` permite rodar
    os testes num servidor próprio mesmo com outro `npm run preview` aberto.
83. **Base MINDS-Libras fica fora do projeto**, em `E:\sinalsaude-data` (pedido do usuário:
    disco E:), baixada uma pessoa por vez na etapa 2.

## 2026-11-30 — Reconhecimento de Libras, etapas 2 a 5

84. **Extração a 15 quadros por segundo** (um a cada dois) e 640 px de largura: metade do
    tempo e mais perto do que o MediaPipe alcança num celular.
85. **Downloads em paralelo (4)**: o Zenodo limita a velocidade por conexão (~1,5 MB/s);
    com 4 conexões, ~4,7 MB/s. MD5 conferido em todos os arquivos.
86. **Zips da base com defeito (>4 GB, feitos no macOS):** as posições dos arquivos "dão a
    volta" nos 32 bits. O processo conserta as posições e refaz o fim de cada arquivo.
87. **Transformer pequeno escolhido** (96,6% em pessoas não vistas) em vez da BiLSTM (90,6%).
    Avaliação por validação cruzada em 4 rodadas de 3 pessoas; o modelo final usa as 12.
88. **Limite de confiança 0,55**, por uma regra conservadora (mínimo 0,50 e ≥ 97,5% de acerto
    nas respostas), e não o 0,30 que a primeira regra (≥ 90%) dava. Motivo: a validação usa
    vídeos de estúdio; na câmera real o modelo erra mais com a mesma confiança.
89. **"Testar com um vídeo"**: a pessoa escolhe um vídeo do aparelho e o app reconhece o sinal
    (nada é enviado). O vídeo é analisado quadro a quadro, a 15 quadros/s, com um MediaPipe
    novo por vídeo e pelo processador (CPU), exatamente como na extração do treino. Isso deu
    100% de concordância com o Python em 20 vídeos reais. Antes (vídeo tocando em tempo real,
    placa de vídeo e MediaPipe reaproveitado), a concordância foi de 65%.
90. **Câmera ao vivo** continua em tempo real, com a placa de vídeo quando houver: é o uso
    real. A quantidade de quadros por sinal depende do aparelho (limitação registrada).
91. **Etapa 6 (frases) não feita**: o pedido era fazê-la só depois das etapas anteriores
    funcionarem; elas funcionam nos testes, mas ainda não foram testadas com pessoas.

## 2026-11-30 — APK Android de teste

92. **APK com Capacitor 8.6.2** (pedido do usuário), não 9.0.0, publicado no mesmo dia; uso
    uma versão com algumas semanas. O app Android é o mesmo app web em um WebView.
93. **Ferramentas fora do sistema**, em `E:\android-dev`: Java 21 (Temurin, SHA-256 conferido),
    Android SDK 36 e cache do Gradle. Nada no C:, nenhuma variável do Windows alterada.
    A licença do Android SDK foi aceita com autorização do usuário.
94. **CSP também como meta tag no index.html do build**: no APK não há cabeçalhos HTTP, e sem
    ela o MediaPipe mandaria estatísticas de uso ao Google. Vale também na Vercel (reforço).
95. **Permissão CAMERA** no manifesto, com a câmera marcada como opcional (o app instala em
    aparelhos sem câmera). O Capacitor pede a permissão na hora de ligar a câmera.
96. **APK de depuração** (assinado com a chave de teste), para instalar fora da Play Store.
    O arquivo não vai para o Git; gerar de novo com os comandos de docs/ANDROID.md.

## 2026-12-01 — Etapa 6 e abertura mais rápida da câmera

97. **Frase aproximada por regras, sem IA**: a tela mostra a glosa (sinais em maiúsculas) e uma
    frase que só acrescenta gramática do português (plural, concordância, "de"). Não inventa
    sujeito, tempo verbal, artigo nem palavra nova; um teste garante isso. Copiar leva a frase
    e a glosa juntas.
98. **Câmera mais rápida**: pré-carga do MediaPipe ao abrir a tela, permissão e carregamento em
    paralelo e "aquecimento" com uma imagem vazia. Medido: de ~14–17 s para ~2 s quando a pessoa
    toca depois de alguns segundos na tela; sem ganho tocando de imediato.
99. **Só o WASM do MediaPipe que o app usa** é copiado (~15 MB a menos no app; o arquivo APK quase não muda, porque o Android já comprimia esses arquivos).
100.  **Câmera de trás**: botão para trocar entre frente e trás, só quando há mais de uma câmera.
      Só a da frente é espelhada na tela; o modelo recebe a imagem sem espelho nas duas, igual ao
      treino. A escolha fica no `localStorage` (só preferência; sem dado pessoal).
101.  **Cópia duplicada do WASM do ONNX Runtime** retirada do build (plugin no `vite.config.ts`):
      o app carrega o de `/onnxruntime/`. Build de 58 MB para 44 MB.

## 2026-12-01 — Mais sinais de saúde (experimento)

102. **Foco em ~120 sinais de saúde, não em 1000**: não há base aberta de Libras com 1000 sinais e
     muitas pessoas. A maior (V-LIBRASIL, 1.366 sinais) tem só 3 pessoas por sinal: o modelo
     erraria demais com pessoas novas.
103. **Bases com regras restritas só no computador até autorização**: V-LIBRASIL e INES ficam em
     `E:\sinalsaude-data`; o modelo treinado com elas não vai para o APK nem para o GitHub até os
     autores responderem. Pedidos escritos e enviados ao e-mail do responsável pelo projeto.
104. **Download da V-LIBRASIL pela fonte original (UFPE)**, não pela cópia no Hugging Face: os
     autores pedem que a base não seja repassada sem permissão.
105. **YouTube não usado**: direitos dos canais, regras do YouTube e risco de rotular sinais errado.
106. **INES, variantes**: entram todas as variantes de mesmo significado (o app aprende os
     jeitos diferentes de sinalizar). Ficam de fora as de outro significado, decididas pela
     definição em português do próprio INES (ninguém da equipe sabe Libras para julgar pelo
     sinal). Vídeos de 240 px são ampliados 3x antes do MediaPipe.
107. **MediaPipe Holistic mantido** (decisão do responsável, 2026-12-01): não trocar por modelos
     separados de corpo e mãos, mesmo que calcule o rosto sem usar. Mantém treino e app iguais.

## 2026-12-01 — Correções da análise completa (8 problemas graves)

108. **Android sem backup**: `allowBackup="false"` e regras que excluem tudo do backup na nuvem e da
     cópia para outro celular. Os dados de saúde ficam só no aparelho, como o app promete.
109. **Câmera com "vez"**: desligar, trocar ou sair da tela durante a permissão ou o carregamento
     invalida o início pendente, que desliga a câmera sozinho. O teste com vídeo interrompido não
     deixa mais o reconhecimento preso no "modo vídeo". Teste ponta a ponta cobre a permissão lenta.
110. **Sinal só entra na frase com confirmação** ("Parece ser: X. Está certo?"). O app não lê o rosto
     (negação e pergunta), então a pessoa confere cada sinal. A certeza aparece em palavras
     (alta/média), não em porcentagem, que parecia garantia. Falha ao analisar vira "Não reconheci".
111. **Resultado do sinal anunciado ao leitor de tela** (área `role="status"` sempre presente).
112. **Sintoma de alerta avisa na hora**, na própria tela dos sintomas, com URGENTE e "Mostrar ao
     profissional agora". URGENTE também no cabeçalho de todas as telas internas.
113. **Aparelho compartilhado**: "Apagar meus dados deste aparelho" sempre à vista no Início, e a tela
     do profissional mostra de quem é o cartão.
114. **12 horas também com o app aberto**: confere a cada minuto e ao voltar para o app; dado vencido
     é apagado do aparelho (antes ficava guardado até a próxima resposta).
115. **3 sugestões em vez de 1** no reconhecimento, sempre com escolha da pessoa; com certeza baixa,
     "Foi algum destes?". Seguro porque nada entra na frase sem confirmação.
116. **Mão espelhada no treino: testada e desligada.** Nos sinais da MINDS em pessoas novas, o
     acerto caiu (96,9% → 95,2% com 15%, 94,1% com 50%). Canhotos: gravar exemplos de canhotos.
117. **Gravar exemplos só com pontos** (sem imagem), código sem nome e autorização confirmada na
     tela; ficam no aparelho até a pessoa enviar. Plugins oficiais `@capacitor/filesystem` 8.1.5 e
     `@capacitor/share` 8.0.3 (versões com mais de duas semanas) para enviar pelo Android.
118. **Rosto no pré-processamento (versão 2), só no modelo de teste**: pontos de olhos, orelhas e
     boca do MediaPipe Pose e as pontas dos dedos em relação ao nariz, na escala do rosto. Na MINDS
     (pessoas novas): 96,7% → 96,9% no total e 98,7% → 100% nos sinais perto do rosto. O app
     aceita as versões 1 e 2 pelo `preprocessVersion` do modelo; o publicado segue na versão 1.
119. **Fim do sinal quando o braço abaixa** (0,25 s), não só quando a mão some da imagem; mão perdida
     com o braço levantado espera 0,8 s. Sem perda de acerto (95,9% contra 96,1%) e sem a espera de 5 s.
     O rosto do MediaPipe continua ligado (decisão do responsável, 2026-12-02): custa 5 a 8% do tempo.
120. **Voltar do celular = Voltar da tela** (`src/app/deviceBack.ts`, plugin oficial `@capacitor/app`
     8.1.2). Fecha confirmação aberta, sai de parte interna, volta de tela; no Início o app vai para o
     fundo. Usa os botões da tela, não o histórico, para não ficar indo e vindo. Voltar da URGÊNCIA
     leva à tela de onde a pessoa veio.
121. **Barras do celular respeitadas** (`--safe-top`, `--safe-bottom`): o app ocupa a tela inteira e os
     cabeçalhos deixam livre a barra de hora e notificações. Ícones da barra escuros (cabeçalho branco)
     e brancos na tela URGENTE.
122. **Depois de confirmar, a tela mostra o sinal que a pessoa escolheu** (antes repetia o palpite do app).
123. **Soletrar letra por letra, só no app de teste**: 21 letras paradas lidas pela câmera; H, J, K, X, Z e
     Ç (com movimento) por botão, até haver gravações. A letra entra na palavra em construção e a
     palavra só vai para a frase com confirmação.
124. **Alfabeto treinado só com bases MIT e ODbL.** As fotos de larissadesouzacosta/libras (Kaggle,
     "Apache 2.0") são cópias de um projeto sem licença, e heitorccf é GPL 3: ficam só para medir.
125. **Sem service worker no APK.** O app inteiro já está instalado, e a cópia do service worker podia
     abrir a versão antiga depois de atualizar. `MainActivity.java` apaga a cópia deixada por APKs
     anteriores (os dados da pessoa ficam no IndexedDB, que não é tocado).
126. **Modelos com versão no endereço** (`?v=` resumo do conteúdo): o cache offline do site não conferia se
     o modelo mudou, e quem já tinha usado o reconhecimento ficaria com o antigo.

## 2026-12-02 — Tela de reconhecer, voz e palavras sugeridas

127. **Câmera em destaque.** Com a câmera ligada, o título grande e os avisos longos saem, e a imagem vai de
     ponta a ponta (até 58% da altura), sem cortar a cena. Enquadramento, "Gravando", letras e os botões
     Virar e Desligar ficam em cima da imagem; o resultado do sinal, logo embaixo, sem precisar rolar.
128. **"Falar a frase" só com voz instalada no aparelho.** A frase é dado de saúde, e o Android também
     oferece vozes pela internet. No APK, `OfflineSpeechPlugin.java` recusa qualquer voz que peça rede ou
     que não esteja instalada; no navegador, só vozes com `localService`. Sem voz em português, o app
     avisa e a frase continua na tela.
129. **Palavras sugeridas ao soletrar**, de listas do próprio app (sintomas, corpo, família, nomes comuns e
     princípios ativos). A partir de 2 letras; com 3, aceita uma letra trocada por outra que a câmera
     confunde (F/T, S/E/A, M/N, U/V/R). **Remédio só com as letras exatas**: remédios de nome parecido são
     diferentes. É sempre um botão; nada entra sozinho.
130. **Ouvir o profissional só com voz dentro do aparelho.** A conversa é dado de saúde, e o reconhecimento
     comum (do Android e do navegador) pode mandar o áudio para a internet. Só vale
     `createOnDeviceSpeechRecognizer` (Android 12+); sem ele, a pessoa escreve. O que o app ouviu **sempre**
     passa pela conferência do profissional antes de aparecer para o paciente: errar um NÃO ou um remédio é grave.
131. **A frase ouvida vira português soletrado, não Libras.** A tela mostra a frase grande e cada palavra com
     as mãos do alfabeto (fotos da base gabrielbraga2536, ODbL, com crédito). Não há avatar nem tradução: seria
     inventar sinais. A tela diz isso.
132. **Letra com movimento é só sugestão.** Os modelos de H, J, K, X e Z vêm de uma pessoa só. O app compara o
     movimento e destaca a letra parecida, mas quem coloca é a pessoa, com um toque.
133. **Sinal de saúde nunca é afirmado.** No modelo de teste, a certeza só vale nos 20 sinais da MINDS
     (`trustedLabels`). Nos de saúde ele acerta cerca de 27% na primeira sugestão e 44% entre as três, e erra
     mesmo com "certeza": o app sempre pergunta "Foi algum destes?".
134. **A prova é uma fonte inteira que o treino não viu**, repetida com outra fonte. Uma escolha feita numa prova só vale se
     a outra confirmar. "Nenhum sinal" é contado à parte, para não inflar o número.

## 2026-12-03 — Câmera em segundo plano e gravação guiada

135. **MediaPipe em segundo plano (Worker)**, com volta automática para a tela onde não funcionar. A tela deixou de
     travar; os quadros por segundo da análise ficaram iguais. Um Worker não herda a CSP do APK: a trava
     `onlySameOrigin.ts` vem antes do MediaPipe e recusa qualquer endereço de fora.
136. **Placa de vídeo ou processador: quem decide é a medição no aparelho**, por botão, e não uma lista de modelos.
     O processador só ganha se for pelo menos 15% mais rápido, porque gasta mais bateria.
137. **Mãos paradas na barriga terminam o sinal** (0,8 s), porque muita gente descansa as mãos ali. O tempo e a altura
     foram os que não cortaram nenhum sinal nos vídeos de três fontes.
138. **Gravação guiada por 30 sinais.** São os que mais importam no atendimento e vários dos que hoje falham (Dor,
     Remédio, Médico, Enjoo, Acidente, Ajudar). A lista foi escolhida por nós e **precisa da revisão** de um
     profissional de saúde e de uma pessoa surda.
139. **Exemplos guardados um a um** no aparelho e enviados em partes: uma lista única, regravada inteira a cada sinal,
     chegaria a ~100 MB com 10 pessoas. "Apagar exemplos" também apaga a cópia feita para o envio.

## 2026-12-03 — Barras do Android

140. **O tema do app vem antes do `EdgeToEdge`** (`MainActivity.java`). A janela era montada com o tema de abertura, que
     tem barra de título: sobrava uma faixa vazia entre a hora e o cabeçalho.
141. **O app é sempre claro**, mesmo com o celular em modo escuro: as telas não têm versão escura, e só a faixa da
     hora mudava de cor. A abertura usa o ícone do app em fundo branco (o logo do Capacitor saiu).
142. **Faixa lisa atrás dos botões do Android** (`NavBarBackdrop.tsx`): ao rolar, os botões do app passavam por baixo
     dos botões do celular, e um toque podia acertar o errado.

## 2026-12-03 — Publicar a versão de 187 sinais

143. **O APK de 187 sinais vai para o repositório** (`apk/` e `public/models/teste/`). O responsável informou que falou com
     os donos das bases e que eles autorizaram; o INES pediu a licença CC BY-NC-SA 4.0 no crédito. Substitui a decisão 103 para o modelo; vídeos e pontos seguem fora.
144. **Sem os modelos das letras com movimento.** São pontos de vídeos do INES, e o pedido prometia publicar só os
     números do modelo. H, J, K, X e Z ficam por toque.
145. **O padrão de `npm run build` continua com os 20 sinais**, os únicos com acerto alto. O APK é identificado como teste.
