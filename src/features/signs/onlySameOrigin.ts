/**
 * Bloqueia pedidos para fora do app dentro do trabalho em segundo plano.
 *
 * A CSP em <meta> (a que vale no APK) não alcança um Worker, e o MediaPipe tenta
 * mandar estatísticas de uso ao Google. Importar ANTES do MediaPipe.
 */
export function onlySameOrigin(scope: {
  fetch: typeof fetch
  location: { origin: string; href: string }
}) {
  const original = scope.fetch.bind(scope)
  scope.fetch = (input, init) => {
    const address = typeof input === 'string' || input instanceof URL ? input : input.url
    const url = new URL(address, scope.location.href)
    return url.origin === scope.location.origin
      ? original(input, init)
      : Promise.reject(new TypeError('pedido para fora do app bloqueado'))
  }
}

if (typeof document === 'undefined' && typeof self !== 'undefined') onlySameOrigin(self)
