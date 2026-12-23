import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import * as cheerio from 'cheerio'
import type { AnyNode } from 'domhandler'

import { plainTextToLexical } from '@/components/cms/visual-builder/block-templates'
import { normalizePageSlug } from '@/lib/page-slug'
import { invalidateServerCache } from '@/lib/server-cache'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const SOURCE_HOME_URL = 'http://kk.nau.edu.ua/'

const CYR_TO_LAT: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z',
    и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
    р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
    ь: '', ю: 'yu', я: 'ya', ы: 'y', э: 'e', ё: 'yo', ъ: '',
}

function transliterateSlug(text: string): string {
    const lower = text.toLowerCase().trim()
    let out = ''
    for (const ch of lower) {
        out += ch in CYR_TO_LAT ? CYR_TO_LAT[ch] : ch
    }
    const slug = normalizePageSlug(out)
    return slug.slice(0, 72).replace(/-+$/g, '') || `kurs-${Date.now()}`
}

async function fetchHtml(url: string): Promise<string> {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    try {
        const res = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; CollegeImporter/1.0)',
                Accept: 'text/html,application/xhtml+xml',
            },
            redirect: 'follow',
            signal: ctrl.signal,
            cache: 'no-store',
        })
        if (!res.ok) {
            throw new Error(`HTTP ${res.status} (${url})`)
        }
        return await res.text()
    } finally {
        clearTimeout(timer)
    }
}

type FoundCourseLink = {
    title: string
    url: string
}

function extractShortCourseLinks(homeHtml: string, baseUrl: string): FoundCourseLink[] {
    const $ = cheerio.load(homeHtml)
    const found: FoundCourseLink[] = []
    const seenUrls = new Set<string>()

    const menuTriggers = $('a, span, button').filter((_, el) => {
        const directText = $(el).clone().children().remove().end().text().replace(/\s+/g, ' ').trim()
        const fullText = $(el).text().replace(/\s+/g, ' ').trim()
        return /^короткострокові\s+курси$/i.test(directText) || /^короткострокові\s+курси$/i.test(fullText)
    })

    menuTriggers.each((_, trigger) => {
        const parentLi = $(trigger).closest('li')
        const container = parentLi.length > 0 ? parentLi : $(trigger).parent()
        const subLinks = container.find('ul a, .sub-menu a, .dropdown-menu a, .nav-child a')

        subLinks.each((__, aEl) => {
            const rawHref = ($(aEl).attr('href') || '').trim()
            const title = $(aEl).text().replace(/\s+/g, ' ').trim()
            if (!title || /^короткострокові\s+курси$/i.test(title)) return
            if (!rawHref || rawHref === '#' || rawHref.startsWith('javascript:')) return

            try {
                const resolved = new URL(rawHref, baseUrl).toString()
                if (seenUrls.has(resolved)) return
                seenUrls.add(resolved)
                found.push({ title, url: resolved })
            } catch {
                // ignore invalid URLs
            }
        })
    })

    return found
}

function serializeInline($: cheerio.CheerioAPI, node: AnyNode): string {
    if (node.type === 'text') {
        return (node.data ?? '').replace(/\s+/g, ' ')
    }
    if (node.type !== 'tag') return ''
    const tag = node.name.toLowerCase()
    if (tag === 'br') return '\n'
    if (tag === 'script' || tag === 'style' || tag === 'noscript') return ''

    const inner = $(node)
        .contents()
        .toArray()
        .map((c) => serializeInline($, c))
        .join('')

    const clean = inner.trim()
    if (!clean) return inner.includes(' ') ? ' ' : ''

    if (tag === 'strong' || tag === 'b') return `**${clean}**`
    if (tag === 'em' || tag === 'i') return `*${clean}*`
    if (tag === 'u') return `__${clean}__`
    return inner
}

