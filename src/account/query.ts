import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../auth/context'
import type { Database } from '../supabase/types'

export type AccountClient = SupabaseClient<Database>
type Result<T> = { data: T; error: false } | { data: undefined; error: boolean }

export function useAccountQuery<T>(
  load: (client: AccountClient, userId: string, signal: AbortSignal) => Promise<T>,
) {
  const { client, session } = useAuth()
  const userId = session?.user.id
  const [attempt, setAttempt] = useState(0)
  const [resource, setResource] = useState<{ userId: string; attempt: number; result: Result<T> }>()
  useEffect(() => {
    if (!client || !userId) return
    const controller = new AbortController()
    void load(client, userId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setResource({ userId, attempt, result: { data, error: false } })
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResource({ userId, attempt, result: { data: undefined, error: true } })
      })
    return () => controller.abort()
  }, [attempt, client, userId, load])

  const result =
    resource && resource.userId === userId && resource.attempt === attempt
      ? resource.result
      : undefined
  return {
    data: result?.data,
    error: Boolean(result?.error),
    loading: Boolean(client && userId && !result),
    retry: () => setAttempt((value) => value + 1),
  }
}
