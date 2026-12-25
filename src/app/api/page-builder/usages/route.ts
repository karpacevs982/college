import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { parseCardBullet } from '@/lib/card-grid-merge'
import { resolveHubNodes, type DocumentHubFolder, type DriveNode } from '@/lib/document-hub-tree'
import { parseHeroButtons } from '@/lib/hero-buttons'
import { normalizeInternalHref } from '@/lib/normalize-internal-href'
import { pageSlugToHref } from '@/lib/page-slug'
import { parseParagraphSideConfig } from '@/lib/paragraph-side-actions'

export const dynamic = 'force-dynamic'

export type UsageEntry = {
    sourceType: 'page' | 'news' | 'tree' | 'linkList' | 'header' | 'footer'
    path: string[]
    openUrl?: string
    editUrl?: string
}

function collectLexicalUrls(node: unknown, out: Array<{ label: string; url: string }>) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
        for (const item of node) collectLexicalUrls(item, out)
        return
    }
    const rec = node as Record<string, unknown>
    if (rec.type === 'link' && rec.fields && typeof rec.fields === 'object') {
        const url = String((rec.fields as Record<string, unknown>).url ?? '').trim()
        if (url) {
            const labelParts: string[] = []
            const gatherText = (n: unknown) => {
                if (!n || typeof n !== 'object') return
                if (Array.isArray(n)) {
                    for (const x of n) gatherText(x)
                    return
                }
                const r = n as Record<string, unknown>
                if (typeof r.text === 'string' && r.text.trim()) labelParts.push(r.text.trim())
                if (r.children) gatherText(r.children)
            }
            gatherText(rec.children)
            out.push({ label: labelParts.join(' ') || 'Посилання в тексті', url })
        }
    }
    if (rec.root) collectLexicalUrls(rec.root, out)
    if (rec.children) collectLexicalUrls(rec.children, out)
}

function extractRelationId(val: unknown): string | null {
    if (val == null) return null
    if (typeof val === 'object' && 'id' in val) {
        const id = (val as { id?: unknown }).id
        return id != null ? String(id) : null
    }
    return String(val)
}

