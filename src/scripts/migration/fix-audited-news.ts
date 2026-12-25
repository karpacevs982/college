import { getPayload } from 'payload'
import config from '../../../payload.config'

const DRY_RUN = process.env.FIX_DRY_RUN === '1'

function isValidDateIso(iso: unknown): boolean {
    if (typeof iso !== 'string' || !iso) return false
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return false
    const y = d.getFullYear()
    return y >= 2015 && y <= 2027
}

function isBadImageUrl(url: unknown): boolean {
    if (typeof url !== 'string') return false
    const t = url.trim()
    if (!t) return false
    return t.includes('__IMG_') || /\.x-wmf$/i.test(t) || /\.wmf$/i.test(t)
}

function rewriteLegacyNewsUrl(
    href: string,
    legacyToId: Map<number, number | string>,
): string | null {
    const m = /^https?:\/\/kk\.nau\.edu\.ua\/news\/(\d+)\/?$/i.exec(href.trim())
    if (!m) return null
    const targetId = legacyToId.get(Number(m[1]))
    if (targetId == null) return null
    return `/news/${targetId}`
}

function cleanLexicalNode(
    node: unknown,
    legacyToId: Map<number, number | string>,
    stats: { emojiCleaned: number; linksRewritten: number },
): boolean {
    if (!node || typeof node !== 'object') return false
    if (Array.isArray(node)) {
        let changed = false
        for (const item of node) {
            if (cleanLexicalNode(item, legacyToId, stats)) changed = true
        }
        return changed
    }

    const n = node as Record<string, unknown>
    let changed = false

    if (n.type === 'text' && typeof n.text === 'string' && /\?{4}\uFE0F?/.test(n.text)) {
        const nextText = n.text
            .replace(/\?{4}\uFE0F?/g, '')
            .replace(/ {2,}/g, ' ')
        if (nextText !== n.text) {
            n.text = nextText
            stats.emojiCleaned++
            changed = true
        }
    }

    if (n.type === 'link') {
        if (typeof n.url === 'string') {
            const rewritten = rewriteLegacyNewsUrl(n.url, legacyToId)
            if (rewritten) {
                n.url = rewritten
                stats.linksRewritten++
                changed = true
            }
        }
        const fields = n.fields as Record<string, unknown> | undefined
        if (fields && typeof fields === 'object' && typeof fields.url === 'string') {
            const rewritten = rewriteLegacyNewsUrl(fields.url, legacyToId)
            if (rewritten) {
                fields.url = rewritten
                fields.newTab = false
                if (!n.url) stats.linksRewritten++
                changed = true
            }
        }
    }

    if (Array.isArray(n.children)) {
        if (cleanLexicalNode(n.children, legacyToId, stats)) changed = true
    }
    if (n.root && typeof n.root === 'object') {
        if (cleanLexicalNode(n.root, legacyToId, stats)) changed = true
    }

    return changed
}

