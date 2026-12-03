# Reconhecimento de Libras (experimental)

> **Desde 03/12/2026 o APK usa um modelo de 187 sinais** (20 confiáveis e 167 de saúde, que ainda erram muito): ver
> "App de teste". O que vem logo abaixo é do modelo menor, de 20 sinais.
>
> **Situação (30/11/2026):** etapas 1 a 5 concluídas. O app reconhece **20 sinais isolados**
> da base MINDS-Libras, com **96,6% de acurácia em pessoas que não estavam no treino**
> (validação cruzada por pessoa). É um recurso **experimental**: não traduz conversa, não foi
> testado com pessoas surdas nem com câmera de celular real, e não substitui intérprete.
> A etapa 6 (frases) tem uma versão simples por regras, sem IA (ver abaixo).

Arquitetura: câmera → pontos do corpo e das mãos (MediaPipe Holistic Landmarker) →
pré-processamento (igual no app e no treino) → modelo Transformer (ONNX) → palavra em
português, ou "Não reconheci, tente novamente".

## Resultados (etapas 2 a 5)

### Dados

- MINDS-Libras: 12 pessoas, 20 sinais, **1.158 vídeos** extraídos (alguns faltam na própria base).
- Pontos extraídos com o MediaPipe Holistic 1.2.3 em Python (mesmo modelo e versão do app),
  a 15 quadros por segundo, 640 px de largura. 61 MB de pontos; os 65 GB de vídeo foram apagados.
- Classe "Nenhum sinal": 174 trechos parados do começo ou do fim dos vídeos.
- Total: 1.332 amostras.

### Acurácia em pessoas não vistas no treino

Validação cruzada em 4 rodadas: em cada uma, 3 pessoas ficam **só** no teste.

| Modelo                  | Geral     | Só os 20 sinais | Rodadas (pessoas de teste → acurácia)                                     |
| ----------------------- | --------- | --------------- | ------------------------------------------------------------------------- |
| BiLSTM                  | 90,6%     | 89,4%           | 01/05/09 → 94,9% · 02/06/10 → 94,3% · 03/07/11 → 86,1% · 04/08/12 → 87,3% |
| **Transformer pequeno** | **96,6%** | **96,1%**       | 01/05/09 → 97,5% · 02/06/10 → 98,0% · 03/07/11 → 93,8% · 04/08/12 → 97,3% |

Escolhido: **Transformer** (2 camadas, 96 dimensões, 698 KB em ONNX).

Por pessoa (Transformer): de 90,8% (pessoa 07) a 100% (pessoas 02 e 06).

Matriz de confusão: [docs/images/confusion-transformer.png](images/confusion-transformer.png)
(BiLSTM: [confusion-bilstm.png](images/confusion-bilstm.png)).

**Sinais mais confundidos (Transformer):** Filho → Medo (11), Medo → Filho (8),
Banco → Aproveitar (5), Filho → Aproveitar (5), Filho → Nenhum sinal (4), Aluno → Vacina (2).
"Filho" é o sinal mais difícil.

### Limite de confiança ("Não reconheci")

O app só mostra a palavra se a confiança for de pelo menos **0,55**. Regra: o menor limite,
a partir de 0,50, em que pelo menos 97,5% das respostas dadas estão certas. Com 0,55, nos testes
o app responde em 98,1% dos casos e acerta 97,5% das respostas. Escolhi um limite mais
alto do que o mínimo necessário porque os vídeos da base são de estúdio (fundo verde): na
câmera real, o modelo deve errar mais com a mesma confiança.

### App = treino (paridade)

| Verificação                                                  | Resultado               |
| ------------------------------------------------------------ | ----------------------- |
| Pré-processamento TypeScript × Python (6 casos)              | diferença < 1e-9        |
| Inferência onnxruntime-web × onnxruntime Python (6 entradas) | diferença < 1e-4        |
| ONNX × PyTorch                                               | diferença 9,5e-7        |
| **App inteiro no navegador × Python, 20 vídeos reais**       | **20/20 iguais (100%)** |

O último teste (`tests/e2e/signs-real.spec.ts`) roda os vídeos pela opção "Testar com um
vídeo": MediaPipe web → pré-processamento TS → onnxruntime-web. Os 20 vídeos são da pessoa
07, que está no treino do modelo final: o teste prova que o app faz o mesmo cálculo que o
treino, **não** mede acurácia em pessoas novas (essa é a da validação cruzada).

### Latência medida

| Etapa                                                | Medida                                                   |
| ---------------------------------------------------- | -------------------------------------------------------- |
| Modelo de sinais (ONNX, processador do PC)           | 0,79 ms por sinal                                        |
| MediaPipe, vídeo de arquivo, Chromium de teste (CPU) | ~42 s para um vídeo de 4 s analisado a 15 quadros/s      |
| MediaPipe na câmera de celular                       | **não medido** (a tela mostra quadros/s e ms por quadro) |

O Chromium de teste simula a placa de vídeo por software; os números de navegador acima não
representam um celular. Medir num Android e num iPhone é o próximo passo.

### Limitações

