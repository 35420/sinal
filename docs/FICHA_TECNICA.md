# Ficha técnica do SinalSaúde

Atualizada em 03/12/2026. Resumo do app inteiro; os detalhes estão nos documentos citados em cada parte.

> **Situação:** projeto voluntário, em versão de teste. Ainda **não** foi testado com pessoas surdas nem com
> profissionais de saúde. Não faz diagnóstico e não substitui intérprete, profissional de saúde ou emergência (192).

## 1. Identificação

| Item                | Dados                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| Nome                | SinalSaúde                                                                                          |
| O que é             | App que ajuda a pessoa surda a se comunicar com profissionais de saúde                              |
| Para quem           | Pessoa surda (principal) e profissional de saúde que não sabe Libras                                |
| Onde funciona       | Android 7.0 ou mais novo (APK) e navegador, com opção de instalar (PWA)                             |
| Internet            | Não precisa, depois de instalado. No navegador, "Reconhecer sinais" baixa até 44 MB na primeira vez |
| Preço               | Gratuito, sem propaganda e sem cadastro                                                             |
| Versão              | 0.1.0 no código; 1.0 (número 1) no APK de teste                                                     |
| Identificador       | `dev.sinalsaude.app`                                                                                |
| Tamanho do APK      | Cerca de 35 MB: [apk/SinalSaude-teste.apk](../apk/SinalSaude-teste.apk)                             |
| Idioma              | Português do Brasil                                                                                 |
| Código              | [github.com/35420/sinal](https://github.com/35420/sinal), licença MIT                               |
| Loja de aplicativos | Não está na Play Store. O APK é assinado com a chave de teste                                       |

## 2. O que o app faz

| Tela                     | O que faz                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| **Explicar o que sinto** | Onde dói (mapa do corpo), o quê, quanto (0 a 10) e desde quando. 8 toques no caminho básico |
| **Para o profissional**  | Resumo em frases curtas e letra grande, com aviso quando há sintoma de alerta               |
| **Responder perguntas**  | Perguntas e avisos prontos do profissional, com histórico e "Não entendi"                   |
| **Ouvir o profissional** | Fala vira texto, que o profissional confere antes de mostrar (só no APK, Android 12+)       |
| **Escrever ou desenhar** | Quadro com texto grande e desenho com o dedo                                                |
| **Meu cartão**           | Nome, forma de comunicação, alergias, remédios e contato                                    |
| **URGENTE**              | "Sou surdo(a). Preciso de ajuda." e o texto para alguém ligar para o 192                    |
| **Meus direitos**        | Resumo do Decreto 5.626/2005 sobre atendimento em Libras                                    |
| **Reconhecer sinais**    | Experimental: a câmera lê sinais isolados (ver parte 5)                                     |
| **Sobre**                | Limites do app, privacidade e créditos                                                      |

Conteúdo: 15 regiões do corpo, 27 sintomas (8 de alerta), 5 opções de tempo, 12 perguntas e 10 avisos. **Todos os textos
de saúde aguardam revisão de um profissional.** Os vídeos em Libras ainda não foram gravados e os pictogramas ainda
são provisórios.

## 3. Como é por dentro

```mermaid
flowchart LR
  subgraph aparelho["Celular da pessoa (nada sai daqui)"]
    telas["Telas do app<br/>React"] --> resumo["Resumo<br/>regras fixas, sem IA"]
    telas <--> banco[("Dados guardados<br/>IndexedDB")]
    camera["Câmera"] --> pontos["Pontos do corpo,<br/>rosto e mãos<br/>MediaPipe"]
    pontos --> modelo["Modelo de sinais<br/>ONNX"]
    modelo --> confirma["A pessoa confirma"] --> telas
    voz["Microfone"] --> texto["Fala vira texto<br/>dentro do Android"] --> telas
  end
```

| Parte              | Tecnologia                                                         |
| ------------------ | ------------------------------------------------------------------ |
| Linguagem          | TypeScript 6 (app), Java (partes do Android), Python 3.14 (treino) |
| Telas              | React 19, React Router 8, Tailwind CSS 4                           |
| Estado e validação | Zustand 5, Zod 4                                                   |
| Dados no aparelho  | IndexedDB (idb-keyval)                                             |
| Montagem e offline | Vite 8, vite-plugin-pwa (Workbox)                                  |
| Android            | Capacitor 8.6.2; Android 7.0 (API 24) até o 16 (API 36)            |
| Câmera → pontos    | MediaPipe Holistic 1.2.3, em segundo plano (Web Worker)            |
| Pontos → palavra   | ONNX Runtime Web 1.31.1                                            |
| Treino             | PyTorch 2.15, scikit-learn, OpenCV                                 |
| Servidor           | **Nenhum**                                                         |

Pastas: `src/` (app), `src/content/` (textos de saúde), `android/` (APK), `ml/` (treino), `tests/` (testes de tela) e
`docs/`. O motivo de cada escolha está em [DECISIONS.md](DECISIONS.md).

## 4. Privacidade e segurança

- Tudo fica no aparelho. Não há cadastro, rastreamento, propaganda nem envio de dados.
- A queixa e as respostas são apagadas ao encerrar o atendimento ou depois de 12 horas. O cartão, só a pedido.
- A imagem da câmera é analisada e descartada. A voz vira texto dentro do aparelho; o serviço de voz pela internet nunca é usado.
- Conexões para fora do app são bloqueadas (CSP e `onlySameOrigin.ts`), inclusive as estatísticas do MediaPipe.
- O backup do Android está desligado para este app.
- As gravações para treino só saem do celular se a pessoa tocar em "Enviar exemplos".
- Não há senha: quem usar o celular pode ver os dados. Foi uma escolha, porque senha atrapalha na urgência.

| Permissão do Android | Para quê                                               |
| -------------------- | ------------------------------------------------------ |
| Câmera               | Só em "Reconhecer sinais"; pedida ao ligar a câmera    |
| Microfone            | Só em "Ouvir o profissional"; pedida ao tocar em Ouvir |
| Internet             | Vem com o Capacitor; o app não usa para enviar dados   |

## 5. Reconhecimento de Libras (experimental)

O app lê **187 sinais isolados**: 20 bem treinados e 167 de saúde e atendimento, que ainda erram muito. Não traduz
conversa e não entende a expressão do rosto.

| Item                        | Versão do APK (03/12/2026)                                                          |
| --------------------------- | ----------------------------------------------------------------------------------- |
| Sinais                      | 187                                                                                 |
| Bases de treino             | MINDS-Libras, dicionário do INES e Libras SignBank (UFSC), com 1.876 exemplos       |
| Os 20 sinais da MINDS       | Cerca de 58 vídeos cada. Acerto com pessoas novas: **95,5% a 97,5%**                |
| Os 167 de saúde             | De 1 a 7 vídeos cada. Acerto: **27%** na 1ª sugestão e **44%** entre as 3           |
| Alfabeto (letra por letra)  | 21 letras paradas pela câmera; Ç, H, J, K, X e Z por toque                          |
| Acerto do alfabeto          | 93,6% a 99,1% das letras paradas, em fotos de duas bases que não entraram no treino |
| Gravar exemplos para treino | Sim, com autorização da pessoa: só os pontos do corpo, nunca a imagem               |
| Falar a frase em voz alta   | Sim, só com voz instalada no aparelho                                               |
| Modelo                      | Média de 3 redes Transformer, em ONNX: 4 MB, mais 0,14 MB do alfabeto               |

O repositório também tem um modelo menor, só com os 20 sinais da MINDS (0,7 MB e 96,6% de acerto). Ele é o padrão de
`npm run build`. O APK usa `npm run build:teste`.

**Como ler estes números:**

- Vêm de vídeos gravados em estúdio. Com a câmera do celular, o acerto **ainda não foi medido** e deve ser menor.
- Para medir, uma base inteira ficou fora do treino. Dos 167 sinais de saúde, só 100 puderam ser medidos. Os outros 67 têm vídeos de uma fonte só.
- "Dor", "Remédio", "Médico" e "Ajudar" ainda falham. **O reconhecimento ainda não serve para atendimento.**
- Nos sinais de saúde o app nunca afirma: pergunta "Foi algum destes?" e só usa o que a pessoa confirmar.

Velocidade: 10,9 quadros analisados por segundo num notebook (Intel UHD 630). Em celular, ainda não foi medida.
Relatório completo, com o método: [SIGN_RECOGNITION.md](SIGN_RECOGNITION.md).

## 6. Acessibilidade

Meta: WCAG 2.2 nível AA.

- Botões principais com 64 px, letra grande (fonte Atkinson Hyperlegible) e foco visível.
- Nada depende só de cor. Funciona com zoom de 200%, leitor de tela e "reduzir movimento".
- Lighthouse: 100 em acessibilidade em 15 telas (27/11/2026, antes da tela "Ouvir"). O axe não achou falhas sérias.
- Nota automática **não garante** acessibilidade: falta testar com pessoas surdas.

## 7. Testes

| Tipo                     | Quantidade                                  | Resultado                                                                                                      |
| ------------------------ | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Unidade (Vitest)         | 240                                         | Passaram em 03/12/2026                                                                                         |
| Treino (pytest)          | 18                                          | Passaram em 03/12/2026                                                                                         |
| Telas (Playwright e axe) | 108                                         | Em celular e tablet simulados: 105 passaram em 03/12/2026; 3 são pulados no tablet, porque rodam só no celular |
| Em celular, com pessoas  | Roteiro em [MANUAL_TEST.md](MANUAL_TEST.md) | **Ainda não concluído**                                                                                        |

## 8. O que falta

1. Testar com pessoas surdas e com profissionais de saúde.
2. Revisão dos textos por um profissional de saúde.
3. Gravar os vídeos em Libras com pessoa surda fluente ou intérprete, com autorização.
4. Trocar os marcadores pelos pictogramas do ARASAAC.
5. Gravar mais pessoas fazendo os sinais de saúde e treinar de novo.
6. Medir a velocidade e o acerto em celulares de verdade.
7. Assinar o APK com uma chave própria antes de uma versão final.

## 9. Licenças e créditos

| O quê                             | De quem                                                                       | Licença         |
| --------------------------------- | ----------------------------------------------------------------------------- | --------------- |
| Código                            | SinalSaúde                                                                    | MIT             |
| Textos de saúde                   | SinalSaúde                                                                    | CC BY-NC-SA 4.0 |
| Base MINDS-Libras                 | Almeida, Rezende, Almeida, Toffolo e Guimarães, 2019 (10.5281/zenodo.2667329) | CC BY 4.0       |
| Fotos das mãos do alfabeto        | Gabriel Braga, "Libras - Brazilian Sign Language" (Kaggle)                    | ODbL            |
| MediaPipe                         | Google                                                                        | Apache 2.0      |
| ONNX Runtime                      | Microsoft                                                                     | MIT             |
| Fonte Atkinson Hyperlegible       | Braille Institute                                                             | SIL OFL 1.1     |
| Pictogramas (ainda não incluídos) | Sergio Palao, ARASAAC, Governo de Aragão                                      | CC BY-NC-SA     |

Usadas no modelo de 187 sinais e no alfabeto:

| O quê                                     | De quem                                                            | Licença         |
| ----------------------------------------- | ------------------------------------------------------------------ | --------------- |
| Dicionário da Língua Brasileira de Sinais | INES; Guilherme de Azambuja Lira e Tanya Amara Felipe de Souza     | CC BY-NC-SA 4.0 |
| Libras SignBank                           | Universidade Federal de Santa Catarina (UFSC)                      | CC BY-NC-SA 4.0 |
| Fotos do alfabeto                         | Gabriel Braga (Kaggle)                                             | ODbL            |
| Pontos do alfabeto                        | gabiru420, "Brazilian Sign Language - Alphabet Landmarks" (Kaggle) | MIT             |

O modelo de 187 sinais tem a licença **CC BY-NC-SA 4.0** (uso não comercial), a mesma do dicionário do INES e do SignBank. O repositório e o
APK levam só os números do modelo: nenhum vídeo, imagem ou ponto do INES e do SignBank.

Os detalhes estão em [LICENSE](../LICENSE) e [LICENSE-CONTENT.md](../LICENSE-CONTENT.md).
