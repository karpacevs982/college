import 'server-only'

type CacheEntry = {
    value: unknown
    expiresAt: number
}

const g = globalThis as unknown as {
    __collegeServerCache?: Map<string, CacheEntry>
    __collegeServerInflight?: Map<string, Promise<unknown>>
}

const store = (g.__collegeServerCache ??= new Map<string, CacheEntry>())
const inflight = (g.__collegeServerInflight ??= new Map<string, Promise<unknown>>())

/**
 * Легкий in-memory TTL-кеш для серверних запитів до SQLite з дедуплікацією
 * одночасних запитів (запобігає шторму запитів на слабкому 1 GB RAM сервері).
 */
export async function cachedServerQuery<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
): Promise<T> {
    const now = Date.now()
    const hit = store.get(key)
    if (hit && hit.expiresAt > now) {
        return hit.value as T
    }

    const pending = inflight.get(key)
    if (pending) {
        return pending as Promise<T>
    }

    const promise = loader()
        .then((value) => {
            store.set(key, { value, expiresAt: Date.now() + ttlMs })
            return value
        })
        .finally(() => {
            inflight.delete(key)
        })

    inflight.set(key, promise)
    return promise
}

export function invalidateServerCache(prefix?: string): void {
    if (!prefix) {
        store.clear()
        return
    }
    for (const key of store.keys()) {
        if (key.startsWith(prefix)) {
            store.delete(key)
        }
    }
}
