import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabaseClient: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

export async function signInWithGoogle() {
  if (!supabaseClient) {
    throw new Error('Login com Google não está disponível nesta instalação.')
  }

  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + '/auth-callback' },
  })

  if (error) throw error
}

export async function getSupabaseSession() {
  if (!supabaseClient) return null
  const { data, error } = await supabaseClient.auth.getSession()
  if (error) throw error
  return data.session
}
