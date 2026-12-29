import { describe, expect, it } from 'vitest'
import vercelConfig from '../vercel.json?raw'
import indexHtml from '../index.html?raw'

interface HeaderRule {
  source: string
  headers: { key: string; value: string }[]
}

const CSP = 'Content-Security-Policy'
const rules = (JSON.parse(vercelConfig) as { headers: HeaderRule[] }).headers

function headersFor(path: string): Record<string, string> {
  const matching = rules.filter((rule) => new RegExp(`^${rule.source}$`).test(path))
  return Object.fromEntries(matching.flatMap((rule) => rule.headers.map((header) => [header.key, header.value])))
}

function directive(path: string, name: string): string[] {
  const entry = (headersFor(path)[CSP] ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `))
  return entry ? entry.split(/\s+/).slice(1) : []
}

describe('Content-Security-Policy das páginas', () => {
  it.each(['/', '/estante', '/ler/PG55752', '/assets/index-abc.js'])('vale para %s', (path) => {
    expect(directive(path, 'default-src')).toEqual(["'self'"])
    expect(headersFor(path)['X-Content-Type-Options']).toBe('nosniff')
    expect(headersFor(path)['X-Frame-Options']).toBe('DENY')
  })

  it('não libera script embutido, eval nem origem curinga para scripts', () => {
    const scripts = directive('/', 'script-src')
    expect(scripts).toContain("'self'")
    for (const forbidden of ["'unsafe-inline'", "'unsafe-eval'", '*', 'https:', 'data:']) {
      expect(scripts).not.toContain(forbidden)
    }
  })

  it('só aceita scripts do próprio app e do login do Google', () => {
    expect(directive('/', 'script-src')).toEqual(["'self'", 'https://accounts.google.com'])
  })

  it('só deixa a página conversar com a própria API e com o login', () => {
    const connections = directive('/', 'connect-src')
    expect(connections).toContain('https://readex-app.onrender.com')
    expect(connections).not.toContain('*')
    expect(connections).not.toContain('https:')
  })

  it('bloqueia plugins, troca de base e uso do app dentro de outro site', () => {
    expect(directive('/', 'object-src')).toEqual(["'none'"])
    expect(directive('/', 'base-uri')).toEqual(["'self'"])
    expect(directive('/', 'frame-ancestors')).toEqual(["'none'"])
  })

  it('o index.html não tem script embutido, que a política bloquearia', () => {
    const inlineScripts = [...indexHtml.matchAll(/<script(?![^>]*\ssrc=)[^>]*>/g)]
    expect(inlineScripts).toHaveLength(0)
  })
})

describe('Content-Security-Policy do service worker', () => {
  it.each(['/sw.js', '/workbox-2232118d.js'])('%s pode buscar capas que redirecionam para outros domínios', (path) => {
    expect(directive(path, 'connect-src')).toEqual(["'self'", 'https:'])
    expect(directive(path, 'script-src')).toEqual(["'self'"])
    expect(headersFor(path)['X-Content-Type-Options']).toBe('nosniff')
  })

  it.each(['/sw', '/sw.json', '/sw.js/x', '/workbox-qualquer', '/workbox-a.js/estante'])(
    'endereço parecido com o do service worker (%s) continua com a política das páginas',
    (path) => {
      expect(directive(path, 'connect-src')).toContain('https://readex-app.onrender.com')
      expect(directive(path, 'connect-src')).not.toContain('https:')
      expect(directive(path, 'frame-ancestors')).toEqual(["'none'"])
    },
  )
})

describe('Content-Security-Policy do visualizador de amostras', () => {
  const VIEWER = '/sample-viewer.html'

  it('roda sempre em sandbox, sem acesso à origem do app', () => {
    const sandbox = directive(VIEWER, 'sandbox')
    expect(sandbox).toContain('allow-scripts')
    expect(sandbox).not.toContain('allow-same-origin')
    expect(sandbox).not.toContain('allow-top-navigation')
  })

  it('só pode ser embutido pelo próprio app', () => {
    expect(directive(VIEWER, 'frame-ancestors')).toEqual(["'self'"])
    expect(headersFor(VIEWER)['X-Frame-Options']).toBe('SAMEORIGIN')
  })

  it('a página do app aceita embutir o visualizador, mas não os scripts do Google Books', () => {
    expect(directive('/', 'frame-src')).toContain("'self'")
    expect(directive('/', 'script-src').join(' ')).not.toMatch(/books\.google|www\.google/)
  })

  it.each(['/sample-viewer.html/x', '/sample-viewer.htmlx', '/sample-viewer', '/x/sample-viewer.html'])(
    'endereço parecido (%s) continua com a política das páginas',
    (path) => {
      expect(directive(path, 'sandbox')).toEqual([])
      expect(directive(path, 'script-src')).toEqual(["'self'", 'https://accounts.google.com'])
      expect(headersFor(path)['X-Frame-Options']).toBe('DENY')
    },
  )
})
