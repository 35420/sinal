# SinalSaúde — Plano (Fase 0)

> Status: aguardando aprovação. Nenhum código escrito ainda.

## 1. Entendimento

PWA, sem servidor, que ajuda uma pessoa surda a:

1. explicar o que sente (onde, o quê, quanto, desde quando);
2. mostrar um resumo claro ao profissional de saúde;
3. responder às perguntas do profissional (sim / não / não sei / não entendi);
4. pedir ajuda urgente a uma pessoa ouvinte;
5. guardar um cartão de saúde no próprio aparelho.

Tudo funciona offline e nada sai do aparelho. O app **complementa** intérprete e
profissional; **não** diagnostica, não faz triagem, não traduz Libras e não é chat.

## 2. Riscos e como reduzir

| #   | Risco                                                                                                                                                                       | Impacto                         | Como reduzir                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Sem vídeos em Libras no início, o app depende de português escrito, que é justamente a dificuldade do público.                                                              | Alto                            | Pictograma grande em todo item; marcador "Vídeo em Libras em produção"; README declara a limitação.                                                  |
| R2  | Conteúdo de saúde (sintomas, alertas, perguntas) sem revisão pode induzir erro ou parecer triagem.                                                                          | Alto                            | Todo item com `review: "pending"`; aviso fixo "não diagnostica"; faixa de alerta só diz "avalie agora", sem nível de risco.                          |
| R3  | Licença ARASAAC CC BY-NC-SA: proíbe uso comercial e exige mesma licença nos derivados.                                                                                      | Médio                           | Separar licenças: código (ex.: MIT) e pictogramas/conteúdo (CC BY-NC-SA). Atribuição no Sobre e no README.                                           |
| R4  | iPhone (Safari) não tem API de vibração.                                                                                                                                    | Baixo                           | Vibração já é reforço opcional; detectar `navigator.vibrate` e nunca depender dela.                                                                  |
| R5  | Safari não toca vídeo vindo do cache do service worker sem suporte a _Range requests_.                                                                                      | Alto (offline quebra no iPhone) | Usar o plugin de range requests do Workbox na rota de vídeos; testar em iPhone real em modo avião.                                                   |
| R6  | Navegador pode apagar dados/cache por falta de espaço ou desuso (Safari é mais agressivo com sites não instalados).                                                         | Médio                           | Pedir `navigator.storage.persist()`; orientar a instalar na tela inicial; mostrar se os vídeos estão baixados.                                       |
| R7  | Celular compartilhado: quem pega o aparelho vê o cartão. IndexedDB não é criptografado.                                                                                     | Médio                           | Explicar isso em linguagem simples; "Encerrar atendimento" e "Apagar tudo"; expiração de 12 h da queixa. Sem senha no MVP (registrado em DECISIONS). |
| R8  | Meta de 8 toques fica no limite exato (1 Início + 1 região + 1 Continuar + 1 sintoma + 1 Continuar + 1 intensidade + 1 tempo + 1 Mostrar = 8). Qualquer tela extra estoura. | Médio                           | Teste ponta a ponta que conta toques; nenhuma confirmação extra no caminho básico.                                                                   |
| R9  | Avançar sozinho (intensidade, tempo) pode surpreender ou causar erro com toque acidental.                                                                                   | Médio                           | Só avança ao **tocar um botão** (ação esperada, compatível com WCAG 3.2.2); Voltar sempre no mesmo lugar; tudo editável na revisão.                  |
| R10 | Mapa do corpo: regiões pequenas (olhos, ouvidos) difíceis de tocar com uma mão; SVG pouco acessível a leitor de tela.                                                       | Médio                           | Áreas de toque ampliadas; "Ver em lista" como alternativa equivalente; pele e corpo todo como botões fora do mapa.                                   |
| R11 | Informações externas podem mudar ou estar imprecisas (Chamar 192 em Porto Alegre, texto do Decreto 5.626).                                                                  | Médio                           | Conferir na fonte oficial antes de publicar; registrar data da conferência em DECISIONS.                                                             |
| R12 | Zoom de 200% com botões grandes e telas cheias pode cortar conteúdo.                                                                                                        | Médio                           | Layout em uma coluna que rola; unidades relativas (rem); testar a 200% e em 320 px de largura.                                                       |
| R13 | Escopo grande para um projeto de estudante.                                                                                                                                 | Médio                           | Fases pequenas e testáveis; cada fase termina com algo usável no celular.                                                                            |

## 3. Estrutura de pastas