function extractCourseBlocks(
    courseHtml: string,
    courseTitle: string,
    pageUrl: string,
): {
    excerpt: string
    blocks: Array<Record<string, unknown>>
} {
    const $ = cheerio.load(courseHtml)
    $(
        'script, style, noscript, iframe, nav, header, footer, form, .breadcrumbs, .breadcrumb, .pagination, .moduletable, .sharedaddy, .jp-relatedposts',
    ).remove()

    const rootSelectors = [
        '.entry-content',
        '[itemprop="articleBody"]',
        '.item-page',
        '.post-content',
        'article',
        '#content',
        'main',
        'body',
    ]
    let root: cheerio.Cheerio<AnyNode> = $('body').first()
    for (const sel of rootSelectors) {
        const candidate = $(sel).first()
        if (candidate.length > 0 && candidate.text().replace(/\s+/g, ' ').trim().length > 20) {
            root = candidate
            break
        }
    }

    // Прибираємо h1 з контенту, бо заголовок уже виводиться зверху сторінки
    const firstH1 = root.find('h1').first()
    if (firstH1.length > 0) {
        firstH1.remove()
    }

    const blocks: Array<Record<string, unknown>> = []
    let pendingLines: string[] = []
    const plainSentences: string[] = []
    const collectedLinks: Array<{ label: string; href: string }> = []
    const seenHrefs = new Set<string>()

    const flushText = () => {
        const joined = pendingLines.join('\n').trim()
        pendingLines = []
        if (!joined) return
        blocks.push({
            blockType: 'paragraph',
            content: plainTextToLexical(joined),
        })
    }

    const collectLinksIn = (el: AnyNode) => {
        $(el)
            .find('a')
            .each((_, aEl) => {
                const rawHref = ($(aEl).attr('href') || '').trim()
                const label = $(aEl).text().replace(/\s+/g, ' ').trim()
                if (!rawHref || rawHref === '#' || rawHref.startsWith('javascript:')) return
                const isDocOrExt =
                    /\.(pdf|docx?|xlsx?|pptx?|zip|rar)(\?|$)/i.test(rawHref) ||
                    /forms\.gle|docs\.google\.com|drive\.google\.com/i.test(rawHref) ||
                    /^https?:\/\//i.test(rawHref)
                if (!isDocOrExt || !label) return
                try {
                    const abs = new URL(rawHref, pageUrl).toString()
                    if (seenHrefs.has(abs)) return
                    seenHrefs.add(abs)
                    collectedLinks.push({ label, href: abs })
                } catch {
                    // ignore
                }
            })
    }

    const visit = (el: AnyNode) => {
        if (el.type === 'text') {
            const t = (el.data ?? '').replace(/\s+/g, ' ').trim()
            if (t) {
                pendingLines.push(t)
                plainSentences.push(t)
            }
            return
        }
        if (el.type !== 'tag') return
        const tag = el.name.toLowerCase()

        if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
            const text = $(el).text().replace(/\s+/g, ' ').trim()
            if (!text || text.toLowerCase() === courseTitle.toLowerCase()) return
            flushText()
            blocks.push({
                blockType: 'heading',
                level: tag === 'h4' ? 'h4' : tag === 'h3' ? 'h3' : 'h2',
                text,
            })
            return
        }

        if (tag === 'p' || tag === 'blockquote') {
            collectLinksIn(el)
            const txt = serializeInline($, el)
                .replace(/\n{2,}/g, '\n')
                .trim()
            if (txt) {
                pendingLines.push(txt)
                plainSentences.push($(el).text().replace(/\s+/g, ' ').trim())
            } else {
                const imgs = $(el).find('img').toArray()
                for (const img of imgs) {
                    const src = ($(img).attr('src') || '').trim()
                    if (!src || src.startsWith('data:')) continue
                    try {
                        const abs = new URL(src, pageUrl).toString()
                        flushText()
                        blocks.push({
                            blockType: 'image',
                            externalUrl: abs,
                            caption: ($(img).attr('alt') || '').trim() || undefined,
                        })
                    } catch {
                        // ignore
                    }
                }
            }
            return
        }

        if (tag === 'ul' || tag === 'ol') {
            collectLinksIn(el)
            const items = $(el).children('li').toArray()
            items.forEach((li, idx) => {
                const liText = serializeInline($, li).replace(/\s+/g, ' ').trim()
                if (!liText) return
                pendingLines.push(tag === 'ol' ? `${idx + 1}. ${liText}` : `• ${liText}`)
                plainSentences.push($(li).text().replace(/\s+/g, ' ').trim())
            })
            return
        }

        if (tag === 'table') {
            const trs = $(el).find('tr').toArray()
            if (trs.length === 0) return
            const headers: string[] = []
            const rows: string[][] = []
            trs.forEach((tr, rIdx) => {
                const ths = $(tr).children('th').toArray()
                const tds = $(tr).children('th, td').toArray()
                const vals = tds.map((cell) => $(cell).text().replace(/\s+/g, ' ').trim())
                if (vals.every((v) => !v)) return
                if (rIdx === 0 && ths.length > 0) {
                    headers.push(...vals)
                } else {
                    rows.push(vals)
                }
            })
            if (rows.length > 0 || headers.length > 0) {
                flushText()
                blocks.push({
                    blockType: 'dataTable',
                    headerColor: 'blue',
                    splitMultilineCells: true,
                    tableData: {
                        headers: headers.length > 0 ? headers : Array.from({ length: rows[0]?.length || 1 }, () => ''),
                        rows,
                    },
                })
            }
            return
        }

        if (tag === 'img') {
            const src = ($(el).attr('src') || '').trim()
            if (!src || src.startsWith('data:')) return
            try {
                const abs = new URL(src, pageUrl).toString()
                flushText()
                blocks.push({
                    blockType: 'image',
                    externalUrl: abs,
                    caption: ($(el).attr('alt') || '').trim() || undefined,
                })
            } catch {
                // ignore
            }
            return
        }

        // Контейнер (div, section, span тощо) — обходимо дітей
        const children = $(el).contents().toArray()
        for (const child of children) {
            visit(child)
        }
    }

    for (const child of root.contents().toArray()) {
        visit(child)
    }
    flushText()

    if (collectedLinks.length > 0) {
        blocks.push({
            blockType: 'linkList',
            title: 'Матеріали та посилання',
            links: collectedLinks,
        })
    }

    if (blocks.length === 0) {
        const fallbackText = root.text().replace(/\s+/g, ' ').trim() || courseTitle
        blocks.push({
            blockType: 'paragraph',
            content: plainTextToLexical(fallbackText),
        })
        plainSentences.push(fallbackText)
    }

    const rawExcerpt = plainSentences.join(' ').replace(/\s+/g, ' ').trim()
    const excerpt =
        rawExcerpt.length > 155
            ? `${rawExcerpt.slice(0, 152).replace(/\s+\S*$/, '')}...`
            : rawExcerpt || `Короткостроковий курс «${courseTitle}»`

    return { excerpt, blocks }
}

