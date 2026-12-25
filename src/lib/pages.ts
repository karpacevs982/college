import 'server-only'

import { getPayload } from 'payload'
import config from '@payload-config'

import { getLinkListById, type LinkList } from './link-lists'
import { normalizePageSlug, pageSlugToHref } from './page-slug'
import { getPayloadCourses } from './payload-courses'
import { getPayloadNewsList } from './payload-news'
import { cachedServerQuery } from './server-cache'
import type { CourseCardData } from '@/types/courses'

type MediaObject = { url?: string; alt?: string; width?: number; height?: number }

type RawParent =
    | { slug?: string; title?: string; parent?: RawParent | number | string | null }
    | number
    | string
    | null
    | undefined

type RawPage = {
    id: number | string
    slug: string
    title: string
    layoutMode?: 'standard' | 'landing' | null
    _status?: 'draft' | 'published' | null
    excerpt?: string | null
    coverImage?: MediaObject | number | string | null
    content?: Array<Record<string, unknown>>
    parent?: RawParent
    seo?: { metaTitle?: string | null; metaDescription?: string | null } | null
}

export type Breadcrumb = { title: string; href: string }

export type PageDynamicData = {
    courses?: CourseCardData[]
    latestNews?: Awaited<ReturnType<typeof getPayloadNewsList>>['items']
    libraryNews?: Awaited<ReturnType<typeof getPayloadNewsList>>['items']
    untaggedNews?: Awaited<ReturnType<typeof getPayloadNewsList>>['items']
}

export type PageData = {
    id: number | string
    slug: string
    title: string
    layoutMode: 'standard' | 'landing'
    status: 'draft' | 'published'
    excerpt?: string
    coverImage?: MediaObject | null
    content: Array<Record<string, unknown>>
    breadcrumbs: Breadcrumb[]
    /** Резолвлені linkLists для блоків linkListRef, ключ = id як рядок. */
    linkLists: Record<string, LinkList>
    dynamicData: PageDynamicData
    seo: { metaTitle?: string; metaDescription?: string }
}

function buildBreadcrumbs(parent: RawParent): Breadcrumb[] {
    const chain: Breadcrumb[] = []
    let cur = parent
    let guard = 0
    while (cur && typeof cur === 'object' && cur.slug && guard < 6) {
        chain.unshift({ title: cur.title ?? cur.slug, href: pageSlugToHref(cur.slug) })
        cur = cur.parent
        guard += 1
    }
    return chain
}

function collectLinkListIds(content: Array<Record<string, unknown>>): string[] {
    const ids = new Set<string>()
    for (const block of content) {
        if (block.blockType !== 'linkListRef') continue
        const ref = block.linkList
        if (ref == null) continue
        if (typeof ref === 'object') {
            const id = (ref as { id?: number | string }).id
            if (id != null) ids.add(String(id))
        } else {
            ids.add(String(ref))
        }
    }
    return [...ids]
}

export async function getPageBySlug(
    rawSlug: string,
    opts: { draft?: boolean } = {},
): Promise<PageData | null> {
    const slug = normalizePageSlug(rawSlug)
    if (!slug) return null

    const isDraft = opts.draft ?? false
    const loader = async (): Promise<PageData | null> => {
        const payload = await getPayload({ config })
        const res = await payload.find({
            collection: 'articles',
            where: isDraft
                ? { slug: { equals: slug } }
                : {
                      and: [
                          { slug: { equals: slug } },
                          { _status: { equals: 'published' } },
                      ],
                  },
            limit: 1,
            depth: 2,
            draft: isDraft,
        })
        const raw = res.docs[0] as unknown as RawPage | undefined
        if (!raw) return null

        const content = raw.content ?? []

        // Підвантажуємо резолвлені linkLists для всіх linkListRef-блоків.
        const linkLists: Record<string, LinkList> = {}
        const needsCourses = content.some(
            (b) => b.blockType === 'dynamicShowcase' && b.widget === 'courses',
        )
        const newsBlocks = content.filter(
            (b) => b.blockType === 'dynamicShowcase' && b.widget === 'latestNews',
        )
        const maxNewsLimit = newsBlocks.reduce((acc, b) => {
            const lim = typeof b.limit === 'number' && b.limit > 0 ? b.limit : 4
            return Math.max(acc, lim)
        }, 0)

        const libraryNewsBlocks = content.filter(
            (b) => b.blockType === 'dynamicShowcase' && b.widget === 'libraryNews',
        )
        const maxLibraryNewsLimit = libraryNewsBlocks.reduce((acc, b) => {
            const lim = typeof b.limit === 'number' && b.limit > 0 ? b.limit : 6
            return Math.max(acc, lim)
        }, 0)

        const untaggedNewsBlocks = content.filter(
            (b) => b.blockType === 'dynamicShowcase' && b.widget === 'untaggedNews',
        )
        const maxUntaggedNewsLimit = untaggedNewsBlocks.reduce((acc, b) => {
            const lim = typeof b.limit === 'number' && b.limit > 0 ? b.limit : 6
            return Math.max(acc, lim)
        }, 0)

        const dynamicData: PageDynamicData = {}

        await Promise.all([
            ...collectLinkListIds(content).map(async (id) => {
                const list = await getLinkListById(id)
                if (list) linkLists[id] = list
            }),
            needsCourses
                ? getPayloadCourses().then((c) => {
                      dynamicData.courses = c
                  })
                : Promise.resolve(),
            maxNewsLimit > 0
                ? getPayloadNewsList({ limit: maxNewsLimit, offset: 0 }).then((r) => {
                      dynamicData.latestNews = r.items
                  })
                : Promise.resolve(),
            maxLibraryNewsLimit > 0
                ? getPayloadNewsList({
                      limit: maxLibraryNewsLimit,
                      offset: 0,
                      tag: 'library',
                  }).then((r) => {
                      dynamicData.libraryNews = r.items
                  })
                : Promise.resolve(),
            maxUntaggedNewsLimit > 0
                ? getPayloadNewsList({
                      limit: maxUntaggedNewsLimit,
                      offset: 0,
                      untagged: true,
                  }).then((r) => {
                      dynamicData.untaggedNews = r.items
                  })
                : Promise.resolve(),
        ])

        const cover =
            raw.coverImage && typeof raw.coverImage === 'object' ? (raw.coverImage as MediaObject) : null

        const defaultLayout: 'standard' | 'landing' =
            slug === 'home' ? 'landing' : raw.layoutMode === 'landing' ? 'landing' : 'standard'

        return {
            id: raw.id,
            slug: raw.slug,
            title: raw.title,
            layoutMode: defaultLayout,
            status: raw._status === 'draft' ? 'draft' : 'published',
            excerpt: raw.excerpt ?? undefined,
            coverImage: cover,
            content,
            breadcrumbs: buildBreadcrumbs(raw.parent),
            linkLists,
            dynamicData,
            seo: {
                metaTitle: raw.seo?.metaTitle ?? undefined,
                metaDescription: raw.seo?.metaDescription ?? undefined,
            },
        }
    }

    if (isDraft) return loader()
    return cachedServerQuery(`page:${slug}`, 30_000, loader)
}
