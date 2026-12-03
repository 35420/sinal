/** Tipos do modelo de dados (seção 9). */

export type Complaint = {
  regionIds: string[]
  symptomIds: string[]
  /** 0 a 10; null = não informado. */
  intensity: number | null
  /** id de since.json; null = não informado. */
  since: string | null
  /** Texto livre opcional: "Tomei remédio". */
  tookMedicine?: string
  /** Momento da primeira resposta (ms). Usado para apagar após 12 h. */
  createdAt: number | null
}

export type Answer = 'yes' | 'no' | 'unknown' | 'not_understood' | 'understood'

/** Uma pergunta feita e a resposta do paciente. */
export type Exchange = {
  questionId: string
  answer: Answer
  /** Momento da resposta (ms). */
  at: number
}

export const answerLabels: Record<Answer, string> = {
  yes: 'Sim',
  no: 'Não',
  unknown: 'Não sei',
  not_understood: 'Não entendi',
  understood: 'Entendi',
}

export type CommunicationMode = 'libras' | 'writing' | 'lipreading'

export type HealthCard = {
  name: string
  age?: number
  communication: CommunicationMode[]
  allergies?: string
  medicines?: string
  conditions?: string
  bloodType?: string
  emergencyContact?: string
  address?: string
}

export const emptyComplaint = (): Complaint => ({
  regionIds: [],
  symptomIds: [],
  intensity: null,
  since: null,
  tookMedicine: '',
  createdAt: null,
})
