export type ParagraphSidePosition = 'left' | 'right'
export type ParagraphSideActionKind = 'button' | 'link' | 'document' | 'news' | 'page'
export type ParagraphSideActionStyle = 'solid' | 'soft' | 'outline'
export type ParagraphSideActionColor =
    | 'blue'
    | 'emerald'
    | 'amber'
    | 'rose'
    | 'purple'
    | 'cyan'
    | 'slate'

export type ParagraphSideAction = {
    label: string
    href: string
    kind?: ParagraphSideActionKind
    style?: ParagraphSideActionStyle
    color?: ParagraphSideActionColor
}

export type ParagraphSideConfig = {
    position: ParagraphSidePosition
    title?: string
    items: ParagraphSideAction[]
}

const VALID_POSITIONS = new Set<ParagraphSidePosition>(['left', 'right'])
const VALID_KINDS = new Set<ParagraphSideActionKind>([
    'button',
    'link',
    'document',
    'news',
    'page',
])
const VALID_STYLES = new Set<ParagraphSideActionStyle>(['solid', 'soft', 'outline'])
const VALID_COLORS = new Set<ParagraphSideActionColor>([
    'blue',
    'emerald',
    'amber',
    'rose',
    'purple',
    'cyan',
    'slate',
])

export function parseParagraphSideConfig(raw?: string | null): ParagraphSideConfig {
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
        return { position: 'right', title: '', items: [] }
    }
    try {
        const parsed = JSON.parse(raw) as Record<string, unknown>
        const pos = String(parsed?.position ?? 'right') as ParagraphSidePosition
        const title = typeof parsed?.title === 'string' ? parsed.title : ''
        const rawItems = Array.isArray(parsed?.items) ? parsed.items : []
        const items: ParagraphSideAction[] = rawItems.map((entry) => {
            const obj = (entry ?? {}) as Record<string, unknown>
            const kind = String(obj.kind ?? 'button') as ParagraphSideActionKind
            const style = String(obj.style ?? 'solid') as ParagraphSideActionStyle
            const color = String(obj.color ?? 'blue') as ParagraphSideActionColor
            return {
                label: String(obj.label ?? ''),
                href: String(obj.href ?? ''),
                kind: VALID_KINDS.has(kind) ? kind : 'button',
                style: VALID_STYLES.has(style) ? style : 'solid',
                color: VALID_COLORS.has(color) ? color : 'blue',
            }
        })
        return {
            position: VALID_POSITIONS.has(pos) ? pos : 'right',
            title,
            items,
        }
    } catch {
        return { position: 'right', title: '', items: [] }
    }
}

export function serializeParagraphSideConfig(cfg: ParagraphSideConfig): string {
    if (cfg.items.length === 0 && !cfg.title?.trim()) return ''
    return JSON.stringify(cfg)
}
