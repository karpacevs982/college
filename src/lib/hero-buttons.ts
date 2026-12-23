export type HeroButtonStyle = 'primary' | 'glass' | 'white' | 'outline'
export type HeroButtonColor = 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'cyan' | 'slate'
export type HeroButtonSize = 'sm' | 'md' | 'lg'

export type HeroButtonItem = {
    label: string
    href: string
    style?: HeroButtonStyle
    color?: HeroButtonColor
    size?: HeroButtonSize
    icon?: string
}

const VALID_STYLES = new Set<HeroButtonStyle>(['primary', 'glass', 'white', 'outline'])
const VALID_COLORS = new Set<HeroButtonColor>([
    'blue',
    'emerald',
    'amber',
    'rose',
    'purple',
    'cyan',
    'slate',
])
const VALID_SIZES = new Set<HeroButtonSize>(['sm', 'md', 'lg'])

export function parseHeroButtons(block: {
    buttonsData?: string | null
    ctaLabel?: string | null
    ctaHref?: string | null
    secondaryCtaLabel?: string | null
    secondaryCtaHref?: string | null
}): HeroButtonItem[] {
    if (typeof block.buttonsData === 'string' && block.buttonsData.trim()) {
        try {
            const parsed = JSON.parse(block.buttonsData)
            if (Array.isArray(parsed)) {
                return parsed.map((raw) => {
                    const obj = (raw ?? {}) as Record<string, unknown>
                    const style = String(obj.style ?? 'primary') as HeroButtonStyle
                    const color = String(obj.color ?? 'blue') as HeroButtonColor
                    const size = String(obj.size ?? 'lg') as HeroButtonSize
                    return {
                        label: String(obj.label ?? ''),
                        href: String(obj.href ?? ''),
                        style: VALID_STYLES.has(style) ? style : 'primary',
                        color: VALID_COLORS.has(color) ? color : 'blue',
                        size: VALID_SIZES.has(size) ? size : 'lg',
                        icon: typeof obj.icon === 'string' ? obj.icon : '',
                    }
                })
            }
        } catch {
            // Fallback to legacy fields
        }
    }

    const legacy: HeroButtonItem[] = []
    if (block.ctaLabel || block.ctaHref) {
        legacy.push({
            label: block.ctaLabel ?? '',
            href: block.ctaHref ?? '',
            style: 'primary',
            color: 'blue',
            size: 'lg',
            icon: 'ArrowRight',
        })
    }
    if (block.secondaryCtaLabel || block.secondaryCtaHref) {
        legacy.push({
            label: block.secondaryCtaLabel ?? '',
            href: block.secondaryCtaHref ?? '',
            style: 'glass',
            color: 'blue',
            size: 'lg',
            icon: '',
        })
    }
    return legacy
}

export function serializeHeroButtons(buttons: HeroButtonItem[]): string {
    return JSON.stringify(buttons)
}
