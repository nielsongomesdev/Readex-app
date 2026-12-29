import { describe, expect, it } from 'vitest'
import { stripHtml, summaryToPayload, volumeToSummary } from './books'

describe('volumeToSummary', () => {
  it('normaliza um volume do catálogo', () => {
    const summary = volumeToSummary({
      id: 'abc',
      source: 'google',
      volumeInfo: {
        title: 'Duna',
        authors: ['Frank Herbert', 'Outro'],
        description: '<p>Arrakis.</p>',
        publishedDate: '2017-05-01',
        pageCount: 688,
        categories: ['Fiction', 'Science Fiction'],
        averageRating: 4.3,
        imageLinks: { thumbnail: 'https://books.google.com/capa.jpg' },
      },
    })
    expect(summary).toMatchObject({
      id: 'abc',
      title: 'Duna',
      author: 'Frank Herbert',
      publishedYear: 2017,
      pageCount: 688,
      rating: 4.3,
      description: 'Arrakis.',
    })
  })

  it('usa padrões honestos quando faltam dados', () => {
    const summary = volumeToSummary({ id: 'x', source: 'local', volumeInfo: { title: '', pageCount: 0 } })
    expect(summary.title).toBe('Título desconhecido')
    expect(summary.author).toBe('Autor desconhecido')
    expect(summary.pageCount).toBeNull()
    expect(summary.publishedYear).toBeNull()
    expect(summary.rating).toBeNull()
  })
})

describe('summaryToPayload', () => {
  it('só envia capas https e omite campos vazios', () => {
    const payload = summaryToPayload({
      id: 'x',
      title: 'Livro',
      author: 'Autora',
      cover: 'http://inseguro.com/capa.jpg',
      pageCount: null,
      categories: [],
      rating: null,
      ratingsCount: null,
      publisher: '',
      publishedYear: null,
      description: '',
    })
    expect(payload).toEqual({ id: 'x', title: 'Livro', author: 'Autora', description: null, coverUrl: null })
  })
})

describe('stripHtml', () => {
  it('remove tags mantendo o texto', () => {
    expect(stripHtml('<b>Olá</b> <i>mundo</i>')).toBe('Olá mundo')
  })

  it('separa parágrafos e quebras de linha em vez de colar o texto', () => {
    expect(stripHtml('<p>A.</p><p>B.</p>')).toBe('A.\nB.')
    expect(stripHtml('fim.<br>Começo<br />Outro')).toBe('fim.\nComeço\nOutro')
  })
})
