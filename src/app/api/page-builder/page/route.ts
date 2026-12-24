import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { normalizePageSlug, pageSlugToHref } from '@/lib/page-slug'
import { invalidateServerCache } from '@/lib/server-cache'
import {
    normalizeCardBulletText,
    normalizeInternalHref,
    normalizeLinksInJsonString,
} from '@/lib/normalize-internal-href'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const id = req.nextUrl.searchParams.get('id')
        const rawSlug = req.nextUrl.searchParams.get('slug')

        let doc: Record<string, unknown> | null = null
        if (id) {
            doc = (await payload.findByID({
                collection: 'articles',
                id,
                depth: 1,
                draft: true,
            })) as unknown as Record<string, unknown>
        } else if (rawSlug) {
            const slug = normalizePageSlug(rawSlug)
            const res = await payload.find({
                collection: 'articles',
                where: { slug: { equals: slug } },
                limit: 1,
                depth: 1,
                draft: true,
            })
            doc = (res.docs[0] as unknown as Record<string, unknown>) ?? null
        }

        if (!doc) {
            return NextResponse.json({ error: 'Not found' }, { status: 404 })
        }

        return NextResponse.json({ page: doc })
    } catch (err) {
        console.error('[GET /api/page-builder/page]', err)
        return NextResponse.json({ error: 'Internal error' }, { status: 500 })
    }
}

const SAVE_LINK_KEYS = new Set([
    'href',
    'ctaHref',
    'secondaryCtaHref',
    'backHref',
    'externalUrl',
    'externalImageUrl',
])

/**
 * Прибирає populated-об'єкти upload/relationship у блоках до чистих ID перед записом у Payload
 * та автоматично перетворює внутрішні URL на відносні шляхи.
 */
function sanitizeBlockForSave(
    block: Record<string, unknown>,
    extraHosts?: Array<string | null | undefined>,
): Record<string, unknown> {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(block)) {
        if (val === undefined) continue
        if ((key === 'sectionIcon' || key === 'badgeIcon' || key === 'icon') && val === '') {
            out[key] = null
            continue
        }
        if ((key === 'media' || key === 'backgroundImage' || key === 'linkList') && val && typeof val === 'object') {
            const id = (val as { id?: number | string }).id
            out[key] = id ?? null
            continue
        }
        if (typeof val === 'string') {
            if (SAVE_LINK_KEYS.has(key)) {
                out[key] = normalizeInternalHref(val, extraHosts)
                continue
            }
            if (key === 'buttonsData' || key === 'cardsData' || key === 'sideActionsData') {
                out[key] = normalizeLinksInJsonString(val, extraHosts)
                continue
            }
            if (key === 'text' && val.includes(' || ')) {
                out[key] = normalizeCardBulletText(val, extraHosts)
                continue
            }
        }
        if (key === 'tree' && val && typeof val === 'object') {
            out[key] = JSON.parse(normalizeLinksInJsonString(JSON.stringify(val), extraHosts))
            continue
        }
        if (Array.isArray(val)) {
            out[key] = val.map((item) =>
                item && typeof item === 'object' && !Array.isArray(item)
                    ? sanitizeBlockForSave(item as Record<string, unknown>, extraHosts)
                    : item,
            )
            continue
        }
        out[key] = val
    }
    return out
}

export async function PUT(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const body = (await req.json()) as {
            id?: number | string
            title?: string
            layoutMode?: 'landing' | 'standard'
            excerpt?: string
            content?: Array<Record<string, unknown>>
            publish?: boolean
        }

        if (!body.id) {
            return NextResponse.json({ error: 'Відсутній ID сторінки' }, { status: 400 })
        }

        const extraHosts = [req.headers.get('host'), req.headers.get('x-forwarded-host')]
        const cleanContent = Array.isArray(body.content)
            ? body.content.map((b) => sanitizeBlockForSave(b, extraHosts))
            : []

        const isPublish = Boolean(body.publish)

        const updated = (await payload.update({
            collection: 'articles',
            id: body.id,
            draft: !isPublish,
            data: {
                ...(body.title != null ? { title: body.title } : {}),
                ...(body.layoutMode ? { layoutMode: body.layoutMode } : {}),
                ...(body.excerpt != null ? { excerpt: body.excerpt } : {}),
                content: cleanContent,
                _status: isPublish ? 'published' : 'draft',
            },
        })) as unknown as { id: number | string; slug: string; title: string; _status?: string }

        invalidateServerCache(`page:${updated.slug}`)

        return NextResponse.json({
            ok: true,
            id: updated.id,
            slug: updated.slug,
            href: pageSlugToHref(updated.slug),
            status: updated._status === 'published' ? 'published' : 'draft',
        })
    } catch (err) {
        console.error('[PUT /api/page-builder/page]', err)
        const message = err instanceof Error ? err.message : 'Помилка збереження сторінки'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        let id: string | null = req.nextUrl.searchParams.get('id')
        if (!id) {
            try {
                const body = (await req.json()) as { id?: number | string }
                if (body?.id != null) id = String(body.id)
            } catch {
                // ignore empty body
            }
        }

        if (!id) {
            return NextResponse.json({ error: 'Відсутній ID сторінки' }, { status: 400 })
        }

        const existing = (await payload.findByID({
            collection: 'articles',
            id,
            depth: 0,
            draft: true,
        })) as unknown as { id: number | string; slug?: string; title?: string } | null

        if (!existing) {
            return NextResponse.json({ error: 'Сторінку не знайдено' }, { status: 404 })
        }

        if (existing.slug === 'home') {
            return NextResponse.json(
                { error: 'Головну сторінку видаляти не можна — її можна лише редагувати.' },
                { status: 400 },
            )
        }

        await payload.delete({
            collection: 'articles',
            id,
        })

        const slug = String(existing.slug ?? '').trim()
        invalidateServerCache(`page:${slug}`)
        const segments = slug.split('/').filter(Boolean)
        const redirectHref =
            segments.length > 1 ? `/${segments.slice(0, -1).join('/')}` : '/'

        return NextResponse.json({
            ok: true,
            deletedId: id,
            slug,
            redirectHref,
        })
    } catch (err) {
        console.error('[DELETE /api/page-builder/page]', err)
        const message = err instanceof Error ? err.message : 'Помилка видалення сторінки'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
