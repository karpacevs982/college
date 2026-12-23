import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import type { FooterData, FooterLinkItem, FooterSocialItem, SocialPlatform } from '@/lib/footer-types'
import { getFooter } from '@/lib/get-footer'
import { invalidateServerCache } from '@/lib/server-cache'
import { normalizeInternalHref } from '@/lib/normalize-internal-href'

export const dynamic = 'force-dynamic'

const VALID_PLATFORMS = new Set<SocialPlatform>(['instagram', 'facebook', 'youtube', 'telegram'])

function sanitizeLinks(
    raw: unknown,
    extraHosts?: Array<string | null | undefined>,
): FooterLinkItem[] {
    if (!Array.isArray(raw)) return []
    return raw
        .map((it) => {
            const obj = it as { label?: unknown; href?: unknown }
            return {
                label: String(obj?.label ?? '').trim(),
                href: normalizeInternalHref(String(obj?.href ?? ''), extraHosts),
            }
        })
        .filter((it) => it.label && it.href)
}

function sanitizeSocials(raw: unknown): FooterSocialItem[] {
    if (!Array.isArray(raw)) return []
    return raw
        .map((it) => {
            const obj = it as { platform?: unknown; href?: unknown }
            const platform = String(obj?.platform ?? '').trim() as SocialPlatform
            const href = String(obj?.href ?? '').trim()
            return { platform, href }
        })
        .filter((it) => VALID_PLATFORMS.has(it.platform) && Boolean(it.href))
}

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const footer = await getFooter()
        return NextResponse.json({ footer })
    } catch (err) {
        console.error('[GET /api/page-builder/footer]', err)
        return NextResponse.json({ error: 'Помилка завантаження налаштувань футера' }, { status: 500 })
    }
}

export async function PUT(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const extraHosts = [req.headers.get('host'), req.headers.get('x-forwarded-host')]
        const body = (await req.json()) as { footer?: Partial<FooterData> }
        const f = body.footer ?? {}

        await payload.updateGlobal({
            slug: 'footer',
            data: {
                brandName: String(f.brandName ?? '').trim(),
                tagline: String(f.tagline ?? '').trim(),
                socials: sanitizeSocials(f.socials),
                navTitle: String(f.navTitle ?? '').trim() || 'Навігація',
                useHeaderNav: Boolean(f.useHeaderNav),
                navLinks: sanitizeLinks(f.navLinks, extraHosts),
                resourcesTitle: String(f.resourcesTitle ?? '').trim() || 'Ресурси',
                resources: sanitizeLinks(f.resources, extraHosts),
                contactsTitle: String(f.contactsTitle ?? '').trim() || 'Контакти',
                addressLine1: String(f.addressLine1 ?? '').trim(),
                addressLine2: String(f.addressLine2 ?? '').trim(),
                addressUrl: String(f.addressUrl ?? '').trim(),
                email: String(f.email ?? '').trim(),
                phone: String(f.phone ?? '').trim(),
                copyrightText: String(f.copyrightText ?? '').trim(),
            },
        })

        invalidateServerCache('footer:')
        return NextResponse.json({ ok: true })
    } catch (err) {
        console.error('[PUT /api/page-builder/footer]', err)
        const message = err instanceof Error ? err.message : 'Помилка збереження футера'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
