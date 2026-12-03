import { describe, expect, it } from 'vitest'
import { symptoms } from '../../content'
import { faceLevel } from './intensity'
import { splitByRegion } from './symptomOrder'

describe('splitByRegion', () => {
  it('sem região, mostra todos juntos', () => {
    const { first, others } = splitByRegion(symptoms, [])
    expect(first).toHaveLength(symptoms.length)
    expect(others).toHaveLength(0)
  })

  it('barriga: enjoo e dor vêm primeiro; nada é escondido', () => {
    const { first, others } = splitByRegion(symptoms, ['belly'])
    const firstIds = first.map((s) => s.id)
    expect(firstIds).toContain('nausea')
    expect(firstIds).toContain('pain')
    expect(firstIds).not.toContain('seizure')
    expect(first.length + others.length).toBe(symptoms.length)
  })
})

describe('faceLevel', () => {
  it('agrupa 0–10 em 5 rostos', () => {
    expect([0, 1, 2, 3, 4, 6, 7, 8, 9, 10].map(faceLevel)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4])
  })
})
