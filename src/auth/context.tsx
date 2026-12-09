import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../supabase/types'

type AuthState = {
  client: SupabaseClient<Database> | null
  session: Session | null
  status: 'loading' | 'ready' | 'unavailable'
  recovery: boolean
}

const initial: AuthState = { client: null, session: null, status: 'loading', recovery: false }
const AuthContext = createContext(initial)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState(initial)

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    void import('../supabase/client')
      .then(({ supabase: client }) => {
        if (!active) return
        if (!client) {
          setAuth({ ...initial, status: 'unavailable' })
          return
        }
        const { data } = client.auth.onAuthStateChange((event, session) => {
          if (!active) return
          setAuth((previous) => ({
            client,
            session,
            status: 'ready',
            recovery: Boolean(
              session &&
              (event === 'PASSWORD_RECOVERY' ||
                ((event !== 'SIGNED_IN' ||
                  previous.session?.access_token === session.access_token) &&
                  previous.session?.user.id === session.user.id &&
                  previous.recovery)),
            ),
          }))
        })
        unsubscribe = () => data.subscription.unsubscribe()
      })
      .catch(() => {
        if (active) setAuth({ ...initial, status: 'unavailable' })
      })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
