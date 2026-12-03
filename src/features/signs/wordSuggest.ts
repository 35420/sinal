/*
 * Completa a palavra que a pessoa está soletrando, só com listas do próprio app.
 * É só um atalho: a pessoa sempre pode continuar letra por letra.
 */

/** Do atendimento, do corpo, do que a pessoa sente e de casa. */
const COMMON =
  'DOR FEBRE TOSSE CABEÇA GARGANTA BARRIGA ESTÔMAGO PEITO COSTAS OUVIDO DENTE OLHO NARIZ BOCA ' +
  'BRAÇO PERNA JOELHO PESCOÇO CORAÇÃO PULMÃO RIM FÍGADO PELE SANGUE ALERGIA COCEIRA ENJOO VÔMITO ' +
  'DIARREIA TONTURA CANSAÇO FRAQUEZA DESMAIO CONVULSÃO ACIDENTE QUEDA GRAVIDEZ GRÁVIDA ' +
  'DIABETES PRESSÃO ASMA GRIPE COVID DENGUE INFECÇÃO CÂNCER DEPRESSÃO ANSIEDADE EXAME VACINA RECEITA ' +
  'REMÉDIO CIRURGIA CONSULTA HOSPITAL FARMÁCIA MÉDICO MÉDICA ENFERMEIRA DENTISTA INTÉRPRETE AMBULÂNCIA ' +
  'ENDEREÇO RUA AVENIDA BAIRRO NÚMERO CASA APARTAMENTO CIDADE TELEFONE DOCUMENTO CARTÃO ' +
  'HOJE ONTEM AMANHÃ SEMANA MÊS ANO MANHÃ TARDE NOITE ' +
  'MÃE PAI FILHO FILHA IRMÃO IRMÃ MARIDO ESPOSA AVÓ AVÔ AMIGO AMIGA VIZINHO ' +
  'LÁTEX IODO CAMARÃO LEITE AMENDOIM OVO GLÚTEN SOJA POEIRA'

/** Nomes próprios comuns no Brasil. */
const NAMES =
  'MARIA ANA JOSÉ JOÃO ANTÔNIO ANTÔNIA FRANCISCO FRANCISCA CARLOS PAULO PEDRO LUCAS LUIZ LUÍS MARCOS ' +
  'GABRIEL RAFAEL DANIEL MARCELO BRUNO EDUARDO FELIPE RAIMUNDO RODRIGO MANOEL MATEUS ANDRÉ FERNANDO ' +
  'FÁBIO LEONARDO GUSTAVO GUILHERME LEANDRO TIAGO ANDERSON RICARDO MÁRCIO JORGE SEBASTIÃO ALEXANDRE ' +
  'ROBERTO EDSON DIEGO VITOR SÉRGIO CLÁUDIO ARTHUR MIGUEL DAVI ADRIANA JULIANA MÁRCIA FERNANDA ' +
  'PATRÍCIA ALINE SANDRA CAMILA AMANDA BRUNA JÉSSICA LETÍCIA JÚLIA LUCIANA VANESSA MARIANA GABRIELA ' +
  'VERA VITÓRIA LARISSA CLÁUDIA BEATRIZ LUANA RITA SÔNIA RENATA ELIANE HELENA ALICE LAURA SOFIA ' +
  'SILVA SANTOS OLIVEIRA SOUZA RODRIGUES FERREIRA ALVES PEREIRA LIMA GOMES COSTA RIBEIRO MARTINS ' +
  'CARVALHO ALMEIDA LOPES SOARES FERNANDES VIEIRA BARBOSA ROCHA DIAS NASCIMENTO ANDRADE MOREIRA NUNES'

/** Princípios ativos comuns. Só com as letras exatas (ver `suggestWords`). */
const MEDICINES =
  'DIPIRONA PARACETAMOL IBUPROFENO NIMESULIDA DICLOFENACO CETOPROFENO TRAMADOL CODEÍNA MORFINA ' +
  'AMOXICILINA AZITROMICINA CEFALEXINA CIPROFLOXACINO PENICILINA SULFAMETOXAZOL NISTATINA MICONAZOL ' +
  'ALBENDAZOL IVERMECTINA LOSARTANA ENALAPRIL CAPTOPRIL ATENOLOL PROPRANOLOL ANLODIPINO ' +
  'HIDROCLOROTIAZIDA FUROSEMIDA ESPIRONOLACTONA SINVASTATINA VARFARINA CLOPIDOGREL AAS METFORMINA ' +
  'GLIBENCLAMIDA INSULINA LEVOTIROXINA OMEPRAZOL METOCLOPRAMIDA BROMOPRIDA SALBUTAMOL PREDNISONA ' +
  'DEXAMETASONA LORATADINA DIAZEPAM CLONAZEPAM FLUOXETINA SERTRALINA AMITRIPTILINA CARBAMAZEPINA ' +
  'FENITOÍNA FENOBARBITAL RISPERIDONA HALOPERIDOL LÍTIO ALOPURINOL'

const MAX = 3
const MIN_LETTERS = 2

/** Letras que a câmera mais confunde (docs/SIGN_RECOGNITION.md, "Alfabeto"). */
const CONFUSED = ['FT', 'SEA', 'MN', 'UVR']

/** Sem acento e com Ç = C, como as letras que a pessoa faz. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()

type Word = { text: string; key: string; exactOnly: boolean }

const list = (text: string, exactOnly: boolean): Word[] =>
  text.split(' ').map((word) => ({ text: word, key: plain(word), exactOnly }))

const WORDS: Word[] = [...list(COMMON, false), ...list(NAMES, false), ...list(MEDICINES, true)]

const alike = (a: string, b: string) =>
  CONFUSED.some((group) => group.includes(a) && group.includes(b))

/** Quantas letras do começo estão trocadas por uma parecida; null se não combina. */
function swaps(typed: string, key: string): number | null {
  let count = 0
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === key[i]) continue
    if (!alike(typed[i]!, key[i]!)) return null
    count++
  }
  return count
}

/** Até 3 palavras que começam com as letras soletradas, as exatas primeiro. */
export function suggestWords(letters: string[]): string[] {
  const typed = plain(letters.join(''))
  if (typed.length < MIN_LETTERS) return []
  const exact: string[] = []
  const close: string[] = []
  for (const word of WORDS) {
    if (word.text === letters.join('') || word.key.length < typed.length) continue
    const wrong = swaps(typed, word.key)
    if (wrong === 0) exact.push(word.text)
    // Uma troca só, com pelo menos 3 letras, e nunca para remédio: nomes parecidos de
    // remédios diferentes são perigosos.
    else if (wrong === 1 && typed.length >= 3 && !word.exactOnly) close.push(word.text)
  }
  return [...new Set([...exact, ...close])].slice(0, MAX)
}
