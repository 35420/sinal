import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FACE_VERSION, PREPROCESS_VERSION, featuresFor, preprocessSequence } from './preprocess'
import type { FramePoints } from './quality'

/*
 * Paridade com o treino: o arquivo abaixo foi gerado pelo pré-processamento em
 * Python (ml/sinalsaude_ml/make_fixtures.py). O app precisa dar o mesmo resultado,
 * senão o modelo recebe no celular dados diferentes dos que viu no treino.
 */
type Case = {
  name: string
  aspect: number
  target: number
  version: number
  frames: FramePoints[]
  expected: number[][] | null
}

const fixture = JSON.parse(
  readFileSync(join(process.cwd(), 'tests/fixtures/preprocess/cases.json'), 'utf8'),
) as { versions: number[]; cases: Case[] }

describe('pré-processamento: app (TypeScript) = treino (Python)', () => {
  it('mesmas versões', () => {
    expect(fixture.versions).toEqual([PREPROCESS_VERSION, FACE_VERSION])
  })

  for (const testCase of fixture.cases) {
    it(testCase.name, () => {
      const out = preprocessSequence(
        testCase.frames,
        testCase.aspect,
        testCase.target,
        testCase.version,
      )
      if (testCase.expected === null) {
        expect(out).toBeNull()
        return
      }
      expect(out).not.toBeNull()
      expect(out).toHaveLength(testCase.expected.length)
      expect(out![0]).toHaveLength(featuresFor(testCase.version)!)
      let maxDiff = 0
      testCase.expected.forEach((row, t) =>
        row.forEach((value, k) => {
          maxDiff = Math.max(maxDiff, Math.abs(out![t]![k]! - value))
        }),
      )
      expect(maxDiff).toBeLessThan(1e-9)
    })
  }
})
