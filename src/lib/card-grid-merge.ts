const MERGE_TAG_RE = /\s*\[merge:([0-9,\s]*)\]/i
const ACCORDION_TAG_RE = /\s*\[accordion\]/i
const ACC_INDICES_RE = /\s*\[acc:([0-9,\s]*)\]/i

export function isCardGridAccordion(blockName?: string | null): boolean {
    return ACCORDION_TAG_RE.test(blockName ?? '')
}

export function setCardGridAccordion(
    blockName: string | null | undefined,
    enabled: boolean,
): string {
    const base = (blockName ?? '').replace(ACCORDION_TAG_RE, '').trim()
    if (!enabled) return base
    return base ? `${base} [accordion]` : '[accordion]'
}

export function parseAccordionCardIndices(blockName?: string | null): Set<number> {
    const result = new Set<number>()
    if (!blockName) return result
    const match = blockName.match(ACC_INDICES_RE)
    if (!match?.[1]) return result
    for (const part of match[1].split(',')) {
        const n = Number(part.trim())
        if (Number.isInteger(n) && n >= 0) {
            result.add(n)
        }
    }
    return result
}

export function serializeAccordionCardIndices(
    blockName: string | null | undefined,
    indices: Set<number>,
    totalCards: number,
): string {
    const base = (blockName ?? '')
        .replace(ACCORDION_TAG_RE, '')
        .replace(ACC_INDICES_RE, '')
        .trim()
    const valid = Array.from(indices)
        .filter((n) => Number.isInteger(n) && n >= 0 && n < totalCards)
        .sort((a, b) => a - b)

    if (valid.length === 0) return base
    const tag = `[acc:${valid.join(',')}]`
    return base ? `${base} ${tag}` : tag
}

export function isCardAccordion(
    blockName: string | null | undefined,
    cardIndex: number,
): boolean {
    if (isCardGridAccordion(blockName)) return true
    return parseAccordionCardIndices(blockName).has(cardIndex)
}

export function toggleCardAccordion(
    blockName: string | null | undefined,
    cardIndex: number,
    totalCards: number,
): string {
    const next = isCardGridAccordion(blockName)
        ? new Set(Array.from({ length: totalCards }, (_, i) => i))
        : parseAccordionCardIndices(blockName)

    if (next.has(cardIndex)) {
        next.delete(cardIndex)
    } else if (cardIndex >= 0 && cardIndex < totalCards) {
        next.add(cardIndex)
    }
    return serializeAccordionCardIndices(blockName, next, totalCards)
}

export function remapAccordionOnMove(
    blockName: string | null | undefined,
    fromIdx: number,
    toIdx: number,
    totalCards: number,
): string {
    if (isCardGridAccordion(blockName)) return blockName ?? ''
    const prev = parseAccordionCardIndices(blockName)
    if (prev.size === 0) return blockName ?? ''

    const fromAcc = prev.has(fromIdx)
    const toAcc = prev.has(toIdx)
    if (fromAcc === toAcc) return blockName ?? ''

    if (toAcc) prev.add(fromIdx)
    else prev.delete(fromIdx)

    if (fromAcc) prev.add(toIdx)
    else prev.delete(toIdx)

    return serializeAccordionCardIndices(blockName, prev, totalCards)
}

export function remapAccordionOnDelete(
    blockName: string | null | undefined,
    deletedIdx: number,
    prevLength: number,
): string {
    if (isCardGridAccordion(blockName)) return blockName ?? ''
    const prev = parseAccordionCardIndices(blockName)
    if (prev.size === 0) return blockName ?? ''

    const next = new Set<number>()
    for (const idx of prev) {
        if (idx === deletedIdx) continue
        next.add(idx > deletedIdx ? idx - 1 : idx)
    }
    return serializeAccordionCardIndices(blockName, next, Math.max(0, prevLength - 1))
}

/**
 * Повертає набір індексів карток (1..N-1), які об'єднані з попередньою карткою (i - 1).
 * Зберігається всередині стандартного поля Payload `blockName`, тому не потребує
 * змін схеми SQLite на сервері.
 */
export function parseMergedCardLinks(blockName?: string | null): Set<number> {
    const result = new Set<number>()
    if (!blockName) return result
    const match = blockName.match(MERGE_TAG_RE)
    if (!match?.[1]) return result
    for (const part of match[1].split(',')) {
        const n = Number(part.trim())
        if (Number.isInteger(n) && n >= 1) {
            result.add(n)
        }
    }
    return result
}

export function serializeMergedCardLinks(
    blockName: string | null | undefined,
    linked: Set<number>,
    totalCards: number,
): string {
    const base = (blockName ?? '').replace(MERGE_TAG_RE, '').trim()
    const valid = Array.from(linked)
        .filter((n) => Number.isInteger(n) && n >= 1 && n < totalCards)
        .sort((a, b) => a - b)

    if (valid.length === 0) return base
    const tag = `[merge:${valid.join(',')}]`
    return base ? `${base} ${tag}` : tag
}

export function toggleCardMergeLink(
    blockName: string | null | undefined,
    cardIndex: number,
    totalCards: number,
): string {
    const linked = parseMergedCardLinks(blockName)
    if (linked.has(cardIndex)) {
        linked.delete(cardIndex)
    } else if (cardIndex >= 1 && cardIndex < totalCards) {
        linked.add(cardIndex)
    }
    return serializeMergedCardLinks(blockName, linked, totalCards)
}

export function remapMergedLinksOnDelete(
    blockName: string | null | undefined,
    deletedIdx: number,
    prevLength: number,
): string {
    const prev = parseMergedCardLinks(blockName)
    const next = new Set<number>()
    for (const idx of prev) {
        if (idx === deletedIdx || idx === deletedIdx + 1) continue
        next.add(idx > deletedIdx ? idx - 1 : idx)
    }
    return serializeMergedCardLinks(blockName, next, Math.max(0, prevLength - 1))
}

export function groupMergedCards<T>(
    cards: T[],
    blockName?: string | null,
): Array<Array<{ card: T; index: number }>> {
    const linked = parseMergedCardLinks(blockName)
    const groups: Array<Array<{ card: T; index: number }>> = []

    for (let i = 0; i < cards.length; i++) {
        if (i > 0 && linked.has(i) && groups.length > 0) {
            groups[groups.length - 1].push({ card: cards[i], index: i })
        } else {
            groups.push([{ card: cards[i], index: i }])
        }
    }

    return groups
}

const BULLET_LINK_SEP = ' || '

export function parseCardBullet(raw?: string | null): { label: string; href: string } {
    const str = String(raw ?? '')
    const sepIdx = str.lastIndexOf(BULLET_LINK_SEP)
    if (sepIdx === -1) {
        return { label: str, href: '' }
    }
    return {
        label: str.slice(0, sepIdx),
        href: str.slice(sepIdx + BULLET_LINK_SEP.length).trim(),
    }
}

export function formatCardBullet(label: string, href?: string): string {
    const cleanHref = String(href ?? '').trim()
    if (!cleanHref) return label
    return `${label}${BULLET_LINK_SEP}${cleanHref}`
}
