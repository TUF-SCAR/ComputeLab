import type { AccountClient } from '../account/query'
import { writeLearningEvent } from './records'
import type { LearningEvent } from './records'
import type { Json } from '../supabase/types'

type Draft = { version: number; configuration: Json; updatedAt: number }
type QueuedEvent = { id: string; userId: string; event: LearningEvent }
let database: Promise<IDBDatabase> | undefined

function openDatabase() {
  if (database) return database
  database = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('computelab', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('drafts')
      request.result
        .createObjectStore('learning', { keyPath: 'id' })
        .createIndex('userId', 'userId')
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        database = undefined
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  }).catch((error: unknown) => {
    database = undefined
    throw error
  })
  return database
}

async function transact<T>(
  store: 'drafts' | 'learning',
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await openDatabase()
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(store, mode)
    const request = run(transaction.objectStore(store))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Local storage transaction aborted.'))
    transaction.onerror = () => reject(transaction.error ?? request.error)
  })
}

export const localDrafts = {
  read: (key: string): Promise<Draft | undefined> =>
    transact('drafts', 'readonly', (store) => store.get(key)),
  save: (key: string, draft: Draft) =>
    transact('drafts', 'readwrite', (store) => store.put(draft, key)),
  remove: (key: string) => transact('drafts', 'readwrite', (store) => store.delete(key)),
}

export function queueLearningEvent(userId: string, event: LearningEvent) {
  return transact('learning', 'readwrite', (store) =>
    store.put({ id: crypto.randomUUID(), userId, event } satisfies QueuedEvent),
  )
}

// A failed write leaves its event queued. The database treats two tabs retrying the same event idempotently.
export async function syncLearningEvents(
  client: AccountClient,
  userId: string,
  signal?: AbortSignal,
) {
  const queued: QueuedEvent[] = await transact('learning', 'readonly', (store) =>
    store.index('userId').getAll(userId, 100),
  )
  const failed: string[] = []
  for (const entry of queued) {
    if (signal?.aborted) break
    try {
      await writeLearningEvent(client, userId, entry.event, signal)
    } catch {
      failed.push(entry.id)
      continue
    }
    await transact('learning', 'readwrite', (store) => store.delete(entry.id))
  }
  return { failed, more: queued.length === 100 }
}