```
sinalsaude/
├─ .github/workflows/ci.yml        # lint, typecheck, testes, build
├─ docs/
│  ├─ PLAN.md
│  ├─ DECISIONS.md
│  ├─ CONTENT_REVIEW.md            # status de revisão de cada item
│  ├─ PICTOGRAM_TERMS.md           # lista de termos para baixar no ARASAAC
│  ├─ VIDEO_GUIDE.md               # padrão de gravação (MP4, 720p, 3–10 s…)
│  └─ MANUAL_TEST.md               # roteiro Android e iPhone
├─ public/
│  ├─ fonts/                       # Atkinson Hyperlegible (woff2)
│  ├─ pictograms/                  # PNG do ARASAAC + marcadores locais
│  ├─ videos/                      # <id>.mp4 e <id>.jpg (capa)
│  └─ icons/                       # ícones do PWA
├─ src/
│  ├─ app/                         # App, rotas, layout, provedores
│  ├─ components/                  # Button, BigButton, Pictogram, VideoPlayer,
│  │                               # StepHeader, BackButton, Notice, ConfirmDialog
│  ├─ content/                     # JSON: regions, symptoms, questions + schemas Zod
│  ├─ features/
│  │  ├─ complaint/                # queixa guiada (5 passos) e mapa do corpo
│  │  ├─ professional/             # tela do profissional, perguntas, histórico
│  │  ├─ card/                     # cartão de saúde
│  │  ├─ emergency/                # urgente
│  │  ├─ board/                    # escrever ou desenhar
│  │  ├─ rights/                   # meus direitos
│  │  ├─ about/                    # sobre, créditos, baixar vídeos
│  │  └─ onboarding/               # primeiro acesso
│  ├─ lib/                         # summary.ts, redFlags.ts, storage.ts,
│  │                               # expiry.ts, vibrate.ts, videoCache.ts
│  ├─ store/                       # Zustand: complaint, session, card, settings
│  └─ styles/                      # Tailwind e tokens de cor
├─ tests/e2e/                      # Playwright + axe
├─ LICENSE                         # código
├─ LICENSE-CONTENT.md              # pictogramas e conteúdo (CC BY-NC-SA)
└─ README.md
```

Observação: acrescentei `features/about` e `features/onboarding`, que não estavam na
lista original, para não misturar telas sem relação.

## 4. Plano por fase

### Fase 1 — Base

- Vite + React + TypeScript strict, Tailwind, React Router, Zustand, Zod, idb-keyval
  (versões estáveis conferidas no npm no dia).
- Tokens de cor e tipografia; fonte hospedada no projeto.
- Componentes: botão grande (64 px), botão comum (48 px), pictograma com marcador,
  cabeçalho de passo, Voltar, aviso fixo, diálogo de confirmação.
- Rotas vazias de todas as telas e Início com os 4 botões.
- PWA: manifest, ícones, precache de app/fontes/pictogramas.
- ESLint, Prettier, Vitest, Playwright + axe; GitHub Actions.
- **Aceite:** instala no celular, abre offline, CI verde, axe sem falhas sérias.

### Fase 2 — Queixa guiada e resumo

- Conteúdo em JSON validado por Zod (regiões, sintomas, alertas).
- Mapa do corpo SVG original (frente/costas) + lista alternativa.
- Passos a–e, indicador "passo X de 4", revisão editável.
- `summary.ts` (função pura com modelos de frase) e `redFlags.ts`.
- Tela do profissional com faixa de alerta e "não informado".
- **Aceite:** testes do resumo (vazio, um, vários, alerta, alergia não informada);
  e2e conta ≤ 8 toques.

### Fase 3 — Perguntas e quadro

- Lista por categoria com busca; tela do paciente; respostas; fluxo "Não entendi".
- Histórico com hora; "Encerrar atendimento".
- Quadro: texto grande e desenho com o dedo (canvas), limpar e alternar.
- **Aceite:** e2e "Não entendi" e "Encerrar".

### Fase 4 — Cartão, urgência e privacidade

- Formulário do cartão (Zod), "Apagar tudo" com confirmação.
- Urgente: tela cheia, alertas, texto para ouvinte com dados do cartão, `tel:192`,
  aviso do Chamar 192, vibração opcional.
- Expiração de 12 h da queixa e histórico; textos de privacidade.
- **Aceite:** e2e "Apagar tudo"; teste da expiração; nenhuma requisição com dados.

### Fase 5 — Vídeo, offline, direitos, sobre, primeiro acesso

- Player (mudo, playsInline, repetir, pausar, 0,5x) com marcador "em produção".
- Cache de vídeos sob demanda + "Baixar vídeos" com progresso e erros.
- Meus direitos (texto conferido no planalto.gov.br), Sobre, primeiro acesso (3 telas).
- **Aceite:** modo avião em Android e iPhone após download.

### Fase 6 — Acessibilidade, e2e, publicação e README

- Auditoria: zoom 200%, leitor de tela (TalkBack/VoiceOver), foco, reduced motion.
- Lighthouse acessibilidade ≥ 95; e2e completo; medição de tempo < 60 s.
- Publicação na Vercel; README com GIF; roteiro de vídeo de 60 s; roteiro manual.
