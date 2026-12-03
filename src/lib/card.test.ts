import { describe, expect, it } from 'vitest'
import { cardToForm, emptyCardForm, healthCardSchema, parseCardForm } from './card'

describe('parseCardForm', () => {
  it('exige nome e pelo menos uma forma de comunicação', () => {
    const result = parseCardForm({ ...emptyCardForm(), communication: [] })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.name).toBe('Escreva o nome.')
      expect(result.errors.communication).toBe('Escolha pelo menos uma forma.')
    }
  })

  it('recusa idade que não é número', () => {
    const result = parseCardForm({ ...emptyCardForm(), name: 'Ana', age: 'trinta' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.age).toBe('Escreva só números, de 0 a 130.')
  })

  it('deixa de fora campos vazios (nunca vira "sem alergia")', () => {
    const result = parseCardForm({ ...emptyCardForm(), name: '  Ana  ', age: '34' })
    expect(result).toEqual({
      ok: true,
      card: { name: 'Ana', age: 34, communication: ['libras'] },
    })
  })

  it('guarda alergia, tipo sanguíneo e contato', () => {
    const result = parseCardForm({
      ...emptyCardForm(),
      name: 'Ana',
      allergies: 'dipirona',
      bloodType: 'O-',
      emergencyContact: 'João (51) 99999-0000',
    })
    expect(result.ok && result.card).toMatchObject({
      allergies: 'dipirona',
      bloodType: 'O-',
      emergencyContact: 'João (51) 99999-0000',
    })
  })

  it('ida e volta entre cartão e formulário', () => {
    const result = parseCardForm({ ...emptyCardForm(), name: 'Ana', age: '7', bloodType: 'A+' })
    if (!result.ok) throw new Error('deveria ser válido')
    expect(parseCardForm(cardToForm(result.card))).toEqual(result)
    expect(healthCardSchema.safeParse(result.card).success).toBe(true)
  })
})
