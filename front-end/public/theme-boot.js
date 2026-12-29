(function () {
  try {
    var prefs = JSON.parse(localStorage.getItem('readex-prefs') || '{}')
    var theme = prefs.theme || 'system'
    var dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    var root = document.documentElement
    if (dark) root.classList.add('dark')
    var sizes = { small: '15px', medium: '16px', large: '17.5px' }
    if (prefs.fontScale && sizes[prefs.fontScale]) root.style.fontSize = sizes[prefs.fontScale]
  } catch {
    return
  }
})()
