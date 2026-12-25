import { getPayload } from 'payload'
import config from '@payload-config'

import { pageSlugToHref } from '@/lib/page-slug'

export type SearchItemType = 'page' | 'news' | 'course' | 'document'
export type SearchFilterType = 'all' | 'pages' | 'news' | 'courses' | 'documents'

export interface SearchResultItem {
    id: string
    type: SearchItemType
    title: string
    subtitle?: string
    href: string
    date?: string
    badge?: string
    external?: boolean
}

export interface SearchResponse {
    query: string
    total: number
    counts: {
        pages: number
        news: number
        courses: number
        documents: number
    }
    items: SearchResultItem[]
}

interface IndexedEntry {
    item: SearchResultItem
    titleLower: string
    searchText: string
    timestamp: number
}

const CACHE_TTL_MS = 60_000
let cachedIndex: { builtAt: number; entries: IndexedEntry[] } | null = null
let inflightBuild: Promise<IndexedEntry[]> | null = null

function formatUkDate(iso: string): string {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })
}

async function buildSearchIndex(): Promise<IndexedEntry[]> {
    const payload = await getPayload({ config })

    const [articlesRes, newsRes, coursesRes, documentsRes] = await Promise.all([
        payload
            .find({
                collection: 'articles',
                where: { _status: { equals: 'published' } },
                limit: 1000,
                pagination: false,
                depth: 0,
            })
            .catch(() => ({ docs: [] })),
        payload
            .find({
                collection: 'news',
                where: { _status: { equals: 'published' } },
                limit: 5000,
                pagination: false,
                sort: '-publishedAt',
                depth: 0,
            })
            .catch(() => ({ docs: [] })),
        payload
            .find({
                collection: 'courses',
                limit: 200,
                pagination: false,
                depth: 0,
            })
            .catch(() => ({ docs: [] })),
        payload
            .find({
                collection: 'documents',
                limit: 10000,
                pagination: false,
                depth: 0,
            })
            .catch(() => ({ docs: [] })),
    ])

    const entries: IndexedEntry[] = []

    for (const raw of articlesRes.docs as unknown as Array<Record<string, unknown>>) {
        const id = String(raw.id ?? '')
        const slug = String(raw.slug ?? '').trim()
        const title = String(raw.title ?? '').trim()
        if (!title || !slug) continue
        const excerpt = String(raw.excerpt ?? '').trim()
        const href = pageSlugToHref(slug)
        entries.push({
            item: {
                id: `page:${id}`,
                type: 'page',
                title,
                subtitle: excerpt || undefined,
                href,
                badge: 'Сторінка',
            },
            titleLower: title.toLowerCase(),
            searchText: `${title} ${excerpt} ${slug}`.toLowerCase(),
            timestamp: 0,
        })
    }

    for (const raw of newsRes.docs as unknown as Array<Record<string, unknown>>) {
        const id = String(raw.id ?? '')
        const title = String(raw.title ?? '').trim()
        if (!id || !title) continue
        const excerpt = String(raw.excerpt ?? '').trim()
        const publishedAt = typeof raw.publishedAt === 'string' ? raw.publishedAt : ''
        const ts = publishedAt ? new Date(publishedAt).getTime() : 0
        const tags = Array.isArray(raw.tags)
            ? (raw.tags as Array<{ tag?: string | null }>)
                  .map((t) => String(t?.tag ?? '').trim())
                  .filter(Boolean)
            : []
        entries.push({
            item: {
                id: `news:${id}`,
                type: 'news',
                title,
                subtitle: excerpt || (tags.length > 0 ? tags.join(' · ') : undefined),
                href: `/news/${id}`,
                date: publishedAt ? formatUkDate(publishedAt) : undefined,
                badge: 'Новина',
            },
            titleLower: title.toLowerCase(),
            searchText: `${title} ${excerpt} ${tags.join(' ')}`.toLowerCase(),
            timestamp: Number.isFinite(ts) ? ts : 0,
        })
    }

    for (const raw of coursesRes.docs as unknown as Array<Record<string, unknown>>) {
        const id = String(raw.id ?? '')
        const slug = String(raw.slug ?? '').trim()
        const title = String(raw.title ?? '').trim()
        if (!title || !slug) continue
        const code = String(raw.code ?? '').trim()
        const levelLabel =
            raw.level === 'bachelor' ? 'Бакалавр' : 'Фаховий молодший бакалавр'
        const subtitle = [code ? `Код ${code}` : '', levelLabel].filter(Boolean).join(' · ')
        entries.push({
            item: {
                id: `course:${id}`,
                type: 'course',
                title,
                subtitle: subtitle || undefined,
                href: `/courses/${slug}`,
                badge: code ? `Спеціальність ${code}` : 'Спеціальність',
            },
            titleLower: title.toLowerCase(),
            searchText: `${title} ${code} ${levelLabel} ${slug}`.toLowerCase(),
            timestamp: 0,
        })
    }

    for (const raw of documentsRes.docs as unknown as Array<Record<string, unknown>>) {
        const id = String(raw.id ?? '')
        const title = String(raw.title ?? '').trim()
        const url = String(raw.url ?? '').trim()
        if (!title || !url) continue
        const description = String(raw.description ?? '').trim()
        const subcategory = String(raw.subcategory ?? '').trim()
        const filename = String(raw.filename ?? '').trim()
        const subtitle = description || subcategory || filename || undefined
        const publishedAt = typeof raw.publishedAt === 'string' ? raw.publishedAt : ''
        const ts = publishedAt ? new Date(publishedAt).getTime() : 0
        entries.push({
            item: {
                id: `doc:${id}`,
                type: 'document',
                title,
                subtitle,
                href: url,
                date: publishedAt ? formatUkDate(publishedAt) : undefined,
                badge: 'Документ',
                external: true,
            },
            titleLower: title.toLowerCase(),
            searchText: `${title} ${description} ${subcategory} ${filename}`.toLowerCase(),
            timestamp: Number.isFinite(ts) ? ts : 0,
        })
    }

    return entries
}