- **Não testado com pessoas surdas, nem com câmera de celular real.** A acurácia acima é em
  vídeos de estúdio (fundo verde, boa luz, corpo inteiro). Na câmera real deve cair.
- **Só 20 sinais isolados**, quase todos sem relação com saúde (apenas vacina, banheiro, medo,
  ruim). Não traduz frases nem conversa.
- **Pessoas da base:** 12, com conhecimento "básico a avançado" de Libras (a base não diz se
  são surdas). Variação regional não está representada.
- **"Nenhum sinal"** vem só de trechos parados dos vídeos; movimentos do dia a dia (coçar,
  gesticular falando) não estão nos dados e podem virar uma palavra.
- **Na câmera ao vivo**, o número de quadros por sinal depende da velocidade do aparelho
  (o treino usou 15 por segundo). Em aparelhos lentos, a acurácia pode cair.
- O MediaPipe tenta enviar estatísticas de uso ao Google; a CSP do app bloqueia (ver abaixo).

### Como adicionar sinais novos

1. Gravar os vídeos (com autorização) numa pasta, com o nome `NNNomeDoSinal...-R.mp4`.
2. Incluir o nome em `SIGNS` (`ml/sinalsaude_ml/minds.py`) e extrair os pontos
   (`landmarks.extract_video`), salvando `.npz` como em `minds.process`.
3. Rodar `python -m sinalsaude_ml.train` e `python -m sinalsaude_ml.export`.
4. Rodar os testes (`npm test` e o teste com vídeos reais). O app lê a lista de sinais do
   `public/models/libras_signs.json`: não é preciso mudar o código do app.

## Etapa 1: câmera e pontos

**Onde:** tela `/sinais` ("Reconhecer sinais", em "Mais opções" no Início), carregada só
quando aberta (`src/features/signs/`).

| Item                | Como ficou                                                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Permissão da câmera | Só ao tocar em "Ligar câmera". Negada: explica como liberar. Sem câmera, sem suporte e erro: mensagens próprias, com "Detalhes técnicos". |
| Imagem ao vivo      | Câmera frontal, 640×480 ideal, espelhada. Pontos do corpo (branco) e das mãos (amarelo) por cima.                                         |
| Pouca luz           | Brilho médio de uma cópia 32×24 da imagem, a cada 10 quadros; abaixo de 50 (0–255) avisa.                                                 |
| Mãos fora           | Sem mãos na maior parte dos últimos 15 quadros: "Mostre as mãos". Pontos a menos de 2% da borda: "As mãos estão saindo da imagem".        |
| Corpo               | Os dois ombros (pontos 11 e 12 do Pose) com confiança ≥ 0,5 dentro da imagem.                                                             |
| Velocidade          | Quadros por segundo e milissegundos por quadro, na tela.                                                                                  |
| Privacidade         | Cada quadro é processado e descartado. Nada é gravado nem enviado.                                                                        |

**Arquivos baixados pelo app na primeira vez (servidos pelo próprio site, sem CDN):**

| Arquivo                                    | Tamanho | Origem / licença                                                                                                                           |
| ------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `models/holistic_landmarker.task`          | 13,7 MB | Hugging Face `litert-community/MediaPipe-HolisticLandmarker` (link da documentação oficial), Apache 2.0, SHA-256 `e2dab611…c3f8` conferido |
| `mediapipe/wasm/vision_wasm_internal.wasm` | 14,7 MB | `@mediapipe/tasks-vision` 1.2.3 (copiado do npm no build)                                                                                  |

Os dois ficam fora da instalação do app (precache) e são guardados pelo service worker
depois do primeiro uso, para funcionar sem internet.

### Achado importante: o MediaPipe tenta enviar estatísticas de uso ao Google

O `@mediapipe/tasks-vision` 1.2.3 cria, para **toda tarefa**, um registro de uso que tenta
enviar dados para `https://odml.pa.googleapis.com/v1/log` a cada 60 segundos (vi no
código da biblioteca: tipo de tarefa, modo e números de desempenho; não vi imagem nem
pontos). A biblioteca **não tem opção pública para desligar** isso.

Como o projeto promete que nada sai do celular:

- a CSP do app (`connect-src 'self'`) **bloqueia** o envio na Vercel e no `npm run preview`;
- no `npm run dev`, uma CSP mínima (`connect-src 'self' ws: wss:`) faz o mesmo;
- um teste ponta a ponta confere que nenhuma requisição externa chega a ser concluída e
  que a única violação de CSP é essa tentativa bloqueada.

### Testes

- Unidade: brilho, ombros, mãos na borda, janela de avisos e tradução dos erros da câmera.
- Ponta a ponta (câmera falsa do Chromium, com a CSP real):
  - liga a câmera, carrega o modelo de verdade, mede a velocidade e avisa "Mostre as mãos"
    (a imagem falsa não tem pessoa);
  - permissão negada mostra a explicação (a recusa do navegador é simulada, porque o
    Chromium de teste não mostra a pergunta de permissão);
  - axe sem falhas sérias.

### Limitações desta etapa

