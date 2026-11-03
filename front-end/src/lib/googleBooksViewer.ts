interface GoogleBooksViewer {
  load: (identifier: string, notFound?: () => void, success?: () => void) => void
}

interface GoogleBooksNamespace {
  load: (options?: { language?: string }) => void
  setOnLoadCallback: (callback: () => void) => void
  DefaultViewer?: new (element: HTMLElement) => GoogleBooksViewer
}

interface GoogleLoaderWindow {
  google?: { books?: GoogleBooksNamespace }
}

const SCRIPT_URL = 'https://www.google.com/books/jsapi.js'
const LOAD_TIMEOUT_MS = 15000

let loadPromise: Promise<void> | null = null

function booksNamespace(): GoogleBooksNamespace | undefined {
  return (window as unknown as GoogleLoaderWindow).google?.books
}

function injectScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (booksNamespace()) {
      resolve()
      return
    }
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Não foi possível carregar o visualizador do Google Books. Verifique sua conexão.'))
    document.head.appendChild(script)
  })
}

function initializeViewerApi(): Promise<void> {
  return new Promise((resolve, reject) => {
    const books = booksNamespace()
    if (!books) {
      reject(new Error('O visualizador do Google Books não está disponível.'))
      return
    }
    if (books.DefaultViewer) {
      resolve()
      return
    }
    const started = Date.now()
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }
    books.load({ language: 'pt-BR' })
    books.setOnLoadCallback(finish)
    const poll = () => {
      if (settled) return
      if (booksNamespace()?.DefaultViewer) {
        finish()
        return
      }
      if (Date.now() - started > LOAD_TIMEOUT_MS) {
        settled = true
        reject(new Error('O visualizador do Google Books demorou demais para carregar.'))
        return
      }
      window.setTimeout(poll, 200)
    }
    poll()
  })
}

export function loadGoogleBooksViewer(): Promise<void> {
  if (booksNamespace()?.DefaultViewer) return Promise.resolve()
  if (!loadPromise) {
    loadPromise = injectScript()
      .then(initializeViewerApi)
      .catch((error) => {
        loadPromise = null
        throw error
      })
  }
  return loadPromise
}

function tryIdentifier(DefaultViewer: NonNullable<GoogleBooksNamespace['DefaultViewer']>, element: HTMLElement, identifier: string): Promise<boolean> {
  return new Promise((resolve) => {
    const viewer = new DefaultViewer(element)
    viewer.load(
      identifier,
      () => resolve(false),
      () => resolve(true),
    )
  })
}

export async function mountGoogleBooksPreview(element: HTMLElement, identifiers: string[]): Promise<string> {
  await loadGoogleBooksViewer()
  const DefaultViewer = booksNamespace()?.DefaultViewer
  if (!DefaultViewer) throw new Error('O visualizador do Google Books não está disponível.')

  for (const identifier of identifiers) {
    if (await tryIdentifier(DefaultViewer, element, identifier)) return identifier
  }
  throw new Error('Este livro não tem amostra liberada pela editora.')
}