async function getSearchIndex(): Promise<IndexedEntry[]> {
    const now = Date.now()
    if (cachedIndex && now - cachedIndex.builtAt < CACHE_TTL_MS) {
        return cachedIndex.entries
    }
    if (!inflightBuild) {
        inflightBuild = buildSearchIndex()
            .then((entries) => {
                cachedIndex = { builtAt: Date.now(), entries }
                return entries
            })
            .finally(() => {
                inflightBuild = null
            })
    }
    return inflightBuild
}

const FILTER_TO_TYPE: Record<Exclude<SearchFilterType, 'all'>, SearchItemType> = {
    pages: 'page',
    news: 'news',
    courses: 'course',
    documents: 'document',
}

export function parseSearchFilterType(raw?: string | null): SearchFilterType {
    const v = String(raw ?? '').toLowerCase()
    if (v === 'pages' || v === 'news' || v === 'courses' || v === 'documents') {
        return v
    }
    return 'all'
}

export async function searchSite(
    rawQuery: string,
    opts?: { type?: SearchFilterType; limit?: number },
): Promise<SearchResponse> {
    const query = rawQuery.trim()
    const filterType = opts?.type ?? 'all'
    const limit = Math.max(1, Math.min(opts?.limit ?? 20, 100))

    const emptyCounts = { pages: 0, news: 0, courses: 0, documents: 0 }
    if (query.length < 2) {
        return { query, total: 0, counts: emptyCounts, items: [] }
    }

    const qLower = query.toLowerCase()
    const tokens = qLower.split(/\s+/).filter(Boolean)
    if (tokens.length === 0) {
        return { query, total: 0, counts: emptyCounts, items: [] }
    }

    const entries = await getSearchIndex()
    const counts = { pages: 0, news: 0, courses: 0, documents: 0 }
    const scored: Array<{ entry: IndexedEntry; score: number }> = []

    for (const entry of entries) {
        let allMatch = true
        for (const tok of tokens) {
            if (!entry.searchText.includes(tok)) {
                allMatch = false
                break
            }
        }
        if (!allMatch) continue

        if (entry.item.type === 'page') counts.pages++
        else if (entry.item.type === 'news') counts.news++
        else if (entry.item.type === 'course') counts.courses++
        else if (entry.item.type === 'document') counts.documents++

        if (filterType !== 'all' && entry.item.type !== FILTER_TO_TYPE[filterType]) {
            continue
        }

        let score = 0
        if (entry.titleLower === qLower) score += 100
        else if (entry.titleLower.startsWith(qLower)) score += 60
        else if (entry.titleLower.includes(qLower)) score += 40

        for (const tok of tokens) {
            if (entry.titleLower.includes(tok)) score += 15
            else score += 5
        }

        if (entry.item.type === 'page' || entry.item.type === 'course') {
            score += 6
        }

        scored.push({ entry, score })
    }

    scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        return b.entry.timestamp - a.entry.timestamp
    })

    const total =
        filterType === 'all'
            ? counts.pages + counts.news + counts.courses + counts.documents
            : counts[filterType]

    return {
        query,
        total,
        counts,
        items: scored.slice(0, limit).map((s) => s.entry.item),
    }
}
