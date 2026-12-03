import { describe, expect, it } from 'vitest'
import { alertOptions, findRedFlags } from './redFlags'
import { buildSummary, communicationLine, joinPt } from './summary'
import { emptyComplaint, type Complaint, type HealthCard } from './types'

const complaint = (partial: Partial<Complaint>): Complaint => ({ ...emptyComplaint(), ...partial })
const card = (partial: Partial<HealthCard>): HealthCard => ({
  name: 'Teste',
  communication: ['libras'],
  ...partial,
})

describe('buildSummary', () => {
  it('queixa vazia: tudo vira "não informado"', () => {
    const summary = buildSummary(emptyComplaint())
    expect(summary.lines).toEqual([
      'Sintoma: não informado.',
      'Local: não informado.',
      'Quanto incomoda: não informado.',
      'Início: não informado.',
      'Remédio tomado: não informado.',
      'Alergia: não informado.',
    ])
    expect(summary.redFlags).toEqual([])
  })

  it('um sintoma com região', () => {
    const summary = buildSummary(
      complaint({ regionIds: ['head'], symptomIds: ['pain'], intensity: 6, since: 'since_today' }),
    )
    expect(summary.lines.slice(0, 3)).toEqual([
      'Dor na cabeça.',
      'Quanto incomoda: 6 de 10.',
      'Começou hoje.',
    ])
    expect(summary.lines).not.toContain('Local: cabeça.')
  })

  it('caso da especificação: dor no peito, falta de ar, alergia', () => {
    const summary = buildSummary(
      complaint({
        regionIds: ['chest'],
        symptomIds: ['shortness_of_breath', 'pain'],
        intensity: 8,
        since: 'since_today',
      }),
      card({ allergies: 'dipirona' }),
    )
    expect(summary.lines).toEqual([
      'Dor no peito.',
      'Falta de ar.',
      'Quanto incomoda: 8 de 10.',
      'Começou hoje.',
      'Remédio tomado: não informado.',
      'Alergia informada: dipirona.',
    ])
  })

  it('"quanto incomoda" nunca vira nota de um sintoma (ex.: febre)', () => {
    const summary = buildSummary(complaint({ symptomIds: ['fever'], intensity: 3 }))
    const text = summary.lines.join(' ')
    expect(text).not.toContain('Febre, 3 de 10')
    expect(summary.lines).toContain('Quanto incomoda: 3 de 10.')
  })

  it('um sintoma em várias regiões: a região vai junto', () => {
    const summary = buildSummary(
      complaint({ regionIds: ['belly', 'back'], symptomIds: ['pain'], intensity: 0 }),
    )
    expect(summary.lines[0]).toBe('Dor na barriga e nas costas.')
  })

  it('vários sintomas e várias regiões: a região vai numa linha própria', () => {
    // Caso real de teste: não dá para saber se a picada foi nos olhos ou no corpo.
    const summary = buildSummary(
      complaint({
        regionIds: ['eyes', 'whole_body'],
        symptomIds: ['fever', 'animal_bite'],
        intensity: 3,
        since: 'since_week_or_more',
        tookMedicine: '  paracetamol ',
      }),
    )
    expect(summary.lines).toEqual([
      'Febre.',
      'Picada de animal.',
      'Local: olhos e corpo todo.',
      'Quanto incomoda: 3 de 10.',
      'Começou há 1 semana ou mais.',
      'Tomou remédio: paracetamol.',
      'Alergia: não informado.',
    ])
  })

  it('sem sintoma localizado, a região vira frase própria', () => {
    const summary = buildSummary(
      complaint({ regionIds: ['chest', 'belly'], symptomIds: ['nausea'], intensity: 3 }),
    )
    expect(summary.lines).toContain('Local: peito e barriga.')
  })

  it('alerta: sintoma de alerta e combinação dor + peito', () => {
    const summary = buildSummary(
      complaint({ regionIds: ['chest'], symptomIds: ['pain', 'fainting'] }),
    )
    expect(summary.redFlags).toEqual(['Desmaio', 'Dor no peito'])
  })

  it('alergia não informada nunca vira "sem alergia"', () => {
    for (const allergies of [undefined, '', '   ']) {
      const text = buildSummary(complaint({}), card({ allergies })).lines.join(' ')
      expect(text).toContain('Alergia: não informado.')
      expect(text.toLowerCase()).not.toMatch(/sem alergia|nenhuma alergia|não tem alergia/)
    }
  })
})

describe('alertOptions', () => {
  it('tem os 9 alertas da seção 5, com "Dor no peito" primeiro', () => {
    expect(alertOptions.map((a) => a.labelPt)).toEqual([
      'Dor no peito',
      'Falta de ar',
      'Desmaio',
      'Sangramento intenso',
      'Inchaço na boca ou garganta',
      'Fraqueza de um lado do corpo',
      'Rosto torto',
      'Convulsão',
      'Picada de animal',
    ])
  })
})

describe('findRedFlags', () => {
  it('dor na cabeça não é alerta', () => {
    expect(findRedFlags({ regionIds: ['head'], symptomIds: ['pain'] })).toEqual([])
  })

  it('peito sem dor não é alerta', () => {
    expect(findRedFlags({ regionIds: ['chest'], symptomIds: ['cough'] })).toEqual([])
  })

  it('falta de ar é alerta em qualquer região', () => {
    expect(findRedFlags({ regionIds: [], symptomIds: ['shortness_of_breath'] })).toEqual([
      'Falta de ar',
    ])
  })
})

describe('communicationLine', () => {
  it('usa Libras quando não há cartão', () => {
    expect(communicationLine()).toBe('Sou surdo(a). Uso Libras.')
  })

  it('usa a forma salva no cartão', () => {
    expect(communicationLine({ communication: ['writing', 'lipreading'] })).toBe(
      'Sou surdo(a). Prefiro escrita. Faço leitura labial.',
    )
  })
})

describe('joinPt', () => {
  it('junta listas em português', () => {
    expect(joinPt([])).toBe('')
    expect(joinPt(['a'])).toBe('a')
    expect(joinPt(['a', 'b'])).toBe('a e b')
    expect(joinPt(['a', 'b', 'c'])).toBe('a, b e c')
  })
})
