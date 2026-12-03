import { describe, expect, it } from 'vitest'
import { isExpired, SESSION_TTL_MS } from './expiry'

describe('isExpired', () => {
  const now = 1_000_000_000_000

  it('queixa sem início nunca expira', () => {
    expect(isExpired(null, now)).toBe(false)
  })

  it('expira a partir de 12 horas', () => {
    expect(isExpired(now - SESSION_TTL_MS + 1, now)).toBe(false)
    expect(isExpired(now - SESSION_TTL_MS, now)).toBe(true)
  })
})
