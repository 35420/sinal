// Copia os arquivos WASM do MediaPipe e do ONNX Runtime (node_modules) para public/.
// O app carrega tudo do próprio site: sem CDN, funciona offline e respeita a CSP.
// Roda sozinho antes de `npm run dev` e `npm run build`.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function copy(label, from, to, filter = () => true) {
  if (!existsSync(from)) {
    console.error(`${label} não encontrado. Rode \`npm install\` antes.`)
    process.exit(1)
  }
  rmSync(to, { recursive: true, force: true }) // sem arquivos velhos
  mkdirSync(to, { recursive: true })
  const files = readdirSync(from).filter(filter)
  for (const file of files) cpSync(join(from, file), join(to, file))
  console.log(`${label}: ${files.length} arquivos copiados para ${to.slice(root.length + 1)}`)
}

// MediaPipe: só a versão que o app carrega (FilesetResolver sem "module"),
// ~15 MB a menos no app e no APK.
copy(
  'MediaPipe WASM',
  join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm'),
  join(root, 'public', 'mediapipe', 'wasm'),
  (file) => file.startsWith('vision_wasm_internal.'),
)

// ONNX Runtime: só a versão WASM simples (sem WebGPU/JSEP), a que o app usa.
copy(
  'ONNX Runtime WASM',
  join(root, 'node_modules', 'onnxruntime-web', 'dist'),
  join(root, 'public', 'onnxruntime'),
  (file) => file === 'ort-wasm-simd-threaded.wasm' || file === 'ort-wasm-simd-threaded.mjs',
)