export async function POST(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const homeHtml = await fetchHtml(SOURCE_HOME_URL)
        const discovered = extractShortCourseLinks(homeHtml, SOURCE_HOME_URL)

        if (discovered.length === 0) {
            return NextResponse.json(
                { error: 'Не вдалося знайти пункти підменю «Короткострокові курси» на kk.nau.edu.ua' },
                { status: 502 },
            )
        }

        // Знаходимо існуючу сторінку /korotkostrokovi-kursi (або створюємо базову)
        const parentRes = await payload.find({
            collection: 'articles',
            where: { slug: { equals: 'korotkostrokovi-kursi' } },
            limit: 1,
            draft: true,
            depth: 0,
        })

        let parentDoc = parentRes.docs[0] as
            | {
                  id: number | string
                  title?: string
                  layoutMode?: 'landing' | 'standard'
                  content?: Array<Record<string, unknown>>
              }
            | undefined

        if (!parentDoc) {
            parentDoc = (await payload.create({
                collection: 'articles',
                draft: false,
                data: {
                    title: 'Короткострокові курси',
                    slug: 'korotkostrokovi-kursi',
                    layoutMode: 'standard',
                    content: [
                        {
                            blockType: 'cardGrid',
                            title: 'Програми короткострокових курсів',
                            columns: '3',
                            background: 'transparent',
                            cards: [],
                        },
                    ],
                    _status: 'published',
                },
            })) as unknown as typeof parentDoc
        }

        // Перевіряємо існуючу дочірню сторінку BUSINESS ENGLISH для збереження однакового макету
        const sampleChildRes = await payload.find({
            collection: 'articles',
            where: { slug: { like: 'korotkostrokovi-kursi/%' } },
            limit: 5,
            draft: true,
            depth: 0,
        })
        const sampleChild = sampleChildRes.docs[0] as
            | { layoutMode?: 'landing' | 'standard' }
            | undefined
        const childLayoutMode: 'landing' | 'standard' = sampleChild?.layoutMode || 'standard'

        const parentBlocks = Array.isArray(parentDoc?.content)
            ? (JSON.parse(JSON.stringify(parentDoc.content)) as Array<Record<string, unknown>>)
            : []

        // Визначаємо, в якому блоці вже знаходиться «BUSINESS ENGLISH», щоб наслідувати його вигляд
        let targetBlockIdx = -1
        let templateIcon = 'BookOpen'
        let templateColor = 'blue'
        const existingTitlesLower = new Set<string>()
        const existingHrefsLower = new Set<string>()

        for (let bi = 0; bi < parentBlocks.length; bi++) {
            const b = parentBlocks[bi]
            const bt = String(b.blockType ?? '')
            if (bt === 'cardGrid' && Array.isArray(b.cards)) {
                for (const c of b.cards as Array<Record<string, unknown>>) {
                    const t = String(c.title ?? '').trim().toLowerCase()
                    const h = String(c.href ?? '').trim().toLowerCase()
                    if (t) existingTitlesLower.add(t)
                    if (h) existingHrefsLower.add(h)
                    if (t.includes('business english')) {
                        targetBlockIdx = bi
                        if (c.icon) templateIcon = String(c.icon)
                        if (c.color) templateColor = String(c.color)
                    }
                }
            } else if (bt === 'infoCards' && Array.isArray(b.cardsData)) {
                for (const c of b.cardsData as Array<Record<string, unknown>>) {
                    const t = String(c.title ?? '').trim().toLowerCase()
                    if (t) existingTitlesLower.add(t)
                    if (t.includes('business english')) {
                        targetBlockIdx = bi
                        if (c.icon) templateIcon = String(c.icon)
                        if (c.color) templateColor = String(c.color)
                    }
                }
            } else if (bt === 'linkList' && Array.isArray(b.links)) {
                for (const l of b.links as Array<Record<string, unknown>>) {
                    const t = String(l.label ?? '').trim().toLowerCase()
                    const h = String(l.href ?? '').trim().toLowerCase()
                    if (t) existingTitlesLower.add(t)
                    if (h) existingHrefsLower.add(h)
                    if (t.includes('business english')) targetBlockIdx = bi
                }
            } else if (bt === 'buttonGroup' && Array.isArray(b.buttons)) {
                for (const btn of b.buttons as Array<Record<string, unknown>>) {
                    const t = String(btn.label ?? '').trim().toLowerCase()
                    const h = String(btn.href ?? '').trim().toLowerCase()
                    if (t) existingTitlesLower.add(t)
                    if (h) existingHrefsLower.add(h)
                    if (t.includes('business english')) {
                        targetBlockIdx = bi
                        if (btn.color) templateColor = String(btn.color)
                    }
                }
            } else if (bt === 'sidebarDirectory' && Array.isArray(b.tabs)) {
                for (const tab of b.tabs as Array<Record<string, unknown>>) {
                    const t = String(tab.title ?? '').trim().toLowerCase()
                    const h = String(tab.href ?? '').trim().toLowerCase()
                    if (t) existingTitlesLower.add(t)
                    if (h) existingHrefsLower.add(h)
                    if (t.includes('business english')) {
                        targetBlockIdx = bi
                        if (tab.icon) templateIcon = String(tab.icon)
                    }
                    if (Array.isArray(tab.items)) {
                        for (const it of tab.items as Array<Record<string, unknown>>) {
                            const itTitle = String(it.title ?? '').trim().toLowerCase()
                            const itHref = String(it.href ?? '').trim().toLowerCase()
                            if (itTitle) existingTitlesLower.add(itTitle)
                            if (itHref) existingHrefsLower.add(itHref)
                            if (itTitle.includes('business english')) targetBlockIdx = bi
                        }
                    }
                }
            } else if (bt === 'accordionFaq' && Array.isArray(b.items)) {
                for (const item of b.items as Array<Record<string, unknown>>) {
                    const q = String(item.question ?? '').trim().toLowerCase()
                    if (q.includes('business english')) targetBlockIdx = bi
                    if (Array.isArray(item.links)) {
                        for (const l of item.links as Array<Record<string, unknown>>) {
                            const t = String(l.label ?? '').trim().toLowerCase()
                            const h = String(l.href ?? '').trim().toLowerCase()
                            if (t) existingTitlesLower.add(t)
                            if (h) existingHrefsLower.add(h)
                            if (t.includes('business english')) targetBlockIdx = bi
                        }
                    }
                }
            }
        }

        if (targetBlockIdx === -1) {
            targetBlockIdx = parentBlocks.findIndex((b) =>
                ['cardGrid', 'linkList', 'buttonGroup', 'infoCards'].includes(String(b.blockType ?? '')),
            )
        }
        if (targetBlockIdx === -1) {
            parentBlocks.push({
                blockType: 'cardGrid',
                title: 'Програми короткострокових курсів',
                columns: '3',
                background: 'transparent',
                cards: [],
            })
            targetBlockIdx = parentBlocks.length - 1
        }

        let importedCount = 0
        let skippedCount = 0
        const errors: string[] = []
        const targetBlock = parentBlocks[targetBlockIdx]
        const targetType = String(targetBlock.blockType ?? 'cardGrid')

        for (const item of discovered) {
            const titleLower = item.title.toLowerCase()
            if (titleLower.includes('business english')) {
                skippedCount++
                continue
            }

            const subSlug = `korotkostrokovi-kursi/${transliterateSlug(item.title)}`
            const href = `/${subSlug}`

            let excerpt = `Програма короткострокового курсу «${item.title}»`
            try {
                const existingSub = await payload.find({
                    collection: 'articles',
                    where: { slug: { equals: subSlug } },
                    limit: 1,
                    draft: true,
                    depth: 0,
                })

                if (existingSub.docs[0]) {
                    const doc = existingSub.docs[0] as { excerpt?: string }
                    if (doc.excerpt) excerpt = doc.excerpt
                } else {
                    const courseHtml = await fetchHtml(item.url)
                    const extracted = extractCourseBlocks(courseHtml, item.title, item.url)
                    excerpt = extracted.excerpt
                    await payload.create({
                        collection: 'articles',
                        draft: false,
                        data: {
                            title: item.title,
                            slug: subSlug,
                            layoutMode: childLayoutMode,
                            excerpt,
                            content: extracted.blocks,
                            _status: 'published',
                        },
                    })
                    importedCount++
                }
            } catch (err) {
                errors.push(`${item.title}: ${err instanceof Error ? err.message : 'Помилка завантаження'}`)
                continue
            }

            if (existingTitlesLower.has(titleLower) || existingHrefsLower.has(href.toLowerCase())) {
                continue
            }
            existingTitlesLower.add(titleLower)
            existingHrefsLower.add(href.toLowerCase())

            if (targetType === 'cardGrid') {
                const cards = Array.isArray(targetBlock.cards)
                    ? (targetBlock.cards as Array<Record<string, unknown>>)
                    : []
                cards.push({
                    title: item.title,
                    description: excerpt,
                    icon: templateIcon,
                    color: templateColor,
                    href,
                })
                targetBlock.cards = cards
            } else if (targetType === 'infoCards') {
                const cardsData = Array.isArray(targetBlock.cardsData)
                    ? (targetBlock.cardsData as Array<Record<string, unknown>>)
                    : []
                cardsData.push({
                    title: item.title,
                    icon: templateIcon,
                    color: templateColor,
                    mutedText: excerpt,
                    links: [{ label: 'Детальніше про курс', href, fullWidth: true }],
                })
                targetBlock.cardsData = cardsData
            } else if (targetType === 'linkList') {
                const links = Array.isArray(targetBlock.links)
                    ? (targetBlock.links as Array<Record<string, unknown>>)
                    : []
                links.push({ label: item.title, href })
                targetBlock.links = links
            } else if (targetType === 'buttonGroup') {
                const buttons = Array.isArray(targetBlock.buttons)
                    ? (targetBlock.buttons as Array<Record<string, unknown>>)
                    : []
                buttons.push({
                    label: item.title,
                    href,
                    color: templateColor,
                    variant: 'solid',
                })
                targetBlock.buttons = buttons
            } else if (targetType === 'sidebarDirectory') {
                const tabs = Array.isArray(targetBlock.tabs)
                    ? (targetBlock.tabs as Array<Record<string, unknown>>)
                    : []
                tabs.push({
                    title: item.title,
                    icon: templateIcon,
                    description: excerpt,
                    href,
                    items: [],
                })
                targetBlock.tabs = tabs
            } else if (targetType === 'accordionFaq') {
                const items = Array.isArray(targetBlock.items)
                    ? (targetBlock.items as Array<Record<string, unknown>>)
                    : []
                items.push({
                    question: item.title,
                    defaultOpen: false,
                    links: [{ label: 'Відкрити програму курсу', href, kind: 'link' }],
                })
                targetBlock.items = items
            }
        }

        await payload.update({
            collection: 'articles',
            id: parentDoc!.id,
            draft: false,
            data: {
                content: parentBlocks,
                _status: 'published',
            },
        })

        invalidateServerCache('page:')
        return NextResponse.json({
            ok: true,
            totalFound: discovered.length,
            importedCount,
            skippedCount,
            errors,
            courses: discovered.map((c) => c.title),
        })
    } catch (err) {
        console.error('[POST /api/page-builder/import-short-courses]', err)
        const message = err instanceof Error ? err.message : 'Помилка імпорту курсів'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
