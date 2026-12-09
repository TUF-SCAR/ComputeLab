import { createClient } from '@supabase/supabase-js'
import type { Database } from './types'
import { publicConfig } from './config'

const config = publicConfig(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

const fetchWithTimeout: typeof fetch = (input, init) => {
  const controller = new AbortController()
  const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined)
  const abort = () => controller.abort(signal?.reason)
  if (signal?.aborted) abort()
  else signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(
    () => controller.abort(new DOMException('Request timed out.', 'TimeoutError')),
    12_000,
  )
  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  })
}

export const supabase = config
  ? createClient<Database>(config.url, config.key, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: ['/auth/confirm', '/reset-password'].includes(window.location.pathname),
      },
      global: { fetch: fetchWithTimeout },
    })
  : null
