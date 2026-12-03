// Build da versão de teste (187 sinais, public/models/teste/). O build normal usa os 20 da MINDS.
import { execSync } from 'node:child_process'

process.env.VITE_SIGN_MODEL_DIR = '/models/teste/'
execSync('npm run build', { stdio: 'inherit' })
