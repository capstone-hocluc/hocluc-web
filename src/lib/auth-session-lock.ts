// IndexedDB transactions provide a cross-tab mutex where Web Locks is unavailable.
const DATABASE = 'hocluc-auth-lock'
const STORE = 'locks'
const KEY = 'session'
const LEASE_MS = 120_000

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function changeLease(db: IDBDatabase, owner: string, release = false): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite')
    const store = transaction.objectStore(STORE)
    const request = store.get(KEY)
    let acquired = false
    request.onsuccess = () => {
      const current = request.result as { owner: string; expires: number } | undefined
      if (release) {
        if (current?.owner === owner) store.delete(KEY)
      } else if (!current || current.expires < Date.now() || current.owner === owner) {
        store.put({ owner, expires: Date.now() + LEASE_MS }, KEY)
        acquired = true
      }
    }
    transaction.oncomplete = () => resolve(acquired)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

export async function withFallbackAuthLock<T>(operation: () => Promise<T>): Promise<T> {
  const db = await openDatabase()
  const owner = crypto.randomUUID()
  try {
    while (!(await changeLease(db, owner))) await new Promise(resolve => setTimeout(resolve, 100))
    const heartbeat = setInterval(() => { void changeLease(db, owner).catch(() => {}) }, LEASE_MS / 3)
    try { return await operation() } finally {
      clearInterval(heartbeat)
      await changeLease(db, owner, true)
    }
  } finally { db.close() }
}
