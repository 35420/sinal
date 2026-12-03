# Roteiro de teste manual (Android e iPhone)

Use um aparelho de verdade. Anote o modelo, o sistema e o navegador. Marque cada item
com ✅ (ok), ❌ (falhou, descreva) ou ➖ (não se aplica).

| Aparelho | Sistema | Navegador | Data | Quem testou |
| -------- | ------- | --------- | ---- | ----------- |
|          |         |           |      |             |

## 1. Instalação e offline

- [ ] Abrir o endereço publicado (HTTPS) com internet.
- [ ] Android/Chrome: menu ⋮ → "Instalar app". iPhone/Safari: Compartilhar → "Adicionar à Tela de Início".
- [ ] Abrir pelo ícone da tela inicial: abre sem barra do navegador.
- [ ] Fechar o app, ligar o **modo avião** e abrir de novo: tudo abre.
- [ ] No modo avião, fazer uma queixa completa e ver o resumo.
- [ ] Quando houver vídeos: Sobre → "Baixar vídeos para usar sem internet"; depois, no
      modo avião, abrir uma pergunta e ver o vídeo tocar (no iPhone também).

## 2. Primeiro acesso

- [ ] As boas-vindas aparecem só na primeira vez.
- [ ] "Pular" e "URGENTE" sempre visíveis.
- [ ] No fim, "Preencher cartão" leva ao cartão.

## 3. Queixa guiada (cronometrar)

- [ ] Início → Explicar o que sinto → Peito → Continuar → Dor → Continuar → 8 → Hoje →
      Mostrar ao profissional: **8 toques**.
- [ ] Tempo do primeiro toque até o resumo: _____ segundos (meta: menos de 60 s).
- [ ] Fazer o mesmo usando **só uma mão** (polegar).
- [ ] Escolher só o braço direito: o resumo diz "braço direito".
- [ ] Na revisão, "Mudar" volta direto para a revisão.
- [ ] Faixa "Sintoma de alerta marcado" aparece com dor no peito e não aparece com dor de cabeça.

## 4. Profissional, perguntas e quadro

- [ ] O resumo é legível a um braço de distância.
- [ ] Responder SIM: a resposta aparece no topo da lista e no histórico com a hora.
- [ ] NÃO ENTENDI: aparecem as opções (escrever, pedir intérprete, tentar de novo).
- [ ] Quadro: escrever e desenhar com o dedo; a tela não rola enquanto desenha.
- [ ] Encerrar atendimento: apaga queixa e histórico; o cartão continua.

## 5. Cartão e urgência

- [ ] Salvar o cartão com nome e alergia; o resumo mostra "Alergia informada".
- [ ] URGENTE: tela vermelha; o celular vibra (Android). No iPhone não vibra (esperado).
- [ ] "Pedir para alguém ligar 192" mostra nome, endereço e alergias.
- [ ] "Ligar 192" abre o discador. **Não complete a ligação.**
- [ ] Apagar tudo: pede confirmação e apaga.

## 6. Acessibilidade no aparelho

- [ ] Zoom do sistema / tamanho de fonte no máximo: nada some nem fica cortado.
- [ ] Celular deitado (paisagem): dá para usar.
- [ ] TalkBack (Android) e VoiceOver (iPhone): o título de cada tela é lido ao abrir;
      botões dizem "selecionado/pressionado".
- [ ] "Reduzir movimento" ligado: nada se mexe sozinho.

- [ ] APK: não há faixa vazia entre a hora e o cabeçalho, com o celular no modo claro **e** no modo escuro.
- [ ] APK: ao abrir, aparece o ícone do SinalSaúde em fundo branco.
- [ ] APK: ao rolar a tela, nenhum botão do app aparece atrás dos botões (ou do traço) do Android.

## 7. Privacidade

- [ ] Depois de usar, fechar e abrir após 12 horas: queixa e histórico sumiram; cartão ficou.
- [ ] Nada pede cadastro, senha ou localização. A câmera só é pedida em "Ligar câmera".

## 8. Reconhecer sinais (câmera)

- [ ] Com a câmera ligada, a imagem ocupa a tela e o resultado aparece sem rolar.
- [ ] "Falar a frase" fala em português **com o celular em modo avião**.
- [ ] Sem voz em português instalada, aparece a explicação (e a frase continua na tela).
- [ ] Letras: com "DIPI", aparece DIPIRONA; com uma letra errada, nenhum remédio aparece.
- [ ] Letras: fazer J, H, K, X e Z e **segurar no fim**. Anotar em quantas o app sugeriu a certa. Ela só
      entra se a pessoa tocar.
- [ ] Letras paradas (A, B, U, V, R, P): anotar se aparece sugestão de letra com movimento sem ter.
- [ ] Anotar a linha **Velocidade** (em "Velocidade e teste com vídeo") e, depois, o que aparece em **Achar o jeito
      mais rápido**, com a pessoa na frente da câmera e as mãos aparecendo.
- [ ] Deve aparecer "em segundo plano". Se não aparecer, anotar o modelo do celular e a versão do Android.
- [ ] Automático: fazer um sinal e descansar as mãos na barriga. O app deve responder em cerca de 1 segundo.
- [ ] Gravar exemplos: gravar 2 sinais, fechar o app, abrir e conferir que continua de onde parou com o mesmo código.
- [ ] Enviar exemplos: o menu do Android abre e o arquivo `.json` chega no computador.

## 9. Ouvir o profissional (só no APK)

- [ ] O microfone só é pedido no primeiro toque em **Ouvir**. Recusar: aparece a explicação e dá para escrever.
- [ ] **Em modo avião**, falar "O senhor está com dor?": o texto aparece para conferir, não direto para o paciente.
- [ ] Anotar o que ele ouve errado (nome de remédio, número, NÃO).
- [ ] "Mostrar ao paciente": frase grande e, embaixo, cada palavra com as mãos. Nas letras com movimento, o desenho ↔.
- [ ] Sair da tela (ou do app) enquanto ouve: o sinal de microfone do Android some.
- [ ] Android 11 ou mais antigo: não há botão Ouvir, só o campo para escrever.
- [ ] Pedir a uma pessoa surda que confira as fotos das mãos e se a tela ajuda quem lê pouco português.
