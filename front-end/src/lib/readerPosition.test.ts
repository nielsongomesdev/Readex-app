import { beforeEach, describe, expect, it } from 'vitest'
import { clearReaderPositions, readerPositionKey, resumeReaderPage, toPhysicalPage, toReaderPage } from './readerPosition'

describe('posição do leitor', () => {
  beforeEach(() => localStorage.clear())

  it('separa a posição por usuário e por livro', () => {
    expect(readerPositionKey('alice', 'PG1')).not.toBe(readerPositionKey('bruno', 'PG1'))
    expect(readerPositionKey('alice', 'PG1')).not.toBe(readerPositionKey('alice', 'PG2'))
  })

  it('apaga só as posições de leitura', () => {
    localStorage.setItem(readerPositionKey('alice', 'PG1'), '3')
    localStorage.setItem('theme', 'dark')

    clearReaderPositions()

    expect(localStorage.getItem(readerPositionKey('alice', 'PG1'))).toBeNull()
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('converte entre página do leitor e página física', () => {
    expect(toPhysicalPage(200, 400, 100)).toBe(50)
    expect(toReaderPage(50, 400, 100)).toBe(200)
    expect(toPhysicalPage(7, 30, 30)).toBe(7)
    expect(toReaderPage(0, 30, null)).toBe(1)
  })

  it('retoma do progresso do servidor quando ele está à frente da posição local', () => {
    const page = resumeReaderPage({ storedReaderPage: 3, savedPhysicalPage: 10, readerTotal: 30, physicalTotal: 30 })

    expect(page).toBe(10)
  })

  it('mantém a posição local quando ela já cobre o progresso salvo', () => {
    const page = resumeReaderPage({ storedReaderPage: 398, savedPhysicalPage: 100, readerTotal: 400, physicalTotal: 100 })

    expect(page).toBe(398)
  })

  it('usa o progresso do servidor quando não há posição local', () => {
    const page = resumeReaderPage({ storedReaderPage: null, savedPhysicalPage: 50, readerTotal: 400, physicalTotal: 100 })

    expect(page).toBe(200)
  })
})
