import { z } from 'zod'
import type { CommunicationMode, HealthCard } from './types'

export const communicationOptions: { value: CommunicationMode; labelPt: string }[] = [
  { value: 'libras', labelPt: 'Libras' },
  { value: 'writing', labelPt: 'Escrita' },
  { value: 'lipreading', labelPt: 'Leitura labial' },
]

export const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

const longText = z.string().trim().max(300, 'Use no máximo 300 letras.')

/** Formulário do cartão: tudo texto, como vem dos campos. */
export const cardFormSchema = z.object({
  name: z.string().trim().min(1, 'Escreva o nome.').max(80, 'Use no máximo 80 letras.'),
  age: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d{1,3}$/.test(v) && Number(v) <= 130), {
      message: 'Escreva só números, de 0 a 130.',
    }),
  communication: z
    .array(z.enum(['libras', 'writing', 'lipreading']))
    .min(1, 'Escolha pelo menos uma forma.'),
  allergies: longText,
  medicines: longText,
  conditions: longText,
  bloodType: z.enum(['', ...bloodTypes]),
  emergencyContact: longText,
  address: longText,
})

export type CardForm = z.infer<typeof cardFormSchema>
export type CardField = keyof CardForm

/** Cartão salvo no aparelho. Validado ao carregar: dado estranho é descartado. */
export const healthCardSchema = z.object({
  name: z.string().min(1),
  age: z.number().int().min(0).max(130).optional(),
  communication: z.array(z.enum(['libras', 'writing', 'lipreading'])).min(1),
  allergies: z.string().optional(),
  medicines: z.string().optional(),
  conditions: z.string().optional(),
  bloodType: z.enum(bloodTypes).optional(),
  emergencyContact: z.string().optional(),
  address: z.string().optional(),
})

export const emptyCardForm = (): CardForm => ({
  name: '',
  age: '',
  communication: ['libras'],
  allergies: '',
  medicines: '',
  conditions: '',
  bloodType: '',
  emergencyContact: '',
  address: '',
})

export function cardToForm(card: HealthCard | null): CardForm {
  if (!card) return emptyCardForm()
  return {
    name: card.name,
    age: card.age === undefined ? '' : String(card.age),
    communication: card.communication,
    allergies: card.allergies ?? '',
    medicines: card.medicines ?? '',
    conditions: card.conditions ?? '',
    bloodType: (card.bloodType as CardForm['bloodType']) ?? '',
    emergencyContact: card.emergencyContact ?? '',
    address: card.address ?? '',
  }
}

/**
 * Valida o formulário. Devolve o cartão (campos vazios ficam de fora) ou
 * os erros por campo, em português simples.
 */
export function parseCardForm(
  form: CardForm,
): { ok: true; card: HealthCard } | { ok: false; errors: Partial<Record<CardField, string>> } {
  const result = cardFormSchema.safeParse(form)
  if (!result.success) {
    const errors: Partial<Record<CardField, string>> = {}
    for (const issue of result.error.issues) {
      const field = issue.path[0] as CardField
      errors[field] ??= issue.message
    }
    return { ok: false, errors }
  }

  const v = result.data
  const optional = (text: string) => (text === '' ? undefined : text)
  const card: HealthCard = {
    name: v.name,
    communication: v.communication,
  }
  if (v.age !== '') card.age = Number(v.age)
  if (optional(v.allergies)) card.allergies = v.allergies
  if (optional(v.medicines)) card.medicines = v.medicines
  if (optional(v.conditions)) card.conditions = v.conditions
  if (v.bloodType !== '') card.bloodType = v.bloodType
  if (optional(v.emergencyContact)) card.emergencyContact = v.emergencyContact
  if (optional(v.address)) card.address = v.address
  return { ok: true, card }
}
