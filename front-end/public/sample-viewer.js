;(() => {
  const SCRIPT_URL = 'https://www.google.com/books/jsapi.js'
  const MESSAGE_SOURCE = 'readex-sample-viewer'
  const IDENTIFIER = /^(?:[A-Z]{2,6}:)?[A-Za-z0-9_-]{1,40}$/
  const MAX_IDENTIFIERS = 10
  const LOAD_TIMEOUT_MS = 15000
  const POLL_INTERVAL_MS = 200
  const appOrigin = new URL(window.location.href).origin

  const report = (status) => window.parent.postMessage({ source: MESSAGE_SOURCE, status }, appOrigin)

  const requestedIdentifiers = () =>
    decodeURIComponent(window.location.hash.slice(1))
      .split(',')
      .filter((identifier) => IDENTIFIER.test(identifier))
      .slice(0, MAX_IDENTIFIERS)

  const loadViewerScript = () =>
    new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SCRIPT_URL
      script.onload = resolve
      script.onerror = reject
      document.head.appendChild(script)
    })

  const viewerClass = () => window.google?.books?.DefaultViewer

  const waitForViewerClass = () =>
    new Promise((resolve, reject) => {
      const deadline = Date.now() + LOAD_TIMEOUT_MS
      window.google.books.load({ language: 'pt-BR' })
      const poll = () => {
        if (viewerClass()) return resolve(viewerClass())
        if (Date.now() > deadline) return reject(new Error('viewer timeout'))
        window.setTimeout(poll, POLL_INTERVAL_MS)
      }
      poll()
    })

  const showsBook = (Viewer, element, identifier) =>
    new Promise((resolve) => {
      new Viewer(element).load(
        identifier,
        () => resolve(false),
        () => resolve(true),
      )
    })

  const showFirstAvailable = async (Viewer, element, identifiers) => {
    for (const identifier of identifiers) {
      if (await showsBook(Viewer, element, identifier)) return true
    }
    return false
  }

  const start = async () => {
    try {
      const identifiers = requestedIdentifiers()
      if (identifiers.length === 0) return report('not-found')
      await loadViewerScript()
      const Viewer = await waitForViewerClass()
      const found = await showFirstAvailable(Viewer, document.getElementById('viewer'), identifiers)
      report(found ? 'ready' : 'not-found')
    } catch {
      report('unavailable')
    }
  }

  start()
})()