async function main() {
    if (DRY_RUN) console.log('*** DRY RUN — no writes ***')
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'news',
        limit: 5000,
        pagination: false,
        depth: 0,
        draft: true,
    })

    const docs = res.docs as unknown as Array<Record<string, unknown>>
    console.log(`Loaded ${docs.length} news docs`)

    const legacyToId = new Map<number, number | string>()
    const validDated: Array<{ legacyId: number; publishedAt: string }> = []

    for (const doc of docs) {
        const legacyId = typeof doc.legacyId === 'number' ? doc.legacyId : null
        const id = doc.id as number | string | undefined
        if (legacyId != null && id != null) {
            legacyToId.set(legacyId, id)
            if (isValidDateIso(doc.publishedAt)) {
                validDated.push({ legacyId, publishedAt: String(doc.publishedAt) })
            }
        }
    }

    validDated.sort((a, b) => a.legacyId - b.legacyId)

    const findNearestValidDate = (legacyId: number | null): string | null => {
        if (legacyId == null || validDated.length === 0) return null
        let best = validDated[0]
        let bestDist = Math.abs(best.legacyId - legacyId)
        for (const item of validDated) {
            const dist = Math.abs(item.legacyId - legacyId)
            if (dist < bestDist) {
                best = item
                bestDist = dist
            }
        }
        return best.publishedAt
    }

    const totals = {
        docsUpdated: 0,
        datesFixed: 0,
        badImagesRemoved: 0,
        emojiCleaned: 0,
        nullTagsRemoved: 0,
        linksRewritten: 0,
        failed: 0,
    }

    for (const doc of docs) {
        const id = doc.id as number | string | undefined
        if (id == null) continue
        const legacyId = typeof doc.legacyId === 'number' ? doc.legacyId : null
        const patch: Record<string, unknown> = {}
        const reasons: string[] = []

        // 1. Bad date (< 2015 or invalid)
        if (!isValidDateIso(doc.publishedAt)) {
            const replacement = findNearestValidDate(legacyId)
            if (replacement) {
                patch.publishedAt = replacement
                totals.datesFixed++
                reasons.push(`date ${String(doc.publishedAt ?? 'null').slice(0, 10)} -> ${replacement.slice(0, 10)}`)
            }
        }

        // 2. Literal NULL tags
        if (Array.isArray(doc.tags)) {
            const rawTags = doc.tags as Array<{ tag?: string | null; id?: string }>
            const filtered = rawTags.filter((t) => !/^\s*NULL\s*$/i.test(String(t?.tag ?? '')))
            if (filtered.length !== rawTags.length) {
                const removed = rawTags.length - filtered.length
                patch.tags = filtered.map((t) => ({ tag: String(t.tag ?? '') }))
                totals.nullTagsRemoved += removed
                reasons.push(`removed ${removed} NULL tag(s)`)
            }
        }

        // 3. Content blocks: bad .x-wmf/__IMG_ images, ???? emoji, legacy /news/<id> links
        if (Array.isArray(doc.content)) {
            const clonedContent = structuredClone(doc.content) as Array<Record<string, unknown>>
            let contentChanged = false
            let docImagesRemoved = 0
            const lexStats = { emojiCleaned: 0, linksRewritten: 0 }
            const nextContent: Array<Record<string, unknown>> = []

            for (const block of clonedContent) {
                if (!block || typeof block !== 'object') continue
                const bt = String(block.blockType ?? '')

                if (bt === 'image' && isBadImageUrl(block.externalUrl)) {
                    docImagesRemoved++
                    contentChanged = true
                    continue
                }

                if (bt === 'gallery' && Array.isArray(block.images)) {
                    const imgs = block.images as Array<Record<string, unknown>>
                    const kept = imgs.filter((im) => !isBadImageUrl(im?.externalUrl))
                    if (kept.length !== imgs.length) {
                        docImagesRemoved += imgs.length - kept.length
                        contentChanged = true
                        if (kept.length === 0) continue
                        block.images = kept
                    }
                }

                if (bt === 'paragraph' && block.content) {
                    if (cleanLexicalNode(block.content, legacyToId, lexStats)) {
                        contentChanged = true
                    }
                }

                if (bt === 'linkList' && Array.isArray(block.links)) {
                    for (const rawLink of block.links as Array<Record<string, unknown>>) {
                        if (rawLink && typeof rawLink.href === 'string') {
                            const rewritten = rewriteLegacyNewsUrl(rawLink.href, legacyToId)
                            if (rewritten) {
                                rawLink.href = rewritten
                                lexStats.linksRewritten++
                                contentChanged = true
                            }
                        }
                    }
                }

                nextContent.push(block)
            }

            if (contentChanged) {
                patch.content = nextContent
                totals.badImagesRemoved += docImagesRemoved
                totals.emojiCleaned += lexStats.emojiCleaned
                totals.linksRewritten += lexStats.linksRewritten
                if (docImagesRemoved > 0) reasons.push(`removed ${docImagesRemoved} bad image(s)`)
                if (lexStats.emojiCleaned > 0) reasons.push(`cleaned ${lexStats.emojiCleaned} emoji(s)`)
                if (lexStats.linksRewritten > 0) reasons.push(`rewrote ${lexStats.linksRewritten} link(s)`)
            }
        }

        if (Object.keys(patch).length === 0) continue

        console.log(`  [id=${id} legacy=${legacyId ?? '-'}] ${reasons.join(', ')}`)

        if (!DRY_RUN) {
            try {
                await payload.update({
                    collection: 'news',
                    id,
                    data: patch as never,
                    draft: doc._status !== 'published',
                })
                totals.docsUpdated++
            } catch (err) {
                totals.failed++
                console.error(`  [id=${id}] UPDATE FAILED:`, err)
            }
        } else {
            totals.docsUpdated++
        }
    }

    console.log(`\n=== FIX ${DRY_RUN ? 'DRY-RUN ' : ''}SUMMARY ===`)
    console.log(`Docs updated:       ${totals.docsUpdated}`)
    console.log(`Dates fixed:        ${totals.datesFixed}`)
    console.log(`Bad images removed: ${totals.badImagesRemoved}`)
    console.log(`Emoji cleaned:      ${totals.emojiCleaned}`)
    console.log(`NULL tags removed:  ${totals.nullTagsRemoved}`)
    console.log(`Links rewritten:    ${totals.linksRewritten}`)
    console.log(`Failed:             ${totals.failed}`)

    process.exit(totals.failed > 0 ? 1 : 0)
}

main().catch((err) => {
    console.error('Fatal:', err)
    process.exit(1)
})