function pathMatchesTarget(rawHref: string | null | undefined, patterns: string[], filename?: string): boolean {
    if (!rawHref) return false
    const normalized = normalizeInternalHref(String(rawHref))
    if (!normalized) return false
    const clean = normalized.split('#')[0].split('?')[0].replace(/\/+$/, '') || '/'
    const decoded = (() => {
        try {
            return decodeURIComponent(clean)
        } catch {
            return clean
        }
    })()

    for (const p of patterns) {
        if (clean === p || decoded === p) return true
    }
    if (filename) {
        const enc = encodeURIComponent(filename)
        if (
            decoded.endsWith(`/uploads/payload/documents/${filename}`) ||
            decoded.endsWith(`/api/payload/documents/file/${filename}`) ||
            clean.endsWith(`/uploads/payload/documents/${enc}`) ||
            clean.endsWith(`/api/payload/documents/file/${enc}`)
        ) {
            return true
        }
    }
    return false
}

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const type = req.nextUrl.searchParams.get('type')
        const id = req.nextUrl.searchParams.get('id')?.trim()
        if ((type !== 'document' && type !== 'news') || !id) {
            return NextResponse.json({ error: 'Invalid type or id' }, { status: 400 })
        }

        const patterns: string[] = []
        let docFilename: string | undefined
        let hasLibraryTag = false
        let hasNoTags = false
        let newsStatus: string | undefined

        if (type === 'document') {
            let doc: Record<string, unknown> | null = null
            try {
                doc = (await payload.findByID({
                    collection: 'documents',
                    id,
                    depth: 0,
                })) as unknown as Record<string, unknown>
            } catch {
                doc = null
            }
            if (!doc) {
                return NextResponse.json({ usages: [] })
            }
            patterns.push(`/documents/${id}`, `/api/documents/${id}/download`)
            if (doc.legacyId != null) {
                const leg = String(doc.legacyId)
                patterns.push(`/article/${leg}`, `/api/articles/${leg}/file`)
            }
            if (typeof doc.filename === 'string' && doc.filename.trim()) {
                docFilename = doc.filename.trim()
            }
        } else {
            let newsDoc: Record<string, unknown> | null = null
            try {
                newsDoc = (await payload.findByID({
                    collection: 'news',
                    id,
                    depth: 0,
                    draft: true,
                })) as unknown as Record<string, unknown>
            } catch {
                newsDoc = null
            }
            if (!newsDoc) {
                return NextResponse.json({ usages: [] })
            }
            patterns.push(`/news/${id}`)
            if (typeof newsDoc.slug === 'string' && newsDoc.slug.trim()) {
                patterns.push(`/news/${newsDoc.slug.trim()}`)
            }
            const rawTags = Array.isArray(newsDoc.tags)
                ? (newsDoc.tags as Array<{ tag?: string | null }>)
                : []
            hasLibraryTag =
                Boolean(newsDoc.duplicateToLibrary) ||
                rawTags.some((t) => /^(library|бібліотека|библиотека)$/i.test(String(t?.tag ?? '').trim()))
            hasNoTags = !rawTags.some((t) => String(t?.tag ?? '').trim().length > 0)
            newsStatus = typeof newsDoc._status === 'string' ? newsDoc._status : undefined
        }

        const matches = (href?: string | null) => pathMatchesTarget(href, patterns, docFilename)

        const [articlesRes, newsRes, treesRes, nodesRes, linkListsRes, navGlobal, footerGlobal] =
            await Promise.all([
                payload.find({ collection: 'articles', limit: 500, depth: 0, draft: true }).catch(() => ({ docs: [] })),
                payload.find({ collection: 'news', limit: 300, depth: 0, draft: true }).catch(() => ({ docs: [] })),
                type === 'document'
                    ? payload.find({ collection: 'documentTrees', limit: 100, depth: 0 }).catch(() => ({ docs: [] }))
                    : Promise.resolve({ docs: [] }),
                type === 'document'
                    ? payload.find({ collection: 'treeNodes', limit: 2000, depth: 0 }).catch(() => ({ docs: [] }))
                    : Promise.resolve({ docs: [] }),
                payload.find({ collection: 'linkLists', limit: 200, depth: 0 }).catch(() => ({ docs: [] })),
                payload.findGlobal({ slug: 'navigation', depth: 0 }).catch(() => null),
                payload.findGlobal({ slug: 'footer', depth: 0 }).catch(() => null),
            ])

        const usages: UsageEntry[] = []
        const seenKeys = new Set<string>()
        const pushUsage = (entry: UsageEntry) => {
            const cleanedPath = entry.path.map((p) => String(p ?? '').trim()).filter(Boolean)
            if (cleanedPath.length === 0) return
            const key = `${entry.sourceType}|${cleanedPath.join('>')}|${entry.openUrl ?? ''}|${entry.editUrl ?? ''}`
            if (seenKeys.has(key)) return
            seenKeys.add(key)
            usages.push({ ...entry, path: cleanedPath })
        }

        // 1. Сторінки (articles / page-builder)
        for (const rawPage of articlesRes.docs as unknown as Array<Record<string, unknown>>) {
            const pageSlug = String(rawPage.slug ?? '')
            const pageTitle = String(rawPage.title ?? pageSlug ?? 'Сторінка')
            const pageHref = pageSlugToHref(pageSlug)
            const editUrl = `${pageHref}?edit=true`
            const content = Array.isArray(rawPage.content)
                ? (rawPage.content as Array<Record<string, unknown>>)
                : []

            for (const b of content) {
                const bt = String(b.blockType ?? '')
                const bTitle = String(b.title ?? '').trim()

                if (bt === 'hero') {
                    const buttons = parseHeroButtons(
                        b as {
                            buttonsData?: string | null
                            ctaLabel?: string | null
                            ctaHref?: string | null
                            secondaryCtaLabel?: string | null
                            secondaryCtaHref?: string | null
                        },
                    )
                    for (const btn of buttons) {
                        if (matches(btn.href)) {
                            pushUsage({
                                sourceType: 'page',
                                path: [pageTitle, 'Героблок', btn.label || 'Кнопка'],
                                openUrl: pageHref,
                                editUrl,
                            })
                        }
                    }
                } else if (bt === 'cardGrid') {
                    const blockName = bTitle ? `Сітка карток «${bTitle}»` : 'Сітка карток'
                    const cards = Array.isArray(b.cards)
                        ? (b.cards as Array<Record<string, unknown>>)
                        : []
                    for (const card of cards) {
                        const cTitle = String(card.title ?? '').trim() || 'Картка'
                        if (matches(card.href as string | undefined)) {
                            pushUsage({
                                sourceType: 'page',
                                path: [pageTitle, blockName, cTitle],
                                openUrl: pageHref,
                                editUrl,
                            })
                        }
                        const bullets = Array.isArray(card.bullets)
                            ? (card.bullets as Array<{ text?: string }>)
                            : []
                        for (const bl of bullets) {
                            const parsed = parseCardBullet(String(bl?.text ?? ''))
                            if (parsed.href && matches(parsed.href)) {
                                pushUsage({
                                    sourceType: 'page',
                                    path: [pageTitle, blockName, cTitle, parsed.label || 'Запис'],
                                    openUrl: pageHref,
                                    editUrl,
                                })
                            }
                        }
                    }
                } else if (bt === 'documentHub') {
                    const blockName = bTitle ? `Хаб документів «${bTitle}»` : 'Хаб документів'
                    const nodes = resolveHubNodes({
                        tree: b.tree,
                        folders: Array.isArray(b.folders)
                            ? (b.folders as DocumentHubFolder[])
                            : [],
                    })
                    const walkNodes = (list: DriveNode[], folders: string[]) => {
                        for (const n of list) {
                            if (n.isFolder) {
                                walkNodes(n.children ?? [], [...folders, n.title || 'Папка'])
                            } else if (matches(n.href)) {
                                pushUsage({
                                    sourceType: 'page',
                                    path: [pageTitle, blockName, ...folders, n.title || 'Файл'],
                                    openUrl: pageHref,
                                    editUrl,
                                })
                            }
                        }
                    }
                    walkNodes(nodes, [])
                } else if (bt === 'sidebarDirectory') {
                    const blockName = bTitle ? `Боковий каталог «${bTitle}»` : 'Боковий каталог'
                    const tabs = Array.isArray(b.tabs)
                        ? (b.tabs as Array<Record<string, unknown>>)
                        : []
                    for (const tab of tabs) {
                        const tabTitle = String(tab.title ?? '').trim() || 'Розділ'
                        if (matches(tab.href as string | undefined)) {
                            pushUsage({
                                sourceType: 'page',
                                path: [pageTitle, blockName, tabTitle],
                                openUrl: pageHref,
                                editUrl,
                            })
                        }
                        const items = Array.isArray(tab.items)
                            ? (tab.items as Array<Record<string, unknown>>)
                            : []
                        for (const it of items) {
                            const itTitle = String(it.title ?? '').trim() || 'Пункт'
                            if (matches(it.href as string | undefined)) {
                                pushUsage({
                                    sourceType: 'page',
                                    path: [pageTitle, blockName, tabTitle, itTitle],
                                    openUrl: pageHref,
                                    editUrl,
                                })
                            }
                            const subLinks = Array.isArray(it.subLinks)
                                ? (it.subLinks as Array<Record<string, unknown>>)
                                : []
                            for (const sub of subLinks) {
                                if (matches(sub.href as string | undefined)) {
                                    pushUsage({
                                        sourceType: 'page',
                                        path: [
                                            pageTitle,
                                            blockName,
                                            tabTitle,
                                            itTitle,
                                            String(sub.label ?? '').trim() || 'Посилання',
                                        ],
                                        openUrl: pageHref,
                                        editUrl,
                                    })
                                }
                            }
                        }
                    }
                } else if (bt === 'expandableCards') {
                    const blockName = bTitle ? `Розкладні картки «${bTitle}»` : 'Розкладні картки'
                    const categories = Array.isArray(b.categories)
                        ? (b.categories as Array<Record<string, unknown>>)
                        : []
                    for (const cat of categories) {
                        const catTitle = String(cat.title ?? '').trim() || 'Категорія'
                        const links = Array.isArray(cat.links)
                            ? (cat.links as Array<Record<string, unknown>>)
                            : []
                        for (const lnk of links) {
                            if (matches(lnk.href as string | undefined)) {
                                pushUsage({
                                    sourceType: 'page',
                                    path: [
                                        pageTitle,
                                        blockName,
                                        catTitle,
                                        String(lnk.title ?? '').trim() || 'Посилання',
                                    ],
                                    openUrl: pageHref,
                                    editUrl,
                                })
                            }
                        }
                    }
                } else if (bt === 'accordionFaq') {
                    const blockName = bTitle ? `Акордеон «${bTitle}»` : 'Акордеон'
                    const items = Array.isArray(b.items)
                        ? (b.items as Array<Record<string, unknown>>)
                        : []
                    for (const it of items) {
                        const itTitle = String(it.title ?? '').trim() || 'Пункт'
                        const links = Array.isArray(it.links)
                            ? (it.links as Array<Record<string, unknown>>)
                            : []
                        for (const lnk of links) {
                            if (matches(lnk.href as string | undefined)) {
                                pushUsage({
                                    sourceType: 'page',
                                    path: [
                                        pageTitle,
                                        blockName,
                                        itTitle,
                                        String(lnk.title ?? '').trim() || 'Посилання',
                                    ],
                                    openUrl: pageHref,
                                    editUrl,
                                })
                            }
                        }
                    }
                } else if (bt === 'buttonGroup') {
                    const buttons = Array.isArray(b.buttons)
                        ? (b.buttons as Array<Record<string, unknown>>)
                        : []
                    for (const btn of buttons) {
                        if (matches(btn.href as string | undefined)) {
                            pushUsage({
                                sourceType: 'page',
                                path: [pageTitle, 'Кнопки', String(btn.label ?? '').trim() || 'Кнопка'],
                                openUrl: pageHref,
                                editUrl,
                            })
                        }
                    }
                } else if (bt === 'infoCards') {
                    const blockName = bTitle ? `Інфо-картки «${bTitle}»` : 'Інфо-картки'
                    if (typeof b.cardsData === 'string' && b.cardsData.trim()) {
                        try {
                            const cards = JSON.parse(b.cardsData) as Array<Record<string, unknown>>
                            if (Array.isArray(cards)) {
                                for (const card of cards) {
                                    const cTitle = String(card.title ?? '').trim() || 'Картка'
                                    if (matches(card.href as string | undefined)) {
                                        pushUsage({
                                            sourceType: 'page',
                                            path: [pageTitle, blockName, cTitle],
                                            openUrl: pageHref,
                                            editUrl,
                                        })
                                    }
                                    const listKeys = ['actions', 'links', 'buttons']
                                    for (const lk of listKeys) {
                                        const arr = card[lk]
                                        if (!Array.isArray(arr)) continue
                                        for (const item of arr as Array<Record<string, unknown>>) {
                                            if (matches(item?.href as string | undefined)) {
                                                pushUsage({
                                                    sourceType: 'page',
                                                    path: [
                                                        pageTitle,
                                                        blockName,
                                                        cTitle,
                                                        String(item.label ?? item.title ?? '').trim() ||
                                                            'Посилання',
                                                    ],
                                                    openUrl: pageHref,
                                                    editUrl,
                                                })
                                            }
                                        }
                                    }
                                }
                            }
                        } catch {
                            // ignore invalid JSON
                        }
                    }
                } else if (bt === 'paragraph') {
                    const sideCfg = parseParagraphSideConfig(b.sideActionsData as string | null)
                    for (const it of sideCfg.items) {
                        if (matches(it.href)) {
                            pushUsage({
                                sourceType: 'page',
                                path: [pageTitle, 'Текстовий блок', it.label || 'Бічна кнопка'],
                                openUrl: pageHref,
                                editUrl,
                            })
                        }
                    }
                    const lexLinks: Array<{ label: string; url: string }> = []
                    collectLexicalUrls(b.content, lexLinks)
                    for (const lnk of lexLinks) {
                        if (matches(lnk.url)) {
                            pushUsage({
                                sourceType: 'page',
                                path: [pageTitle, 'Текстовий блок', lnk.label],
                                openUrl: pageHref,
                                editUrl,
                            })
                        }
                    }
                } else if (bt === 'featureSplit' || bt === 'ctaBanner') {
                    const label = bt === 'ctaBanner' ? 'Заклик до дії' : 'Блок з фото'
                    const blockName = bTitle ? `${label} «${bTitle}»` : label
                    if (matches(b.ctaHref as string | undefined)) {
                        pushUsage({
                            sourceType: 'page',
                            path: [pageTitle, blockName, String(b.ctaLabel ?? '').trim() || 'Кнопка'],
                            openUrl: pageHref,
                            editUrl,
                        })
                    }
                } else if (bt === 'linkList') {
                    const blockName = bTitle ? `Список посилань «${bTitle}»` : 'Список посилань'
                    const links = Array.isArray(b.links)
                        ? (b.links as Array<Record<string, unknown>>)
                        : []
                    for (const lnk of links) {
                        if (matches(lnk.href as string | undefined)) {
                            pushUsage({
                                sourceType: 'page',
                                path: [pageTitle, blockName, String(lnk.label ?? '').trim() || 'Посилання'],
                                openUrl: pageHref,
                                editUrl,
                            })
                        }
                    }
                } else if (bt === 'dynamicShowcase' && type === 'news') {
                    if (b.widget === 'libraryNews' && hasLibraryTag) {
                        pushUsage({
                            sourceType: 'page',
                            path: [
                                pageTitle,
                                bTitle || 'Новини бібліотеки',
                                'Автопідтягування (тег «library»)',
                            ],
                            openUrl: pageHref,
                            editUrl,
                        })
                    } else if (b.widget === 'untaggedNews' && hasNoTags && newsStatus === 'published') {
                        pushUsage({
                            sourceType: 'page',
                            path: [
                                pageTitle,
                                bTitle || 'Новини без тегів',
                                'Автопідтягування (без тегів)',
                            ],
                            openUrl: pageHref,
                            editUrl,
                        })
                    } else if (b.widget === 'latestNews' && newsStatus === 'published') {
                        pushUsage({
                            sourceType: 'page',
                            path: [pageTitle, bTitle || 'Останні новини', 'Стрічка новин'],
                            openUrl: pageHref,
                            editUrl,
                        })
                    }
                }
            }
        }

        // 2. Новини
        for (const rawNews of newsRes.docs as unknown as Array<Record<string, unknown>>) {
            const nId = String(rawNews.id ?? '')
            if (type === 'news' && nId === id) continue
            const nTitle = String(rawNews.title ?? `Новина #${nId}`)
            const openUrl = `/news/${nId}`
            const editUrl = `/admin/collections/news/${nId}`
            const content = Array.isArray(rawNews.content)
                ? (rawNews.content as Array<Record<string, unknown>>)
                : []

            for (const b of content) {
                const bt = String(b.blockType ?? '')
                if (bt === 'buttonGroup' && Array.isArray(b.buttons)) {
                    for (const btn of b.buttons as Array<Record<string, unknown>>) {
                        if (matches(btn.href as string | undefined)) {
                            pushUsage({
                                sourceType: 'news',
                                path: [
                                    `Новина «${nTitle}»`,
                                    'Кнопки',
                                    String(btn.label ?? '').trim() || 'Кнопка',
                                ],
                                openUrl,
                                editUrl,
                            })
                        }
                    }
                } else if (bt === 'linkList' && Array.isArray(b.links)) {
                    for (const lnk of b.links as Array<Record<string, unknown>>) {
                        if (matches(lnk.href as string | undefined)) {
                            pushUsage({
                                sourceType: 'news',
                                path: [
                                    `Новина «${nTitle}»`,
                                    'Список посилань',
                                    String(lnk.label ?? '').trim() || 'Посилання',
                                ],
                                openUrl,
                                editUrl,
                            })
                        }
                    }
                } else if (bt === 'paragraph') {
                    const sideCfg = parseParagraphSideConfig(b.sideActionsData as string | null)
                    for (const it of sideCfg.items) {
                        if (matches(it.href)) {
                            pushUsage({
                                sourceType: 'news',
                                path: [`Новина «${nTitle}»`, 'Текстовий блок', it.label || 'Бічна кнопка'],
                                openUrl,
                                editUrl,
                            })
                        }
                    }
                    const lexLinks: Array<{ label: string; url: string }> = []
                    collectLexicalUrls(b.content, lexLinks)
                    for (const lnk of lexLinks) {
                        if (matches(lnk.url)) {
                            pushUsage({
                                sourceType: 'news',
                                path: [`Новина «${nTitle}»`, 'Текстовий блок', lnk.label],
                                openUrl,
                                editUrl,
                            })
                        }
                    }
                }
            }
        }

        // 3. Бібліотеки документів (document-trees / tree-nodes)
        if (type === 'document') {
            const treeTitleById = new Map<string, string>()
            for (const t of treesRes.docs as unknown as Array<Record<string, unknown>>) {
                treeTitleById.set(String(t.id), String(t.title ?? `Бібліотека #${t.id}`))
            }
            const nodeById = new Map<string, Record<string, unknown>>()
            for (const n of nodesRes.docs as unknown as Array<Record<string, unknown>>) {
                nodeById.set(String(n.id), n)
            }
            for (const n of nodesRes.docs as unknown as Array<Record<string, unknown>>) {
                const docRel = extractRelationId(n.document)
                const extUrl = typeof n.externalUrl === 'string' ? n.externalUrl : undefined
                if (docRel !== id && !matches(extUrl)) continue

                const folders: string[] = []
                let curParentId = extractRelationId(n.parent)
                const guard = new Set<string>()
                while (curParentId && !guard.has(curParentId)) {
                    guard.add(curParentId)
                    const parentNode = nodeById.get(curParentId)
                    if (!parentNode) break
                    folders.unshift(String(parentNode.title ?? 'Папка'))
                    curParentId = extractRelationId(parentNode.parent)
                }

                const treeId = extractRelationId(n.tree)
                const treeLabel = treeId
                    ? `Бібліотека «${treeTitleById.get(treeId) ?? `#${treeId}`}»`
                    : 'Бібліотека документів'

                pushUsage({
                    sourceType: 'tree',
                    path: [treeLabel, ...folders, String(n.title ?? 'Документ')],
                    editUrl: `/admin/collections/treeNodes/${String(n.id)}`,
                })
            }
        }

        // 4. Списки посилань (link-lists)
        for (const list of linkListsRes.docs as unknown as Array<Record<string, unknown>>) {
            const lTitle = String(list.title ?? `Список #${list.id}`)
            const items = Array.isArray(list.items)
                ? (list.items as Array<Record<string, unknown>>)
                : []
            for (const it of items) {
                const href = (it.href ?? it.url) as string | undefined
                if (matches(href)) {
                    pushUsage({
                        sourceType: 'linkList',
                        path: [
                            `Список посилань «${lTitle}»`,
                            String(it.label ?? it.title ?? '').trim() || 'Пункт',
                        ],
                        editUrl: `/admin/collections/linkLists/${String(list.id)}`,
                    })
                }
            }
        }

        // 5. Хедер (navigation)
        if (navGlobal && typeof navGlobal === 'object') {
            const navItems = Array.isArray((navGlobal as { items?: unknown }).items)
                ? ((navGlobal as { items: Array<Record<string, unknown>> }).items)
                : []
            for (const it of navItems) {
                if (matches(it.url as string | undefined)) {
                    pushUsage({
                        sourceType: 'header',
                        path: ['Хедер (Меню сайту)', String(it.label ?? '').trim() || 'Пункт меню'],
                        openUrl: '/',
                    })
                }
            }
        }

        // 6. Футер (footer)
        if (footerGlobal && typeof footerGlobal === 'object') {
            const f = footerGlobal as {
                navLinks?: Array<{ label?: string; href?: string }>
                resources?: Array<{ label?: string; href?: string }>
            }
            for (const it of f.navLinks ?? []) {
                if (matches(it.href)) {
                    pushUsage({
                        sourceType: 'footer',
                        path: ['Футер (Навігація)', String(it.label ?? '').trim() || 'Посилання'],
                        openUrl: '/',
                    })
                }
            }
            for (const it of f.resources ?? []) {
                if (matches(it.href)) {
                    pushUsage({
                        sourceType: 'footer',
                        path: ['Футер (Ресурси)', String(it.label ?? '').trim() || 'Посилання'],
                        openUrl: '/',
                    })
                }
            }
        }

        return NextResponse.json({ usages })
    } catch (err) {
        console.error('[GET /api/page-builder/usages]', err)
        return NextResponse.json({ error: 'Помилка пошуку зв’язків' }, { status: 500 })
    }
}
