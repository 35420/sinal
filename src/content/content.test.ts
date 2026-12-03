import { describe, expect, it } from 'vitest'
import {
  allMedia,
  questionCategories,
  questions,
  regionById,
  regions,
  sinceOptions,
  symptoms,
} from './index'

describe('conteúdo', () => {
  it('tem as 15 regiões (braços e pernas por lado, boca e garganta separadas) e os 27 sintomas da seção 5', () => {
    expect(regions).toHaveLength(15)
    expect(symptoms).toHaveLength(27)
    expect(sinceOptions).toHaveLength(5)
  })

  it('tem as 12 perguntas e as 10 instruções da seção 5, todas com categoria', () => {
    expect(questions.filter((q) => q.kind === 'yesno')).toHaveLength(12)
    expect(questions.filter((q) => q.kind === 'instruction')).toHaveLength(10)
    const categoryIds = questionCategories.map((c) => c.id)
    for (const question of questions) expect(categoryIds).toContain(question.category)
  })

  it('não repete ids', () => {
    const ids = allMedia.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('só aponta para regiões que existem', () => {
    for (const symptom of symptoms) {
      for (const regionId of symptom.regionIds) {
        expect(regionById.has(regionId), `${symptom.id} → ${regionId}`).toBe(true)
      }
    }
  })

  it('marca como alerta exatamente os sintomas da seção 5', () => {
    const flagged = symptoms.filter((s) => s.redFlag).map((s) => s.id)
    expect(flagged.sort()).toEqual(
      [
        'animal_bite',
        'face_droop',
        'fainting',
        'heavy_bleeding',
        'mouth_throat_swelling',
        'one_side_weakness',
        'seizure',
        'shortness_of_breath',
      ].sort(),
    )
  })

  it('está todo aguardando revisão profissional e sem vídeo gravado', () => {
    for (const item of allMedia) {
      expect(item.review).toBe('pending')
      expect(item.video.status).toBe('pending')
      expect(item.video.src).toBe(`/videos/${item.id}.mp4`)
    }
  })

  it('usa no máximo 4 palavras nos botões de sintoma', () => {
    for (const symptom of symptoms) {
      expect(symptom.labelPt.split(' ').length, symptom.labelPt).toBeLessThanOrEqual(4)
    }
  })
})
