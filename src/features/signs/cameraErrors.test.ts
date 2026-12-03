import { describe, expect, it } from 'vitest'
import { cameraErrorState, describeError } from './cameraErrors'

const domError = (name: string) => new DOMException('mensagem', name)

describe('cameraErrorState', () => {
  it('permissão negada', () => {
    expect(cameraErrorState(domError('NotAllowedError'))).toBe('denied')
    expect(cameraErrorState(domError('SecurityError'))).toBe('denied')
  })

  it('sem câmera livre', () => {
    for (const name of ['NotFoundError', 'OverconstrainedError', 'NotReadableError']) {
      expect(cameraErrorState(domError(name))).toBe('no_camera')
    }
  })

  it('navegador sem suporte', () => {
    expect(cameraErrorState(domError('NotSupportedError'))).toBe('unsupported')
  })

  it('qualquer outro erro', () => {
    expect(cameraErrorState(new Error('falhou'))).toBe('error')
    expect(cameraErrorState('texto')).toBe('error')
  })
})

describe('describeError', () => {
  it('mostra nome e mensagem', () => {
    expect(describeError(domError('NotAllowedError'))).toContain('NotAllowedError: mensagem')
    expect(describeError('texto')).toBe('texto')
  })
})
