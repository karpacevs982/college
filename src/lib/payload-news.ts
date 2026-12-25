import { getPayload, type Where } from 'payload'
import config from '@payload-config'
import { mapPayloadNewsToEditable, type EditableNewsItem } from './news-editor-types'

export interface NewsCardItem {
    id: string
    title: string
    excerpt: string
    content: string
    image: string | null
    date: string
    category: string
    author: string
    publishedAtIso: string
}

export interface ArchiveMonth {
    year: number
    month: number
    count: number
}

export async function getPayloadInstance() {
    return getPayload({ config })
}

export async function getPayloadNewsById(id: number, includeDraft = false) {
    const payload = await getPayload({ config })
    try {
        const doc = await payload.findByID({
            collection: 'news',
            id,
            depth: 2,
            draft: includeDraft,
        })
        if (!includeDraft && (doc as Record<string, unknown>)._status !== 'published') return null
        return doc
    } catch {
        return null
    }
}

export async function getPayloadNewsByIdOrSlug(idOrSlug: string, includeDraft = false) {
    if (/^\d+$/.test(idOrSlug)) {
        const byId = await getPayloadNewsById(Number(idOrSlug), includeDraft)
        if (byId) return byId
    }
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'news',
        where: { slug: { equals: idOrSlug } },
        limit: 1,
        depth: 2,
        draft: includeDraft,
    })
    const doc = res.docs[0]
    if (!doc) return null
    if (!includeDraft && (doc as Record<string, unknown>)._status !== 'published') return null
    return doc
}

export async function getPayloadAllEditableNews(): Promise<EditableNewsItem[]> {
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'news',
        sort: '-publishedAt',
        limit: 100,
        depth: 2,
        draft: true,
    })
    return (res.docs as unknown as Record<string, unknown>[]).map(mapPayloadNewsToEditable)
}

export async function getPayloadPublishedNews(limit = 20) {
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'news',
        where: { _status: { equals: 'published' } },
        sort: '-publishedAt',
        limit,
        depth: 1,
    })
    return res.docs as Array<Record<string, unknown>>
}

export function isSafeImageUrl(url: string): boolean {
    const trimmed = url.trim()
    if (!trimmed) return false
    if (/^(file:|cid:|javascript:)/i.test(trimmed)) return false
    if (/^[a-zA-Z]:[\\/]/.test(trimmed)) return false
    if (trimmed.includes('__IMG_')) return false
    return trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)
}

export function extractPayloadCoverUrl(
    cover: unknown,
    size: 'thumbnail' | 'card' | 'feature' | null = 'card',
): string | null {
    if (!cover || typeof cover !== 'object') return null
    const c = cover as Record<string, unknown>
    if (size) {
        const sizes = c.sizes as Record<string, unknown> | undefined
        const sized = sizes?.[size] as Record<string, unknown> | undefined
        if (sized && typeof sized.url === 'string' && isSafeImageUrl(sized.url)) {
            return sized.url.trim()
        }
    }
    return typeof c.url === 'string' && isSafeImageUrl(c.url) ? c.url.trim() : null
}

function resolveBlockImageUrl(
    media: unknown,
    externalUrl: unknown,
): string | null {
    if (media && typeof media === 'object') {
        const url = (media as Record<string, unknown>).url
        if (typeof url === 'string' && isSafeImageUrl(url)) return url.trim()
    }
    if (typeof externalUrl === 'string' && isSafeImageUrl(externalUrl)) return externalUrl.trim()
    return null
}

/**
 * Fallback cover: перша inline-картинка з content (image-блок або перше фото
 * галереї), у порядку появи. Використовується, коли coverImage не заповнений —
 * мігровані новини мають зображення лише всередині content.
 */
export function extractFirstContentImageUrl(content: unknown): string | null {
    if (!Array.isArray(content)) return null
    for (const raw of content) {
        if (!raw || typeof raw !== 'object') continue
        const block = raw as Record<string, unknown>
        if (block.blockType === 'image') {
            const url = resolveBlockImageUrl(block.media, block.externalUrl)
            if (url) return url
        } else if (block.blockType === 'gallery' && Array.isArray(block.images)) {
            for (const img of block.images) {
                if (!img || typeof img !== 'object') continue
                const i = img as Record<string, unknown>
                const url = resolveBlockImageUrl(i.media, i.externalUrl)
                if (url) return url
            }
        }
    }
    return null
}

