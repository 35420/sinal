import { z } from 'zod'

/** Situação do vídeo em Libras (seção 6). */
export const videoStatusSchema = z.enum(['pending', 'recorded', 'validated'])

/** Situação da revisão do texto por profissional de saúde. */
export const reviewStatusSchema = z.enum(['pending', 'approved'])

const idSchema = z.string().regex(/^[a-z0-9_]+$/, 'id deve ser minúsculo, sem acento')

export const mediaItemSchema = z.object({
  id: idSchema,
  labelPt: z.string().min(1),
  /** Arquivo em public/pictograms. null enquanto não foi baixado do ARASAAC. */
  pictogram: z.string().startsWith('/pictograms/').nullable(),
  video: z.object({
    src: z.string().startsWith('/videos/'),
    status: videoStatusSchema,
    signer: z.string().min(1).optional(),
    reviewedBy: z.string().min(1).optional(),
  }),
  review: reviewStatusSchema,
})

export const bodyRegionSchema = mediaItemSchema.extend({
  /** Forma usada no resumo: "no peito", "na barriga". */
  inPt: z.string().min(1),
})

export const symptomSchema = mediaItemSchema.extend({
  /** Regiões onde o sintoma aparece primeiro. Lista vazia = sintoma geral. */
  regionIds: z.array(idSchema),
  redFlag: z.boolean(),
  /** Texto usado no resumo para o profissional. */
  summaryPt: z.string().min(1),
  /** Se true, o resumo junta a região: "Dor no peito". */
  localized: z.boolean(),
})

export const sinceOptionSchema = mediaItemSchema.extend({
  summaryPt: z.string().min(1),
})

export const questionCategorySchema = z.enum([
  'medicines',
  'history',
  'symptoms',
  'other',
  'exams',
  'guidance',
])

export const questionSchema = mediaItemSchema.extend({
  category: questionCategorySchema,
  /** yesno: SIM/NÃO/NÃO SEI/NÃO ENTENDI. instruction: ENTENDI/NÃO ENTENDI. */
  kind: z.enum(['yesno', 'instruction']),
})

export type VideoStatus = z.infer<typeof videoStatusSchema>
export type MediaItem = z.infer<typeof mediaItemSchema>
export type BodyRegion = z.infer<typeof bodyRegionSchema>
export type Symptom = z.infer<typeof symptomSchema>
export type SinceOption = z.infer<typeof sinceOptionSchema>
export type Question = z.infer<typeof questionSchema>
export type QuestionCategory = z.infer<typeof questionCategorySchema>
