# SinalSaúde

PWA que ajuda uma pessoa surda a explicar o que sente a um profissional de saúde, e a
responder às perguntas dele, **mesmo sem internet e sem intérprete na hora**.

> ⚠️ **Projeto de estudo (portfólio).** Ainda **não** foi testado com pessoas surdas nem
> com profissionais de saúde. Os textos de saúde aguardam revisão profissional e os
> vídeos em Libras ainda não foram gravados. O app **não substitui** intérprete,
> profissional de saúde ou serviço de emergência e **não faz diagnóstico**.

**Resumo do projeto em uma página:** [ficha técnica](docs/FICHA_TECNICA.md).

**Baixar para Android (versão de teste, cerca de 35 MB):** [apk/SinalSaude-teste.apk](apk/SinalSaude-teste.apk). Como
instalar: [docs/ANDROID.md](docs/ANDROID.md).

**Site:** _ainda não publicado (ver [docs/DEPLOY.md](docs/DEPLOY.md))._

<p>
  <img src="docs/screenshots/02-inicio.png" alt="Tela inicial com os botões URGENTE, Explicar o que sinto, Responder perguntas e Meu cartão" width="200">
  <img src="docs/screenshots/03-onde.png" alt="Mapa do corpo com o peito marcado" width="200">
  <img src="docs/screenshots/06-profissional.png" alt="Resumo para o profissional: Dor no peito. Quanto incomoda: 8 de 10. Começou hoje. Com faixa de sintoma de alerta" width="200">
  <img src="docs/screenshots/08-urgente.png" alt="Tela vermelha: Sou surdo(a). Preciso de ajuda." width="200">
</p>

_GIF do fluxo: a gravar (roteiro em [docs/LINKEDIN_VIDEO.md](docs/LINKEDIN_VIDEO.md))._

## O problema

Muitas pessoas surdas têm a Libras como primeira língua e dificuldade com português
escrito. Num atendimento de saúde, muitas vezes não há intérprete. O profissional não
sabe Libras e tem pressa. Isso gera erro, medo e atendimento pior.

## Para quem

- **Pessoa surda** (principal): pode estar com dor, assustada e usando só uma mão.
- **Profissional de saúde**: não sabe Libras e usa o celular do paciente.

## O que o app faz

| Tela                 | O que faz                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Explicar o que sinto | Onde (mapa do corpo, frente e costas, lado direito/esquerdo), o quê, quanto (0–10) e desde quando. **8 toques.**     |
| Para o profissional  | Resumo em frases curtas e letra grande. Faixa quando um **sintoma de alerta** é marcado.                             |
| Responder perguntas  | Perguntas de sim/não e avisos (exames, orientações), com histórico e "Não entendi".                                  |
| Ouvir o profissional | A fala vira texto dentro do aparelho e o profissional confere antes de mostrar (só no APK, Android 12 ou mais novo). |
| Escrever ou desenhar | Quadro com texto grande e desenho com o dedo.                                                                        |
| Meu cartão           | Nome, forma de comunicação, alergias, remédios, contato… Usado no resumo e na urgência.                              |
| URGENTE              | "SOU SURDO(A). PRECISO DE AJUDA.", alertas e texto para alguém ligar para o 192.                                     |
| Meus direitos        | Resumo do Decreto 5.626/2005, art. 25, IX, com link para o texto oficial.                                            |
| Sobre                | Limitações, privacidade, créditos e download dos vídeos para uso sem internet.                                       |

## Reconhecimento de Libras (experimental)

Tela **Reconhecer sinais** (em "Mais opções"): a pessoa faz um sinal na frente da câmera e o
app mostra a palavra em português e a confiança, ou "Não reconheci, tente novamente".

