import { z } from 'zod'
import appMediaJson from './appMedia.json'
import questionsJson from './questions.json'
import regionsJson from './regions.json'
import sinceJson from './since.json'
import symptomsJson from './symptoms.json'
import {
  bodyRegionSchema,
  mediaItemSchema,
  questionSchema,
  sinceOptionSchema,
  symptomSchema,
  type QuestionCategory,
} from './schema'

/*
 * Conteúdo validado com Zod ao carregar. Se um JSON estiver errado, o app
 * falha cedo (e o teste de conteúdo também), em vez de mostrar dado quebrado.
 * Todo o conteúdo está com review "pending": aguardando revisão profissional.
 */
export const regions = z.array(bodyRegionSchema).parse(regionsJson)
export const symptoms = z.array(symptomSchema).parse(symptomsJson)
export const sinceOptions = z.array(sinceOptionSchema).parse(sinceJson)
export const questions = z.array(questionSchema).parse(questionsJson)
/** Vídeos das telas do app: boas-vindas, direitos e privacidade. */
export const appMedia = z.array(mediaItemSchema).parse(appMediaJson)
export const appMediaById = new Map(appMedia.map((m) => [m.id, m]))

/** Todos os itens com vídeo, para "Baixar vídeos". */
export const allMedia = [...appMedia, ...regions, ...symptoms, ...sinceOptions, ...questions]

/** Só vídeos já gravados entram no download. Os "em produção" ficam de fora. */
export const recordedVideoSources = allMedia
  .filter((item) => item.video.status !== 'pending')
  .map((item) => item.video.src)

export const regionById = new Map(regions.map((r) => [r.id, r]))
export const symptomById = new Map(symptoms.map((s) => [s.id, s]))
export const sinceById = new Map(sinceOptions.map((s) => [s.id, s]))
export const questionById = new Map(questions.map((q) => [q.id, q]))

/** Ordem e nomes das categorias na lista de perguntas. */
export const questionCategories: { id: QuestionCategory; labelPt: string }[] = [
  { id: 'medicines', labelPt: 'Remédios e alergia' },
  { id: 'history', labelPt: 'Saúde em geral' },
  { id: 'symptoms', labelPt: 'Sobre o que sente' },
  { id: 'other', labelPt: 'Outras perguntas' },
  { id: 'exams', labelPt: 'Avisos: exames e cuidados' },
  { id: 'guidance', labelPt: 'Avisos: orientações' },
]

export type { MediaItem } from './schema'
export type { BodyRegion, Question, QuestionCategory, SinceOption, Symptom } from './schema'