function formatUkDate(iso: string): string {
    return new Date(iso).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })
}

export function payloadDocToCardItem(doc: Record<string, unknown>): NewsCardItem {
    const tags = Array.isArray(doc.tags)
        ? (doc.tags as Array<{ tag: string }>).map((t) => t.tag).filter(Boolean)
        : []
    const publishedAtIso = doc.publishedAt
        ? String(doc.publishedAt)
        : new Date().toISOString()
    return {
        id: String(doc.id ?? ''),
        title: String(doc.title ?? ''),
        excerpt: String(doc.excerpt ?? ''),
        content: '',
        image:
            extractPayloadCoverUrl(doc.coverImage, 'card') ??
            extractFirstContentImageUrl(doc.content),
        date: formatUkDate(publishedAtIso),
        category: tags.join(' · '),
        author: '',
        publishedAtIso,
    }
}

function buildDateRangeFilter(year?: number, month?: number) {
    if (year && month) {
        const start = new Date(year, month - 1, 1).toISOString()
        const end = new Date(year, month, 1).toISOString()
        return { greater_than_equal: start, less_than: end }
    }
    if (year) {
        const start = new Date(year, 0, 1).toISOString()
        const end = new Date(year + 1, 0, 1).toISOString()
        return { greater_than_equal: start, less_than: end }
    }
    return null
}

function applyTagFilter(where: Where, tag?: string) {
    const trimmedTag = tag?.trim()
    if (!trimmedTag) return
    const lower = trimmedTag.toLowerCase()
    if (lower === 'library' || lower === 'бібліотека' || lower === 'библиотека') {
        where['tags.tag'] = {
            in: [
                'library',
                'Library',
                'LIBRARY',
                'бібліотека',
                'Бібліотека',
                'БІБЛІОТЕКА',
                'библиотека',
                'Библиотека',
                'БИБЛИОТЕКА',
            ],
        }
    } else {
        where['tags.tag'] = { equals: trimmedTag }
    }
}

export async function getPayloadNewsList(opts: {
    limit?: number
    offset?: number
    year?: number
    month?: number
    tag?: string
}): Promise<{ items: NewsCardItem[]; total: number }> {
    const { limit = 10, offset = 0, year, month, tag } = opts
    const payload = await getPayload({ config })
    const where: Where = { _status: { equals: 'published' } }
    const dateFilter = buildDateRangeFilter(year, month)
    if (dateFilter) where.publishedAt = dateFilter
    applyTagFilter(where, tag)

    const page = Math.floor(offset / limit) + 1
    const res = await payload.find({
        collection: 'news',
        where,
        sort: '-publishedAt',
        limit,
        page,
        depth: 1,
    })
    return {
        items: res.docs.map((d) => payloadDocToCardItem(d as Record<string, unknown>)),
        total: res.totalDocs,
    }
}

export async function getPayloadNewsArchive(tag?: string): Promise<ArchiveMonth[]> {
    const payload = await getPayload({ config })
    const where: Where = { _status: { equals: 'published' } }
    applyTagFilter(where, tag)
    const res = await payload.find({
        collection: 'news',
        where,
        limit: 10000,
        pagination: false,
        depth: 0,
    })
    const counts = new Map<string, ArchiveMonth>()
    for (const doc of res.docs) {
        const iso = (doc as Record<string, unknown>).publishedAt
        if (typeof iso !== 'string') continue
        const d = new Date(iso)
        if (Number.isNaN(d.getTime())) continue
        const year = d.getFullYear()
        const month = d.getMonth() + 1
        const key = `${year}-${month}`
        const entry = counts.get(key) ?? { year, month, count: 0 }
        entry.count++
        counts.set(key, entry)
    }
    return Array.from(counts.values()).sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year
        return b.month - a.month
    })
}
