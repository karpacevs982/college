const INTERNAL_HOSTS = new Set<string>([
    'coleggeee.duckdns.org',
    'www.coleggeee.duckdns.org',
    'localhost',
    '127.0.0.1',
    '13.53.163.61',
    '204.168.161.68',
])

export function extractHostname(hostHeader?: string | null): string | null {
    if (!hostHeader) return null
    const first = hostHeader.split(',')[0]?.trim().toLowerCase()
    if (!first) return null
    if (first.startsWith('[')) {
        const end = first.indexOf(']')
        return end !== -1 ? first.slice(1, end) : first
    }
    return first.split(':')[0] || null
}

function getKnownHosts(extraHosts?: Array<string | null | undefined>): Set<string> {
    const hosts = new Set(INTERNAL_HOSTS)
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    if (siteUrl) {
        try {
            hosts.add(new URL(siteUrl).hostname.toLowerCase())
        } catch {
            // ignore invalid env URL
        }
    }
    if (extraHosts) {
        for (const raw of extraHosts) {
            const h = extractHostname(raw)
            if (h) hosts.add(h)
        }
    }
    return hosts
}

/**
 * Перетворює внутрішні абсолютні URL (напр. https://coleggeee.duckdns.org/documents/12)
 * на відносні шляхи (/documents/12), не чіпаючи зовнішні посилання.
 */
export function normalizeInternalHref(
    raw: string,
    extraHosts?: Array<string | null | undefined>,
): string {
    const trimmed = raw.trim()
    if (!trimmed) return ''
    if (!/^https?:\/\//i.test(trimmed)) return trimmed

    try {
        const url = new URL(trimmed)
        const host = url.hostname.toLowerCase()
        if (!getKnownHosts(extraHosts).has(host)) {
            return trimmed
        }
        url.searchParams.delete('edit')
        url.searchParams.delete('preview')
        const pathname = url.pathname || '/'
        return `${pathname}${url.search}${url.hash}`
    } catch {
        return trimmed
    }
}

const JSON_LINK_KEYS = new Set([
    'href',
    'url',
    'ctaHref',
    'secondaryCtaHref',
    'externalUrl',
    'logoUrl',
])

function normalizeJsonValue(
    value: unknown,
    extraHosts?: Array<string | null | undefined>,
): unknown {
    if (Array.isArray(value)) {
        return value.map((item) => normalizeJsonValue(item, extraHosts))
    }
    if (value && typeof value === 'object') {
        const out: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            if (typeof v === 'string' && JSON_LINK_KEYS.has(k)) {
                out[k] = normalizeInternalHref(v, extraHosts)
            } else {
                out[k] = normalizeJsonValue(v, extraHosts)
            }
        }
        return out
    }
    return value
}

export function normalizeLinksInJsonString(
    jsonStr: string,
    extraHosts?: Array<string | null | undefined>,
): string {
    if (!jsonStr.trim()) return jsonStr
    try {
        const parsed = JSON.parse(jsonStr)
        return JSON.stringify(normalizeJsonValue(parsed, extraHosts))
    } catch {
        return jsonStr
    }
}

export function normalizeCardBulletText(
    text: string,
    extraHosts?: Array<string | null | undefined>,
): string {
    const sep = ' || '
    const idx = text.lastIndexOf(sep)
    if (idx === -1) return text
    const label = text.slice(0, idx)
    const href = text.slice(idx + sep.length)
    return `${label}${sep}${normalizeInternalHref(href, extraHosts)}`
}
