import { describe, expect, it } from 'vitest'
import { detectTextLanguage } from './textLanguage'

const ENGLISH =
  'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, and what is the use of a book, thought Alice, without pictures or conversations? So she was considering in her own mind whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies.'
const PORTUGUESE =
  'Uma noite destas, vindo da cidade para o Engenho Novo, encontrei no trem da Central um rapaz aqui do bairro, que eu conheço de vista e de chapéu. Cumprimentou-me, sentou-se ao pé de mim, falou da lua e dos ministros, e acabou recitando-me versos. A viagem era curta, e os versos pode ser que não fossem inteiramente maus. Sucedeu, porém, que como eu estava cansado, fechei os olhos três ou quatro vezes.'

const book = (page: string) => Array.from({ length: 12 }, () => page)

describe('detectTextLanguage', () => {
  it('reconhece um livro em inglês', () => {
    expect(detectTextLanguage(book(ENGLISH))).toBe('en')
  })

  it('reconhece um livro em português', () => {
    expect(detectTextLanguage(book(PORTUGUESE))).toBe('pt')
  })

  it('olha o meio do livro, não a folha de rosto', () => {
    const pages = [...Array.from({ length: 6 }, () => 'PROJECT GUTENBERG'), ...Array.from({ length: 6 }, () => ENGLISH)]

    expect(detectTextLanguage(pages)).toBe('en')
  })

  it('não arrisca quando há pouco texto', () => {
    expect(detectTextLanguage(['The end.'])).toBeNull()
    expect(detectTextLanguage([])).toBeNull()
  })

  it('reconhece um texto curto quando o mínimo de palavras é reduzido', () => {
    const synopsis = ['The story of the captain and his ship. It was the whale that had taken his leg.']

    expect(detectTextLanguage(synopsis)).toBeNull()
    expect(detectTextLanguage(synopsis, 5)).toBe('en')
  })

  it('não arrisca quando os idiomas se misturam', () => {
    expect(detectTextLanguage(book(`${ENGLISH} ${PORTUGUESE}`))).toBeNull()
  })
})
