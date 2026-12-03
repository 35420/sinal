import { describe, expect, it } from 'vitest'
import { questions } from '../content'
import { formatTime, matchesSearch, normalize } from './text'

describe('normalize', () => {
  it('tira acento e deixa minúsculo', () => {
    expect(normalize('  Pressão ALTA ')).toBe('pressao alta')
  })
})

describe('matchesSearch', () => {
  it('acha sem acento e em qualquer ordem', () => {
    expect(matchesSearch('Tem pressão alta?', 'pressao')).toBe(true)
    expect(matchesSearch('Tem pressão alta?', 'alta pressão')).toBe(true)
    expect(matchesSearch('Tem pressão alta?', 'diabetes')).toBe(false)
  })

  it('busca "remédio" encontra as perguntas de remédio', () => {
    const found = questions.filter((q) => matchesSearch(q.labelPt, 'remedio')).map((q) => q.id)
    expect(found).toEqual(
      expect.arrayContaining(['q_medicine_allergy', 'q_daily_medicine', 'q_medicine_today']),
    )
  })
})

describe('formatTime', () => {
  it('mostra horas e minutos', () => {
    expect(formatTime(new Date(2026, 0, 1, 9, 5).getTime())).toBe('09:05')
  })
})
