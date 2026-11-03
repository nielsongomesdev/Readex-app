interface GoogleTokenResponse {
  access_token?: string
  error?: string
  error_description?: string
}

interface GoogleTokenClient {
  requestAccessToken: (overrides?: { prompt?: string }) => void
}

interface GoogleOAuth2 {
  initTokenClient: (config: {
    client_id: string
    scope: string
    prompt?: string
    callback: (response: GoogleTokenResponse) => void
    error_callback?: (error: { type?: string; message?: string }) => void
  }) => GoogleTokenClient
}

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } }
  }
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

export const isGoogleAuthConfigured = Boolean(clientId)

let scriptPromise: Promise<GoogleOAuth2> | null = null

function loadGoogleIdentity(): Promise<GoogleOAuth2> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2)
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise<GoogleOAuth2>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = () => {
      const oauth2 = window.google?.accounts?.oauth2
      if (oauth2) resolve(oauth2)
      else reject(new Error('Não foi possível carregar o login do Google.'))
    }
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Não foi possível carregar o login do Google. Verifique sua conexão.'))
    }
    document.head.appendChild(script)
  })

  return scriptPromise
}

export function preloadGoogleIdentity() {
  if (isGoogleAuthConfigured) loadGoogleIdentity().catch(() => undefined)
}

export async function requestGoogleAccessToken(): Promise<string> {
  if (!clientId) throw new Error('Login com Google não está disponível nesta instalação.')

  const oauth2 = await loadGoogleIdentity()

  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (response.access_token) resolve(response.access_token)
        else reject(new Error(response.error_description || 'O login com Google foi cancelado.'))
      },
      error_callback: (error) => {
        if (error.type === 'popup_closed') reject(new Error('A janela do Google foi fechada antes de concluir o login.'))
        else if (error.type === 'popup_failed_to_open') reject(new Error('O navegador bloqueou a janela do Google. Libere pop-ups para este site.'))
        else reject(new Error(error.message || 'Não foi possível concluir o login com Google.'))
      },
    })
    client.requestAccessToken({ prompt: 'select_account' })
  })
}
