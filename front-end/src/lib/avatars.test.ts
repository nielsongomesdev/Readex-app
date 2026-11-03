import { describe, expect, it } from 'vitest'
import { AVATAR_PRESETS, DEFAULT_AVATAR_PRESET, presetValue, resolveAvatar } from './avatars'

describe('resolveAvatar', () => {
  it('resolve presets para a imagem do mascote', () => {
    const first = AVATAR_PRESETS[0]
    expect(first).toBeDefined()
    expect(resolveAvatar(presetValue(first!.id))).toBe(first!.src)
    expect(resolveAvatar(DEFAULT_AVATAR_PRESET)).not.toBe('')
  })

  it('aceita imagens próprias em data URL e https', () => {
    expect(resolveAvatar('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA')
    expect(resolveAvatar('https://exemplo.com/foto.jpg')).toBe('https://exemplo.com/foto.jpg')
  })

  it('ignora valores inválidos ou perigosos', () => {
    expect(resolveAvatar('javascript:alert(1)')).toBe('')
    expect(resolveAvatar('preset:nao-existe')).toBe('')
    expect(resolveAvatar(null)).toBe('')
  })
})
