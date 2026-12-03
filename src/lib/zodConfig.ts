import { z } from 'zod'

/*
 * Sem "JIT" no Zod: ele não tenta usar `eval`/`new Function`, que a CSP do app
 * bloqueia (script-src sem 'unsafe-eval'). Importado primeiro em main.tsx,
 * antes de qualquer validação.
 */
z.config({ jitless: true })
