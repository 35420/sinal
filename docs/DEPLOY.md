# Publicação (Vercel, plano gratuito)

O projeto já está pronto para a Vercel:

- **Build**: `npm run build` · **Pasta de saída**: `dist` (a Vercel detecta o Vite sozinha).
- **`vercel.json`**: rotas do app (SPA), política de segurança (CSP: só o próprio site),
  `Referrer-Policy: no-referrer`, `Permissions-Policy` (câmera só para o próprio site;
  sem microfone e localização) e `no-cache` no `sw.js`, para atualizações chegarem.

## Passo a passo (feito por você, com a sua conta)

1. Crie um repositório no GitHub e envie o projeto:
   ```bash
   git remote add origin https://github.com/<seu-usuario>/sinalsaude.git
   git push -u origin main
   ```
2. Em vercel.com, entre com o GitHub → **Add New… → Project** → escolha o repositório.
3. Deixe as opções sugeridas (Framework: Vite) e clique em **Deploy**.
4. Em **Settings → Analytics / Speed Insights**, deixe **desligado** (privacidade).
5. Copie o endereço `https://….vercel.app` para o README.

O GitHub Actions (`.github/workflows/ci.yml`) roda lint, tipos, testes, build e
testes ponta a ponta a cada envio.

## Depois de publicar

- Rodar o [roteiro manual](MANUAL_TEST.md) em Android e iPhone, inclusive em modo avião.
- Rodar o Lighthouse no endereço publicado (Chrome → DevTools → Lighthouse).
- Conferir de novo o aviso do Chamar 192 (Porto Alegre) antes de divulgar.