- **187 sinais isolados** no APK. Não traduz conversa.
- **20 sinais confiáveis**, da base [MINDS-Libras](https://zenodo.org/records/2667329): 95,5% a 97,5% de acerto em
  pessoas que não estavam no treino.
- **167 sinais de saúde e atendimento que ainda erram muito**: 27% de acerto na primeira sugestão e 44% entre as três.
  O app sempre pergunta "Foi algum destes?". **Ainda não serve para atendimento.**
- **Alfabeto:** 21 letras paradas pela câmera; as outras, por toque.
- Números de vídeos de estúdio. Ainda **não** testado com pessoas surdas nem medido em câmera de celular.
- Tudo roda no aparelho (MediaPipe e ONNX); nenhum vídeo é gravado ou enviado.
- Relatório completo, limitações e como treinar de novo: [docs/SIGN_RECOGNITION.md](docs/SIGN_RECOGNITION.md).

## Decisões técnicas

- **Sem backend.** Tudo fica no aparelho (IndexedDB). Privacidade (LGPD: dado de saúde é
  sensível), funcionamento offline e custo zero.
- **React 19 + TypeScript strict + Vite**, **Tailwind CSS 4**, **React Router**,
  **Zustand** (estado) e **Zod** (valida conteúdo e formulário).
- **PWA com Workbox** (vite-plugin-pwa): app, fonte e pictogramas em precache. Os vídeos
  são guardados inteiros e servidos em pedaços (`rangeRequests`), porque o Safari do
  iPhone exige isso para tocar vídeo offline.
- **Resumo por função pura e modelos de frase**, sem IA. Campo vazio vira "não informado".
  Nunca escreve "sem alergia" por falta de dado. O app não classifica risco.
- **Acessibilidade**: meta WCAG 2.2 AA. Botões principais com 64 px, foco visível,
  nada depende só de cor, funciona com zoom de 200% (teste automático), leitor de tela e
  "reduzir movimento". Fonte Atkinson Hyperlegible.
- **Privacidade**: sem analytics, sem cookies, sem requisições externas (CSP no
  `vercel.json`). Queixa e histórico são apagados após 12 horas; o cartão, só a pedido.
- Todas as escolhas, com o motivo, estão em [docs/DECISIONS.md](docs/DECISIONS.md).

## Como rodar

Precisa de Node 24 ou mais novo.

```bash
npm install
npm run dev          # desenvolvimento em http://localhost:5173
npm run build        # versão de produção (com service worker)
npm run build:teste  # a versão do APK, com 187 sinais (o build normal tem 20)
npm run preview      # serve o build em http://localhost:4173
```

No celular (mesmo Wi-Fi): `npm run preview -- --host` e abra o endereço "Network".

**APK Android de teste** (Capacitor): instruções em [docs/ANDROID.md](docs/ANDROID.md).

## Testes

```bash
npm test                              # testes de unidade (Vitest + Testing Library)
npx playwright install chromium       # uma vez
npm run test:e2e                      # ponta a ponta (Playwright + axe), em 360 px e tablet
npm run lint && npm run typecheck
npm run screenshots                   # gera as imagens deste README
```

**Cobertura:**

- **Resumo**: vazio, um sintoma, vários, alerta, alergia não informada.
- **Ponta a ponta**:
  - queixa completa em 8 toques;
  - "Não entendi";
  - encerrar atendimento;
  - apagar tudo;
  - cartão;
  - urgência;
  - primeiro acesso;
  - modo offline;
  - zoom de 200%;
  - nenhuma requisição leva dados da pessoa.
- **Acessibilidade**: axe em todas as telas, sem falhas sérias ou críticas. Lighthouse:
  ver [Resultados](#resultados).
- **Roteiro manual** para Android e iPhone: [docs/MANUAL_TEST.md](docs/MANUAL_TEST.md).

## Resultados

Medido em 27/11/2026, no build de produção servido localmente (`npm run preview`):

| Verificação                                     | Resultado                                         |
| ----------------------------------------------- | ------------------------------------------------- |
| Lighthouse 13.6, acessibilidade, perfil celular | **100** nas 15 telas                              |
| axe (WCAG 2.0/2.1/2.2 A e AA)                   | **0** falhas sérias ou críticas em todas as telas |
| Caminho básico da queixa                        | **8 toques** (teste automático)                   |
| Zoom de 200% (tela de 180 px)                   | sem rolagem lateral                               |
| Requisições de rede com dados da pessoa         | **nenhuma** (teste automático)                    |

Nota 100 no Lighthouse e no axe **não garante** que o app é acessível de verdade. Só testes
com pessoas surdas e com leitores de tela em aparelhos reais podem dizer isso.

## Limitações

- **Não validado** com pessoas surdas nem com profissionais de saúde.
- Conteúdo de saúde **aguardando revisão profissional** (`review: "pending"`).
- **Vídeos em Libras não gravados.** O app mostra "Vídeo em Libras em produção". Vídeo
  gerado por IA ou sinal inventado não são usados, por decisão do projeto.
- **Pictogramas do ARASAAC ainda não baixados**: marcadores provisórios no lugar.
  Lista em [docs/PICTOGRAM_TERMS.md](docs/PICTOGRAM_TERMS.md).
- O tempo de menos de 60 segundos para a queixa ainda precisa ser medido com pessoas reais.
- Quem usar o celular pode ver os dados. Não há senha, por escolha (em urgência ela atrapalha).

## Próximos passos

1. Testar com pessoas surdas e com profissionais de saúde; ajustar textos e fluxo.
2. Revisão do conteúdo de saúde por profissional.
3. Gravar os vídeos com pessoa surda fluente ou intérprete qualificado, com autorização e
   revisão de pessoas surdas.
4. Baixar e ligar os pictogramas do ARASAAC.
5. Avaliar o VLibras só depois, com pessoas surdas e análise de privacidade.

## Créditos e licenças

- Pictogramas: Sergio Palao. Origem: ARASAAC (arasaac.org). Licença: CC BY-NC-SA.
  Propriedade: Governo de Aragão.
- Reconhecimento de sinais: base MINDS-Libras (CC BY 4.0); Dicionário da Língua Brasileira de Sinais, do INES, de
  Guilherme de Azambuja Lira e Tanya Amara Felipe de Souza (CC BY-NC-SA 4.0); Libras SignBank, da UFSC (CC BY-NC-SA 4.0); e MediaPipe,
  do Google (Apache 2.0).
- Alfabeto: gabiru420 (MIT) e Gabriel Braga (ODbL), no Kaggle.
- Fotos das mãos do alfabeto: Gabriel Braga, Kaggle (ODbL).
- Fonte: Atkinson Hyperlegible, Braille Institute (SIL Open Font License).
- Código: [MIT](LICENSE). Modelo de 187 sinais: CC BY-NC-SA 4.0. Conteúdo e pictogramas: [CC BY-NC-SA](LICENSE-CONTENT.md).
