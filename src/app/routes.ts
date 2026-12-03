/** Caminhos das telas. URLs nunca carregam dados da pessoa. */
export const paths = {
  home: '/',
  welcome: '/boas-vindas',
  urgent: '/urgente',
  complaint: '/explicar',
  complaintWhere: '/explicar/onde',
  complaintWhat: '/explicar/o-que',
  complaintIntensity: '/explicar/quanto',
  complaintSince: '/explicar/desde',
  complaintReview: '/explicar/revisar',
  professional: '/profissional',
  questions: '/perguntas',
  board: '/escrever',
  card: '/cartao',
  rights: '/direitos',
  about: '/sobre',
  signs: '/sinais',
  listen: '/ouvir',
} as const

/** Tela do paciente para uma pergunta. O id da pergunta não é dado pessoal. */
export const questionPath = (id: string) => `/perguntas/${id}`
