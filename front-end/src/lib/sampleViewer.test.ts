import { describe, expect, it } from 'vitest'
import { readViewerStatus, sampleViewerUrl } from './sampleViewer'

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
