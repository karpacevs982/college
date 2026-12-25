import fs from 'fs'
import path from 'path'
import { getPayload } from 'payload'
import config from '../../../payload.config'

type IssueCategory =
    | 'empty_content'
    | 'missing_local_image'
    | 'bad_image_url'
    | 'encoding_questions'
    | 'null_tag_or_title'
    | 'word_css_junk'
    | 'bad_date'
    | 'bad_link'

interface IssueEntry {
    id: number | string
    legacyId: number | null
    publishedAt: string | null
    title: string
    detail: string
}

const REPORT_PATH = process.env.AUDIT_REPORT_PATH ?? '/tmp/news-audit-report.json'
const UPLOADS_ROOT = process.env.AUDIT_UPLOADS_ROOT ?? path.resolve(process.cwd(), 'data/uploads')

const ALL_CATEGORIES: IssueCategory[] = [
    'empty_content',
    'missing_local_image',
    'bad_image_url',
    'encoding_questions',
    'null_tag_or_title',
    'word_css_junk',
    'bad_date',
    'bad_link',
]

function extractTextAndLinks(node: unknown, texts: string[], links: string[]) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
        for (const item of node) extractTextAndLinks(item, texts, links)
        return
    }
    const n = node as Record<string, unknown>
    if (n.type === 'text' && typeof n.text === 'string') {
        texts.push(n.text)
    }
    if (n.type === 'link') {
        const fields = n.fields as Record<string, unknown> | undefined
        const href =
            typeof n.url === 'string'
                ? n.url
                : typeof fields?.url === 'string'
                  ? fields.url
                  : ''
        if (href) links.push(href)
    }
    if (Array.isArray(n.children)) {
        extractTextAndLinks(n.children, texts, links)
    }
    if (n.root && typeof n.root === 'object') {
        extractTextAndLinks(n.root, texts, links)
    }
}

