import { describe, expect, it } from 'vitest'
import { splitIntoBatches } from './translationBatches'

const LIMITS = { maxTexts: 3, maxCharacters: 10 }

describe('splitIntoBatches', () => {
  it('mantém tudo em um pedido quando cabe nos limites', () => {
    expect(splitIntoBatches(['abc', 'de', 'f'], LIMITS)).toEqual([['abc', 'de', 'f']])
  })

  it('abre um novo pedido ao passar da quantidade de textos', () => {
    expect(splitIntoBatches(['a', 'b', 'c', 'd'], LIMITS)).toEqual([['a', 'b', 'c'], ['d']])
  })

  it('abre um novo pedido ao passar do total de caracteres, sem mudar a ordem', () => {
    expect(splitIntoBatches(['abcdef', 'ghijk', 'lm'], LIMITS)).toEqual([['abcdef'], ['ghijk', 'lm']])
  })

  it('envia sozinho um texto maior que o limite', () => {
    expect(splitIntoBatches(['a', 'abcdefghijklmno', 'b'], LIMITS)).toEqual([['a'], ['abcdefghijklmno'], ['b']])
  })

  it('não gera pedido para uma lista vazia', () => {
    expect(splitIntoBatches([], LIMITS)).toEqual([])
  })
})
