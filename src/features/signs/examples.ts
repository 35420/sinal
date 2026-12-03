import { Capacitor } from '@capacitor/core'
import { clear, createStore, del, get, keys, set } from 'idb-keyval'
import type { FramePoints, Point } from './quality'

/**
 * Exemplos de sinais gravados no próprio aparelho (só no APK de teste), para
 * treinar o modelo com mais pessoas. Guarda SÓ os pontos do corpo e das mãos,
 * nunca imagem. Ficam neste aparelho até a pessoa tocar em "Enviar exemplos".
 */
export type Example = {
  /** Código da pessoa que sinalizou (ex.: P1). Nunca o nome. */
  pessoa: string
  sinal: string
  /** Largura / altura da imagem da câmera (o pré-processamento precisa). */
  aspect: number
  quando: string
  /** Mesmo formato do treino em Python (ml/sinalsaude_ml/preprocess.py). */
  quadros: CompactFrame[]
}

/** Identifica um exemplo guardado, sem os pontos. */
export type ExampleRef = Pick<Example, 'pessoa' | 'sinal' | 'quando'>

export type CompactFrame = {
  pose: number[][] | null
  leftHand: number[][] | null
  rightHand: number[][] | null
}

/** Versões antigas do app guardavam todos os exemplos numa lista só, neste endereço. */
const OLD_KEY = 'sinalsaude-exemplos'

/**
 * Cada exemplo é um item separado: são ~100 KB cada, e com muita gente gravando uma
 * lista só (regravada inteira a cada sinal) travaria o celular.
 */
let database: ReturnType<typeof createStore> | null = null
const examplesStore = () => (database ??= createStore('sinalsaude-exemplos', 'exemplos'))

const keyOf = ({ pessoa, sinal, quando }: ExampleRef) => JSON.stringify([quando, pessoa, sinal])

const round = (value: number) => Math.round(value * 10000) / 10000

function compactPoints(points: Point[] | null, withVisibility: boolean): number[][] | null {
  if (!points) return null
  return points.map((p) =>
    withVisibility
      ? [round(p.x), round(p.y), round(p.z), round(p.visibility)]
      : [round(p.x), round(p.y), round(p.z)],
  )
}

export function compactFrames(frames: FramePoints[]): CompactFrame[] {
  return frames.map((f) => ({
    pose: compactPoints(f.pose, true),
    leftHand: compactPoints(f.leftHand, false),
    rightHand: compactPoints(f.rightHand, false),
  }))
}

/** O que está guardado, do mais antigo ao mais novo (só a identificação, sem os pontos). */
export async function loadExamples(): Promise<ExampleRef[]> {
  const old = (await get(OLD_KEY)) as Example[] | undefined
  if (old) {
    for (const example of old) await set(keyOf(example), example, examplesStore())
    await del(OLD_KEY)
  }
  return (await keys<string>(examplesStore())).sort().map((key) => {
    const [quando, pessoa, sinal] = JSON.parse(key) as [string, string, string]
    return { pessoa, sinal, quando }
  })
}

export async function addExample(example: Example): Promise<void> {
  await set(keyOf(example), example, examplesStore())
}

export async function removeExample(example: ExampleRef): Promise<void> {
  await del(keyOf(example), examplesStore())
}

export async function clearExamples(): Promise<void> {
  await del(OLD_KEY)
  await clear(examplesStore())
  await removeExportedFiles()
}

const FILE_PREFIX = 'exemplos-sinais-'
const EXAMPLES_PER_PART = 20

/** O arquivo de envio em pedaços, para nunca ter tudo na memória de uma vez. */
export async function* exportParts(examples: ExampleRef[]): AsyncGenerator<string> {
  yield '{"versao":1,"exemplos":['
  let first = true
  for (let i = 0; i < examples.length; i += EXAMPLES_PER_PART) {
    const part: string[] = []
    for (const ref of examples.slice(i, i + EXAMPLES_PER_PART)) {
      const example = await get<Example>(keyOf(ref), examplesStore())
      if (example) part.push(JSON.stringify(example))
    }
    if (part.length === 0) continue
    yield (first ? '' : ',') + part.join(',')
    first = false
  }
  yield ']}'
}

/** No APK, apaga as cópias feitas para o menu de compartilhar. */
async function removeExportedFiles(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const { Filesystem, Directory } = await import('@capacitor/filesystem')
  const { files } = await Filesystem.readdir({ path: '', directory: Directory.Cache })
  for (const { name } of files) {
    if (name.startsWith(FILE_PREFIX))
      await Filesystem.deleteFile({ path: name, directory: Directory.Cache })
  }
}

/**
 * Envia os exemplos como um arquivo .json: no APK, pelo menu de compartilhar do
 * Android (WhatsApp, Drive, e-mail…); no navegador, como download.
 */
export async function exportExamples(examples: ExampleRef[]): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
  const name = `${FILE_PREFIX}${stamp}.json`
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    await removeExportedFiles()
    const file = { path: name, directory: Directory.Cache, encoding: Encoding.UTF8 }
    let uri = ''
    for await (const data of exportParts(examples)) {
      if (uri) await Filesystem.appendFile({ ...file, data })
      else uri = (await Filesystem.writeFile({ ...file, data })).uri
    }
    await Share.share({ title: 'Exemplos de sinais', files: [uri] })
    return
  }
  const parts: string[] = []
  for await (const part of exportParts(examples)) parts.push(part)
  const url = URL.createObjectURL(new Blob(parts, { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}