- **Velocidade real ainda não medida em celular.** No Chromium de teste a placa de vídeo é
  simulada por software e o carregamento leva de 1 a 4 minutos; isso não representa um
  aparelho real. Medir num Android e num iPhone (roteiro abaixo).
- O rosto (478 pontos) é calculado pelo Holistic, mas não é desenhado nem usado ainda.

### Como testar no celular

1. `npm run build` e `npm run preview -- --host`. A câmera exige HTTPS fora do
   `localhost`: no celular, use o endereço publicado (Vercel) ou um túnel HTTPS.
2. Abrir **Reconhecer sinais** → **Ligar câmera** → Permitir.
3. Conferir: pontos sobre o corpo e as mãos; avisos ao esconder as mãos, sair da imagem
   e apagar a luz; anotar a velocidade mostrada (quadros por segundo e ms por quadro).

## Base de dados: MINDS-Libras

Almeida, S. G. M.; Rezende, T. M.; Almeida, G. T. B.; Toffolo, A. C. R.; Guimarães, F. G.
_MINDS-Libras Dataset_. Zenodo, 2019. DOI: 10.5281/zenodo.2667329. Licença CC BY 4.0.

- 20 sinais, 12 pessoas sinalizadoras, 5 repetições, vídeo 1920×1080 a 30 fps, fundo chroma key.
- 64,8 GB (12 arquivos zip, 2,5 a 8,4 GB). Algumas gravações faltam (ver página no Zenodo).
- Sinais: acontecer, aluno, amarelo, América, aproveitar, bala, banco, banheiro, barulho,
  cinco, conhecer, espelho, esquina, filho, maçã, medo, ruim, sapo, vacina, vontade.

## Etapa 6: frase aproximada em português

A Libras tem gramática própria (sem artigos e preposições, verbos sem conjugação, ordem
tópico-comentário). Por isso a tela mostra **sempre os sinais reconhecidos** (glosa, em
maiúsculas) e, embaixo, uma **frase aproximada** montada por regras simples
(`src/features/signs/phrase.ts`), que só acrescentam gramática do português:

| Sinais           | Frase aproximada  | Regra                         |
| ---------------- | ----------------- | ----------------------------- |
| CINCO MAÇÃ       | Cinco maçãs.      | plural depois de número       |
| BALA AMARELO     | Bala amarela.     | concordância de gênero        |
| MEDO SAPO        | Medo de sapo.     | sentimento + coisa ganha "de" |
| CONHECER ESQUINA | Conhecer esquina. | verbo sem conjugar            |
| VACINA MEDO      | Vacina, medo.     | sem regra: palavras separadas |

O que o app **não** faz, de propósito: não acrescenta sujeito ("eu", "você"), tempo do
verbo, artigos nem palavras que não foram sinalizadas. Um teste confere que a frase só tem
as palavras sinalizadas, "de" e terminações de plural e gênero.

Não há IA nem API externa: a especificação proíbe IA generativa no app e servidores. Uma
versão com modelo de linguagem precisaria de servidor (com a chave guardada nele), de
avaliação com pessoas surdas e de cuidado para não "completar" o que não foi dito.

## Abrir a câmera mais rápido

- O MediaPipe começa a carregar **quando a tela abre**, não no toque em "Ligar câmera".
- O pedido de permissão da câmera e o carregamento correm **em paralelo**.
- Depois de carregar, o MediaPipe é **"aquecido"** com uma imagem vazia (a primeira análise
  é a mais lenta).
- Saiu a cópia do WASM que o app não usa (`vision_wasm_module_internal`): ~15 MB a menos.
- Saiu também a cópia do WASM do ONNX Runtime que o Vite colocava em `assets/` e que o app
  não usa (ele carrega o de `/onnxruntime/`): mais ~15 MB a menos. Build: de 58 MB para 44 MB. O arquivo APK quase não muda (33,5 MB), porque o Android já
  comprimia esses arquivos.

Medido (A/B, Chromium de teste, placa de vídeo simulada por software; duas rodadas):

| Quando a pessoa toca em "Ligar câmera" | Antes       | Depois        |
| -------------------------------------- | ----------- | ------------- |
| Logo que a tela abre                   | 14,9–18,6 s | 15,1–15,4 s   |
| Depois de 15 s na tela                 | 13,8–16,6 s | **2,1–2,2 s** |

Tocando imediatamente não há ganho (o carregamento ainda não terminou). Num celular os tempos
absolutos devem ser bem menores; medir no aparelho.

## Câmera da frente ou de trás

Com a câmera ligada, se o aparelho tiver mais de uma câmera, aparece o botão **"Usar câmera de
trás"** (e depois **"Usar câmera da frente"**). Serve, por exemplo, para o profissional apontar o
celular para o paciente. A escolha fica salva no aparelho.

- Só a câmera da frente aparece espelhada (como um espelho). A de trás aparece como é.
- O reconhecimento não muda: o MediaPipe recebe a imagem sem espelho nas duas câmeras, do mesmo
  jeito que nos vídeos do treino (a câmera filmando a pessoa de frente).
- A troca usa o MediaPipe já carregado, então é rápida.