function checkImageUrl(
    url: string,
    issues: Map<IssueCategory, string[]>,
    push: (cat: IssueCategory, detail: string) => void,
) {
    const trimmed = url.trim()
    if (!trimmed) {
        push('bad_image_url', 'empty image url')
        return
    }
    if (
        /^(file:|cid:|javascript:|data:)/i.test(trimmed) ||
        /^[a-zA-Z]:[\\/]/.test(trimmed) ||
        trimmed.includes('__IMG_') ||
        (!trimmed.startsWith('/') && !/^https?:\/\//i.test(trimmed)) ||
        /kk\.nau\.edu\.ua/i.test(trimmed)
    ) {
        push('bad_image_url', trimmed.slice(0, 140))
        return
    }
    if (trimmed.startsWith('/uploads/')) {
        const rel = decodeURIComponent(trimmed.slice('/uploads/'.length)).split('?')[0]
        const full = path.join(UPLOADS_ROOT, rel)
        if (!fs.existsSync(full)) {
            push('missing_local_image', trimmed)
        }
    }
    void issues
}

function isBadLink(href: string): boolean {
    const trimmed = href.trim()
    if (!trimmed) return false
    if (/[\s"']/.test(trimmed)) return true
    if (/^file:/i.test(trimmed)) return true
    if (/kk\.nau\.edu\.ua/i.test(trimmed)) return true
    return false
}

async function main() {
    console.log(`Starting news audit (uploads root: ${UPLOADS_ROOT})...`)
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'news',
        limit: 5000,
        pagination: false,
        depth: 1,
        draft: true,
    })

    const docs = res.docs as unknown as Array<Record<string, unknown>>
    console.log(`Loaded ${docs.length} news docs`)

    const report: Record<IssueCategory, IssueEntry[]> = {
        empty_content: [],
        missing_local_image: [],
        bad_image_url: [],
        encoding_questions: [],
        null_tag_or_title: [],
        word_css_junk: [],
        bad_date: [],
        bad_link: [],
    }

    for (const doc of docs) {
        const id = (doc.id as number | string) ?? ''
        const legacyId = typeof doc.legacyId === 'number' ? doc.legacyId : null
        const publishedAt = typeof doc.publishedAt === 'string' ? doc.publishedAt : null
        const title = String(doc.title ?? '')
        const perDoc = new Map<IssueCategory, string[]>()

        const push = (cat: IssueCategory, detail: string) => {
            const list = perDoc.get(cat) ?? []
            list.push(detail)
            perDoc.set(cat, list)
        }

        // Date check
        if (!publishedAt) {
            push('bad_date', 'missing publishedAt')
        } else {
            const d = new Date(publishedAt)
            if (Number.isNaN(d.getTime())) {
                push('bad_date', `invalid date: ${publishedAt}`)
            } else {
                const year = d.getFullYear()
                if (year < 2015 || year > 2027) {
                    push('bad_date', `out-of-range year=${year} (${publishedAt.slice(0, 10)})`)
                }
            }
        }

        // Title / tags checks
        if (/\?{3,}/.test(title)) {
            push('encoding_questions', `title: ${title.slice(0, 100)}`)
        }
        if (/^\s*NULL\s*$/i.test(title) || /\bNULL\b/i.test(title)) {
            push('null_tag_or_title', `title: ${title.slice(0, 100)}`)
        }

        const rawTags = Array.isArray(doc.tags)
            ? (doc.tags as Array<{ tag?: string | null }>)
            : []
        for (const t of rawTags) {
            const tagStr = String(t?.tag ?? '')
            if (/^\s*NULL\s*$/i.test(tagStr)) {
                push('null_tag_or_title', `tag: "${tagStr}"`)
            }
        }

        // Content blocks scan
        const content = Array.isArray(doc.content)
            ? (doc.content as Array<Record<string, unknown>>)
            : []
        const texts: string[] = []
        const links: string[] = []
        let imageCount = 0

        for (const block of content) {
            if (!block || typeof block !== 'object') continue
            const bt = String(block.blockType ?? '')
            if (bt === 'heading' && typeof block.text === 'string') {
                texts.push(block.text)
            } else if (bt === 'paragraph') {
                extractTextAndLinks(block.content, texts, links)
            } else if (bt === 'image') {
                imageCount++
                const media = block.media as Record<string, unknown> | undefined
                const mediaUrl =
                    media && typeof media === 'object' && typeof media.url === 'string'
                        ? media.url
                        : null
                const extUrl = typeof block.externalUrl === 'string' ? block.externalUrl : null
                if (mediaUrl) checkImageUrl(mediaUrl, perDoc, push)
                else if (extUrl) checkImageUrl(extUrl, perDoc, push)
                else push('bad_image_url', 'image block without media or externalUrl')
            } else if (bt === 'gallery' && Array.isArray(block.images)) {
                for (const rawImg of block.images) {
                    if (!rawImg || typeof rawImg !== 'object') continue
                    imageCount++
                    const im = rawImg as Record<string, unknown>
                    const media = im.media as Record<string, unknown> | undefined
                    const mediaUrl =
                        media && typeof media === 'object' && typeof media.url === 'string'
                            ? media.url
                            : null
                    const extUrl = typeof im.externalUrl === 'string' ? im.externalUrl : null
                    if (mediaUrl) checkImageUrl(mediaUrl, perDoc, push)
                    else if (extUrl) checkImageUrl(extUrl, perDoc, push)
                    else push('bad_image_url', 'gallery item without media or externalUrl')
                }
            } else if (bt === 'linkList' && Array.isArray(block.links)) {
                for (const rawLink of block.links) {
                    if (!rawLink || typeof rawLink !== 'object') continue
                    const href = String((rawLink as Record<string, unknown>).href ?? '')
                    if (href) links.push(href)
                }
            } else if (bt === 'youtube' && typeof block.url === 'string') {
                texts.push(block.url)
            }
        }

        const joinedText = texts.join(' ').trim()
        if (content.length === 0 || (!joinedText && imageCount === 0)) {
            push('empty_content', `blocks=${content.length}, textLen=${joinedText.length}, images=${imageCount}`)
        }

        if (joinedText) {
            if (/\?{3,}/.test(joinedText) && !perDoc.has('encoding_questions')) {
                const m = joinedText.match(/.{0,30}\?{3,}.{0,30}/)
                push('encoding_questions', `text: ${(m?.[0] ?? '').slice(0, 100)}`)
            }
            const junkMatch = joinedText.match(
                /MsoNormal|\/\*\s*Style|<!--|<o:p>|\{font-family:/i,
            )
            if (junkMatch) {
                const idx = junkMatch.index ?? 0
                push('word_css_junk', joinedText.slice(Math.max(0, idx - 20), idx + 80))
            }
        }

        for (const href of links) {
            if (isBadLink(href)) {
                push('bad_link', href.slice(0, 140))
            }
        }

        for (const [cat, details] of perDoc.entries()) {
            const unique = Array.from(new Set(details))
            const summary =
                unique.length > 3
                    ? `${unique.slice(0, 3).join(' | ')} (+${unique.length - 3} more)`
                    : unique.join(' | ')
            report[cat].push({
                id,
                legacyId,
                publishedAt: publishedAt ? publishedAt.slice(0, 10) : null,
                title: title.slice(0, 90),
                detail: summary,
            })
        }
    }

    console.log('\n=== AUDIT SUMMARY ===')
    for (const cat of ALL_CATEGORIES) {
        console.log(`${cat.padEnd(22)} ${report[cat].length}`)
    }

    for (const cat of ALL_CATEGORIES) {
        const items = report[cat]
        if (items.length === 0) continue
        console.log(`\n--- ${cat} (showing ${Math.min(15, items.length)} of ${items.length}) ---`)
        for (const item of items.slice(0, 15)) {
            console.log(
                `  id=${item.id} legacy=${item.legacyId ?? '-'} date=${item.publishedAt ?? '-'} | ${item.title} :: ${item.detail}`,
            )
        }
    }

    fs.writeFileSync(
        REPORT_PATH,
        JSON.stringify(
            {
                generatedAt: new Date().toISOString(),
                totalNews: docs.length,
                uploadsRoot: UPLOADS_ROOT,
                counts: Object.fromEntries(ALL_CATEGORIES.map((c) => [c, report[c].length])),
                issues: report,
            },
            null,
            2,
        ),
        'utf8',
    )
    console.log(`\nFull report saved to ${REPORT_PATH}`)
    process.exit(0)
}

main().catch((err) => {
    console.error('Audit failed:', err)
    process.exit(1)
})
