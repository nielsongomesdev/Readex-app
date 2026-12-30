import { describe, expect, it } from 'vitest'
import { readViewerStatus, sampleViewerIdentifiers, sampleViewerUrl } from './sampleViewer'

describe('sampleViewerIdentifiers', () => {
  it('tenta primeiro o volume do Google e depois os ISBNs', () => {
    expect(sampleViewerIdentifiers({ googleVolumeId: 'y_ZCDwAAQBAJ', identifiers: ['ISBN:9788532512062'] })).toEqual(['y_ZCDwAAQBAJ', 'ISBN:9788532512062'])
  })

  it('usa o volume do Google quando o livro veio sem ISBN', () => {
    expect(sampleViewerIdentifiers({ googleVolumeId: 'y_ZCDwAAQBAJ', identifiers: [] })).toEqual(['y_ZCDwAAQBAJ'])
  })

  it('usa só os ISBNs quando o livro não é do Google', () => {
    expect(sampleViewerIdentifiers({ googleVolumeId: null, identifiers: ['ISBN:9722325337'] })).toEqual(['ISBN:9722325337'])
  })

  it('não repete identificadores', () => {
    expect(sampleViewerIdentifiers({ googleVolumeId: 'abc', identifiers: ['abc'] })).toEqual(['abc'])
  })
})

describe('sampleViewerUrl', () => {
  it('passa os identificadores no fragmento, que não vai para o servidor nem quebra o cache offline', () => {
    expect(sampleViewerUrl(['ISBN:9722325337', 'ISBN:1408834960'])).toBe('/sample-viewer.html#ISBN%3A9722325337,ISBN%3A1408834960')
  })

  it('codifica caracteres que poderiam alterar o endereço', () => {
    expect(sampleViewerUrl(['a,b', 'c#d'])).toBe('/sample-viewer.html#a%2Cb,c%23d')
  })
})

describe('readViewerStatus', () => {
  it('lê os estados enviados pelo visualizador', () => {
    expect(readViewerStatus({ source: 'readex-sample-viewer', status: 'ready' })).toBe('ready')
    expect(readViewerStatus({ source: 'readex-sample-viewer', status: 'not-found' })).toBe('not-found')
    expect(readViewerStatus({ source: 'readex-sample-viewer', status: 'unavailable' })).toBe('unavailable')
  })

  it('ignora mensagens de outras origens de dados ou com estado desconhecido', () => {
    expect(readViewerStatus({ source: 'outro', status: 'ready' })).toBeNull()
    expect(readViewerStatus({ source: 'readex-sample-viewer', status: 'hacked' })).toBeNull()
    expect(readViewerStatus('ready')).toBeNull()
    expect(readViewerStatus(null)).toBeNull()
  })
})