## Mais sinais de saúde (experimento, só no computador)

Primeiro experimento com **sinais de saúde**. Ele levou ao modelo de 187 sinais do APK (ver "App de teste").

**Autorizações (03/12/2026):** o responsável pelo projeto informou que falou com os donos das bases e que eles
autorizaram publicar o app. O INES pediu a licença CC BY-NC-SA 4.0 no crédito do dicionário. O pedido foi para publicar **só os números do modelo**. Por isso os vídeos e os pontos
continuam só no disco `E:\sinalsaude-data`, fora do git. A coluna "Situação" mostra como estava em 01/12/2026.

| Base                    | O que tem                                          | Regras                                            | Situação                                              |
| ----------------------- | -------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------- |
| V-LIBRASIL (UFPE)       | 1.366 sinais, 3 pessoas, 1 vídeo por pessoa        | Pesquisa e ensino; não redistribuir sem permissão | Pedido escrito; download espera o site da UFPE voltar |
| Dicionário do INES      | 5.826 palavras, 1 vídeo cada (uma pessoa), 240×176 | Sem licença publicada                             | Pedido escrito (via Fala.BR); 100 vídeos baixados     |
| Apoema-Libras560 (IFAM) | 560 sinais, 7 pessoas                              | Só acadêmico; termo assinado por professor        | Pedido escrito; não dá para baixar sem o termo        |

- **Lista de sinais:** `ml/vlibrasil_saude.txt` (117 sinais da V-LIBRASIL: sintomas, corpo,
  atendimento e conversa básica).
- **INES como "quarta pessoa":** 87 desses sinais existem no INES com o mesmo nome (108 vídeos)
  e entram como mais uma pessoa.
- **Variantes:** quando o INES tem mais de um sinal para a palavra (ex.: ALERGIA1 e ALERGIA2),
  entram todos os de **mesmo significado**: são jeitos diferentes de sinalizar a mesma coisa,
  e o app aprende os dois. Ficam de fora só os de outro significado, decididos pela definição
  em português que o INES dá para cada entrada (ex.: TONTO2 = louco; CAIR2 = objeto que cai;
  OBRIGADO2 = ter o dever). Lista em `EXCLUDE`, em `ml/sinalsaude_ml/ines.py`.
- **Sinais novos do INES:** 32 que faltam na V-LIBRASIL (febre, dor, alergia, diarreia, barriga,
  estômago, injeção, exame, coceira, remédio, vacina, náusea…). Com uma pessoa só, não dá para
  medir o acerto em pessoas novas; ficam guardados até haver mais exemplos.
- **Vídeos pequenos:** os do INES têm 240 px de largura. Com 2x o MediaPipe quase não acha as
  mãos; ampliando 3x antes da análise, acha em todos os quadros com a mão levantada
  (`landmarks.py`, só para vídeos com menos de 480 px).
- **Avaliação honesta:** uma rodada por pessoa (treina com as outras, testa com ela). Mede o
  acerto de primeira (top-1) e se o sinal certo está entre as 3 ou 5 primeiras opções. Com
  poucos exemplos, o app talvez deva mostrar 3 sugestões para a pessoa confirmar.
- **YouTube:** não usado. Os vídeos são dos donos dos canais, quase sempre mostram frases (não
  sinais separados) e rotular sem saber Libras seria inventar sinais.

Comandos (cada um pula o que já fez):

```bash
ml/.venv/Scripts/python -m sinalsaude_ml.vlibrasil   # baixa da UFPE e extrai os pontos
ml/.venv/Scripts/python -m sinalsaude_ml.ines        # baixa do INES e extrai os pontos
ml/.venv/Scripts/python -m sinalsaude_ml.health      # treina e mede (só no computador)
```

## App de teste (187 sinais)

É a versão do APK em `apk/SinalSaude-teste.apk`. O modelo fica em `public/models/teste/`:

- `ml/.venv/Scripts/python -m sinalsaude_ml.test_model` treina com MINDS + INES + SignBank (+ V-LIBRASIL,
  quando houver) e grava em `public/models/teste/`.
- `npm run build:teste` usa essa pasta. Com `npm run build`, o app usa o modelo normal (MINDS, 20 sinais).
- No app de teste, o aviso diz que nos sinais de saúde ele ainda erra a maioria das vezes, e o detalhe do
  modelo mostra os números medidos, separados (20 sinais antigos e sinais de saúde).

```powershell
npm run build:teste
npx cap sync android; cd android; .\gradlew.bat assembleDebug
```

### Quanto o modelo de teste acerta (2026-12-03, 187 sinais)

São 187 sinais: os 20 da MINDS (os "antigos") e 167 de saúde e atendimento, com 1 a 3 vídeos cada.
Para medir os de saúde, uma fonte **inteira** fica fora do treino e vira a prova; junto ficam fora 3 pessoas da
MINDS. Nada da prova entra no treino, nem os trechos parados. Com 187 opções, o acaso acerta 0,5%.

