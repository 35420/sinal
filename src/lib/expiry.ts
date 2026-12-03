/** Queixa e histórico são apagados depois de 12 horas (seção 10). */
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000

export function isExpired(createdAt: number | null, now = Date.now()): boolean {
  return createdAt !== null && now - createdAt >= SESSION_TTL_MS
}