| Prova                  | Saúde: 1ª sugestão | Saúde: entre as 3 | 20 antigos, pessoas novas | Parado certo |
| ---------------------- | ------------------ | ----------------- | ------------------------- | ------------ |
| SignBank fora (142 v.) | **26,8%**          | **43,0%**         | 97,5% (275 vídeos)        | 100% (36)    |
| INES fora (122 v.)     | **27,9%**          | **45,9%**         | 95,5% (288 vídeos)        | 99,6% (223)  |

Antes da correção eram 6% e 3% na primeira sugestão. Os antigos não pioraram: o modelo anterior (135 sinais) dava
96,2% no mesmo grupo de 3 pessoas da primeira linha.

**O que isso quer dizer:** nos sinais de saúde, o app erra a primeira sugestão em cerca de 7 de cada 10 vezes, e em
mais da metade o sinal certo não está nem entre os três. **Não serve para atendimento**; serve para testar a ideia e
gravar exemplos. Só dá para medir os 100 sinais que existem em duas fontes: os outros **67 nunca foram testados**. Parte dos erros pode ser variante regional do sinal.

- **Nunca afirmar sinal de saúde.** Quando o modelo tinha "certeza" num sinal de saúde, acertava só 27% a 45%.
  Por isso, fora dos 20 antigos (`trustedLabels`), o app sempre pergunta "Foi algum destes?".
- **Limite 0,40 nos antigos:** responde 90% deles, todos certos na prova; 4% dos sinais de saúde ainda são
  afirmados por engano como um dos antigos. Nada entra na frase sem a pessoa confirmar.
- **Acertou na primeira nas duas provas (18):** Agora, Cansado, Câncer, Comer, Doente, Fraco, Melhor, Morder, Nascer
  (parto), Onde, Ontem, Pai, Perigo, Pior, Pouco, Sim, Sono, Vomitar.
- **Nem entre os três, nas duas provas (36):** entre eles Dor, Remédio, Dente, Coceira, Enjoo, Acidente, Cair, Ajudar, Grave,
  Médico, Menstruar, Coluna, Orelha, Suicídio, Surdo, Obrigado. São sinais importantes: precisam de mais exemplos gravados.
- As listas completas saem em `ml/artifacts/test_model_report.json`.

**O que estava errado.** O 0% no SignBank não era corte rente do vídeo:

1. No SignBank a pessoa descansa com **as duas mãos na barriga**, e a mão que não sinaliza fica parada ali. No INES
   e na MINDS os braços ficam ao lado do corpo. Para o modelo, eram sinais diferentes.
2. No INES, 27% dos sinais são feitos com a **mão esquerda**.
3. "Nenhum sinal" vinha do começo e do fim de todo vídeo, mesmo com a mão levantada: agora só de trechos com as mãos
   abaixadas, e nunca do SignBank.
4. Os 20 antigos têm ~50 vídeos cada. A rede ficava inclinada para eles: 39% dos sinais de saúde viravam um dos 20.

**A correção** (`sign_net.py`), dentro do próprio ONNX, então o app não mudou a conta: mão em descanso vale como
ausente; sinal de mão esquerda é espelhado; começo e fim parados saem; a rede também vê a mão de perto; a resposta é a
média de 3 redes, com um desconto nos 20 antigos (escolhido na prova SignBank, confirmado na INES).

**Testado e deixado de fora**, por não ajudar: 80 quadros em vez de 40, variações mais fortes no treino, espelho
aleatório e comparar direto com os vídeos guardados (DTW). Este último parecia ganhar 6 pontos, mas só porque a conta
rápida deixava os 20 antigos fora das opções.

**Tamanho e tempo:** 4 MB (eram 0,8 MB). No computador, com um jogo aberto, 38 ms por sinal no motor do app
(o modelo publicado, 7 ms). Roda uma vez por sinal, depois que a mão para. No celular ainda não foi medido.

No modo automático, quem descansa as mãos na barriga não "abaixa a mão" para o app. Desde 2026-12-03 as mãos paradas
nessa altura também terminam o sinal (ver "Mais rápido para ler o sinal").

## Sugestões, mão espelhada e exemplos gravados (app de teste)

- **3 sugestões:** depois de cada sinal o app mostra o mais provável ("Sim, é X") e mais dois
  ("Ou é…"), além de "Nenhum destes". Com certeza baixa, em vez de afirmar, pergunta "Foi algum
  destes?". Nada entra na frase sem a pessoa escolher.
- **Mão espelhada: testada e DESLIGADA.** O treino sabe trocar esquerda ↔ direita (conferido:
  espelhar os pontos dá o mesmo que espelhar a imagem), mas nos 20 sinais da MINDS, em pessoas
  novas, o acerto caiu de 96,9% para 95,2% (15% espelhado) e 94,1% (50%). Desde 2026-12-03 o modelo de teste
  faz outra coisa: se a mão esquerda trabalha mais, o sinal é espelhado **antes** de a rede ver.
- **Gravação guiada** (`guided.ts`): o app passa por 30 sinais importantes para o atendimento, um por
  um, 5 vezes cada, do mais urgente ao menos urgente. Dá para refazer, pular, parar e continuar depois
  com o mesmo código. O app só mostra a palavra: quem sabe o sinal é a pessoa. Cada exemplo é guardado
  separado (~60 KB) e o envio vai em partes, para não travar com muita gente gravando.
- **Gravar exemplos** (só no APK de teste, em "Reconhecer sinais"): grava os **pontos** (nunca a
  imagem) de alguém fazendo um sinal escolhido, com o código da pessoa (P1, P2…, sem nome) e a
  confirmação de que ela autorizou. Fica no aparelho até tocar em **Enviar exemplos** (menu de
  compartilhar do Android). No computador, salve os arquivos em `E:\sinalsaude-data\gravados\`
  e rode `python -m sinalsaude_ml.test_model`: cada código vira mais uma pessoa no treino.
  `python -m sinalsaude_ml.recorded` mostra o resumo do que chegou.

## Rosto no reconhecimento (pré-processamento versão 2, app de teste)

Muitos sinais de saúde são feitos no rosto (testa, olho, boca, bochecha, queixo). A versão 1
só sabia onde a mão estava em relação aos ombros. A versão 2 acrescenta, antes das 2 flags:

- olhos, orelhas e cantos da boca (pontos do MediaPipe Pose, no sistema dos ombros);
- de cada mão, punho e pontas do polegar, indicador e médio **em relação ao nariz**, na escala
  do rosto (distância entre as orelhas), limitados a ±3. "Mão no queixo" dá o mesmo número em
  rosto grande ou pequeno. Sem rosto visível, zeros.

São 128 números por quadro (eram 100). Não usa a malha do rosto (expressões): isso pediria muito
mais dados por sinal. Python e app dão o mesmo resultado nas duas versões (teste de paridade).
O app lê a versão no `libras_signs.json` do modelo: o modelo publicado continua na versão 1.

Comparação (`python -m sinalsaude_ml.face_check`, MINDS, 4 rodadas, pessoas nunca vistas,
mesmas sementes, sem espelho):

|                                                       | sem rosto (v1) | com rosto (v2) |
| ----------------------------------------------------- | -------------- | -------------- |
| todos os sinais                                       | 96,7%          | 96,9%          |
| sinais perto do rosto (Amarelo, Bala, Conhecer, Maçã) | 98,7%          | 100%           |

A diferença na MINDS é pequena, dentro do acaso (3 vídeos a mais nos sinais de rosto): ela tem só 4
sinais de rosto, que já acertavam quase tudo. No modelo de teste completo (135 sinais), com 3 pessoas
nunca vistas, os 20 sinais antigos deram 96,2% com rosto (o modelo publicado, só com 20 sinais: 97,5%).
Nos sinais de saúde do INES (muitos no rosto) não dá para medir (uma pessoa por sinal); por isso o
modelo de teste usa a versão 2 sem prometer número. O app sabe **onde** a mão está no rosto, mas
**não entende a expressão** (pergunta, negação, intensidade).

## Alfabeto: letra por letra (app de teste)

Para nomes, remédios e endereços, que não têm sinal próprio. Em "Reconhecer", opção **Letra por
letra**: a pessoa levanta a mão, faz a letra e segura parada cerca de meio segundo. A letra entra na
palavra; se errou, um toque troca por outra das mais prováveis. A palavra só vai para a frase
com "Colocar na frase" (aparece como M-A-R-I-A nos sinais e MARIA na frase).

**Letras:** o modelo lê as 21 **paradas**. H, J, K, X e Z (e o Ç) têm **movimento** e são colocadas por
toque. As bases só têm a forma da mão dessas letras, e discordam entre si (o H de uma parece o K da
outra). Se a mão parece uma delas, o app pergunta qual foi; e pode **sugerir** uma pelo movimento (abaixo).

**Bases** (`E:\sinalsaude-data\alfabeto`, Kaggle, baixadas em 2026-12-02):

| base                                                 | o que é                             | licença            | uso      |
| ---------------------------------------------------- | ----------------------------------- | ------------------ | -------- |
| gabiru420/brazilian-sign-language-alphabet-landmarks | pontos, 21 letras, 1 gravação       | MIT                | treino   |
| gabrielbraga2536/libras-brazilian-sign-language      | 5.250 fotos, 26 letras, 4 gravações | ODbL               | treino   |
| heitorccf/librasign                                  | pontos, 26 letras, 1 gravação       | GPL 3              | só prova |
| larissadesouzacosta/libras                           | 4.621 fotos de 64 px, 21 letras     | sem licença válida | só prova |

A da Larissa está como Apache 2.0, mas as 4.621 fotos são cópias idênticas (mesmo hash) de
`lucaaslb/cnn-libras`, no GitHub, que não tem licença. Por isso, nada dela entra no treino. O modelo usa
só MIT e ODbL: pode ser publicado com os créditos acima.

**Acerto** nas letras paradas, média por letra (`python -m sinalsaude_ml.alphabet_train`): 99,1% na prova
heitorccf e 93,6% na larissadesouzacosta, duas bases inteiras que não estão no treino. Piores letras: F
(confunde com T), S (com E) e P. Treinar também com essas bases não melhorou. Trocando as bases de lugar,
o pior caso foi 88,8%. São **fotos**, não gente soletrando para a câmera do celular, que ainda não foi medida.

**No app inteiro** (câmera simulada: pessoa da MINDS com a mão trocada por fotos): "CASA" com fotos da
base de treino, sem erro. Com 10 fotos da base de prova: 7 certas, 2 "não tenho certeza" com a letra certa
em primeiro, 1 mão não vista, nenhuma errada.

Teste longo: 4 minutos soletrando CASA sem parar (13 quadros/s), sem letra errada nem repetida e com
memória estável; 100 s simulando um aparelho lento (3 a 4 quadros/s), sem letra repetida nem errada, com
2 letras puladas. Uma aba travou uma vez, com um jogo usando a placa de vídeo e outros navegadores de teste
abertos; não se repetiu, e a causa não foi provada.

**Como sabe que a mão parou** (`spelling.ts`): forma quase igual por 0,45 s e pelo menos 4 quadros. Na MINDS,
a mão parada varia 0,02 tamanho de mão (mediana) e em movimento, 0,20; o limite é 0,08. A mesma letra
só entra de novo se a mão mover para o lado (letra dobrada) ou sair da imagem. Mão abaixada não soletra.
Toda a normalização da mão fica dentro do modelo ONNX; mão esquerda e direita dão o mesmo resultado.

**Mais uma prova:** as 20 letras paradas dos vídeos do INES (uma pessoa, nunca no treino): 19 a 20 certas,
conforme o sorteio do treino. O único erro foi F lido como T.

**F trocado por T numa base.** Nas 50 fotos do F da gravação de 18/11 (gabrielbraga2536), o polegar está na
frente do indicador, como no T; nas outras gravações e no INES ele fica atrás. Tirar essas fotos do treino
não melhorou (F na prova larissadesouzacosta: de 43–47% para 32–42%), então o modelo ficou como estava. Na
tela "Ouvir", a foto do F é da gravação de 05/11, que está certa.

### Letras com movimento: só sugestão

> **Fora do APK desde 03/12/2026.** Os modelos destas letras são pontos tirados de vídeos do INES, e o pedido de
> autorização prometia não redistribuir nenhum trecho do dicionário. Sem eles, H, J, K, X e Z são por toque.

Quando a mão para, o app compara o caminho que ela fez no último 1,5 s com um modelo de H, J, K, X e Z
(DTW: alinha os dois caminhos mesmo em velocidades diferentes). Conta a forma da mão, para onde o punho foi
e se a mão chegou perto da câmera. Se parecer, a letra aparece em destaque **para a pessoa tocar**; nunca entra
sozinha. Sem isso, a forma final engana: no INES, o modelo das letras paradas lê o H como G (96%) e o K como R (80%).

- Código: `letterMotion.ts` e `ml/sinalsaude_ml/letter_motion.py` fazem a mesma conta (teste de paridade).
- Modelos: um vídeo por letra, **de uma pessoa só** (INES). Ficam só no disco, fora do git.
- **Alarme falso:** nenhum nas 20 letras paradas do INES (menor custo 0,34; o app sugere abaixo de 0,30) e
  nenhum em 400 trocas simuladas de uma letra parada para outra (menor custo 0,315).
- **No código do app**, com os pontos dos 25 vídeos: as 5 letras com movimento foram sugeridas (é a mesma pessoa dos
  modelos, então só mostra que o caminho todo funciona). Das 20 paradas, 3 não ficaram paradas tempo suficiente no
  vídeo, 15 foram lidas certas, 2 ficaram em "não tenho certeza" (F e G), nenhuma errada e nenhuma sugestão falsa.
- **O que não foi medido:** se reconhece o movimento feito por **outra pessoa**. Não temos um segundo vídeo
  dessas letras. O próprio modelo deformado (velocidade, tamanho, inclinação, tremor) foi reconhecido sempre, mas
  isso não prova nada sobre outra pessoa. Pode ser que o app quase não sugira: é o que falta ver no celular.
- O Ç continua só por toque.

## Mais rápido para ler o sinal

O que mais atrasava não era a câmera, e sim perceber que o sinal **acabou** (modo automático). O app
esperava a mão sumir da imagem; quem abaixa as mãos com elas ainda aparecendo esperava até 5 s.
Agora (`segmenter.ts`):

- **braços abaixados por 0,25 s** (punhos mais de 1,2 largura de ombro abaixo dos ombros): terminou;
- **mão sumida por 0,8 s com o braço levantado**: terminou. A espera é maior porque o MediaPipe às
  vezes perde a mão no meio do sinal;
- **mãos paradas na altura da barriga por 0,8 s** (punhos entre 0,8 e 1,2 largura de ombro abaixo dos ombros, sem
  sair do lugar mais que 0,15): terminou. Mão parada ali também não começa um sinal. Parada no alto não conta;
- tudo por tempo, não por quadros; no máximo 5 s; menos de 4 quadros com mão é descartado.

Medido com `python -m sinalsaude_ml.segment_check` nos pontos dos vídeos (espera = do último quadro com o braço levantado até o fim):

| regra                      | espera média (MINDS, 579 vídeos) | esperas de 5 s (MINDS) | cortados no meio (INES, 141) |
| -------------------------- | -------------------------------- | ---------------------- | ---------------------------- |
| 8 quadros sem mão (antiga) | 0,78 s                           | 83                     | 3                            |
| 0,25 s sem mão             | 0,51 s                           | 73                     | 11                           |
| braço abaixado (atual)     | 0,41 s                           | 0                      | 0                            |

Acerto nos trechos cortados pelo app (`segment_check --acerto`), com 6 pessoas nunca vistas (563 vídeos, 20 sinais): vídeo inteiro
96,3%, regra antiga 96,1%, regra atual 95,9%. Com menos quadros por segundo: 10/s 96,1%; 7,5/s 95,0%;
5/s 94,7%; 3,8/s 94,1%. Ou seja, acima de ~10 quadros por segundo a velocidade da câmera não muda o acerto.

Mãos na barriga (`python -m sinalsaude_ml.rest_check`; o último quadro é repetido, como se a pessoa ficasse parada):

| vídeos         | espera antes | espera agora | chegavam aos 5 s | chegam agora | sinais cortados no meio |
| -------------- | ------------ | ------------ | ---------------- | ------------ | ----------------------- |
| SignBank (188) | 3,27 s       | 1,09 s       | 188              | 5            | 0                       |
| INES (183)     | 3,01 s       | 3,00 s       | 2                | 2            | 0                       |
| MINDS (290)    | 1,59 s       | 1,59 s       | 0                | 0            | 0                       |

No INES, 5 vídeos ficam sem trecho (antes 4): um sinal pequeno e baixo passou a ser visto como descanso. A espera
aqui conta desde o fim do movimento, e não do último braço levantado: não compare com a tabela de cima.

**Câmera em segundo plano (2026-12-03).** O MediaPipe da câmera ao vivo roda num Worker (`liveHolistic.ts`). Onde não
der, roda na tela, como antes. Notebook com Intel UHD 630, Edge invisível, câmera simulada, 3 rodadas de cada, sem jogo aberto:

|                                | antes | em segundo plano |
| ------------------------------ | ----- | ---------------- |
| quadros analisados por segundo | 10,8  | 10,9             |
| tempo com a tela travada       | 100%  | 0%               |

Ou seja: a tela e os botões respondem, mas **a análise não ficou mais rápida**; ela depende da força do aparelho.
O que foi testado e não ajudou: imagem de 320 × 240 (igual ou mais lenta, e perde mãos) e pedir a placa de vídeo mais
forte ao navegador (ele usou a mesma). O botão **"Achar o jeito mais rápido"** mede placa de vídeo e processador no
próprio aparelho e guarda o melhor (neste notebook: 72 ms contra 119 ms). **Em celular, nada disso foi medido.**

A CSP em `<meta>` (a do APK) não vale dentro de um Worker. Por isso `onlySameOrigin.ts` bloqueia ali qualquer pedido
para fora do app, como as estatísticas do MediaPipe. Conferido no app compilado, sem cabeçalhos: a tentativa foi
recusada e nada saiu em 75 s.

**Câmera, medições anteriores.** Quase todo o tempo de cada quadro é do MediaPipe. Medições num notebook (Intel UHD 630, Edge,
câmera simulada com um vídeo da MINDS; num celular os números são outros):

- calcular o rosto custa só 5 a 8% do tempo: **fica ligado** (decisão do responsável);
- não esperar o redesenho da tela entre quadros (`frameLoop.ts`) e desenhar os pontos num traço só:
  sem ganho neste notebook (8,4 contra 8,8 quadros/s, dentro da variação). Só pode ajudar em aparelhos
  em que o MediaPipe é rápido, o que ainda não foi medido;
- dois MediaPipe em paralelo: de 8,4–8,8 para 9,3–10,7 quadros/s na placa de vídeo (e cada quadro demora
  60 a 90% mais), com mais memória, calor e bateria. Não adotado.
- O modelo de sinais é "aquecido" ao carregar, para o primeiro resultado não demorar.

## Como refazer tudo (passo a passo)

Na pasta `ml/`, com `.venv\Scripts\python.exe` (Python 3.14; `pip install -r requirements.txt`):

1. `python -m sinalsaude_ml.minds` — baixa (4 ao mesmo tempo), confere o MD5, extrai os pontos e
   apaga os vídeos. Pode parar e rodar de novo. ~65 GB baixados; pico de disco ~30 GB.
2. `python -m sinalsaude_ml.train` — validação por pessoa, gráficos e modelo final.
3. `python -m sinalsaude_ml.export` — ONNX, metadados e casos de teste de inferência.
4. `python -m sinalsaude_ml.to_webm` e `python -m sinalsaude_ml.predict_samples` — vídeos de
   amostra para o teste do app.
5. Na raiz: `npm test`, `npm run build`, `$env:PW_PORT='4175'; npx playwright test`.

A etapa 6 (frases) fica para depois: proposta com regras simples, sem API externa.
