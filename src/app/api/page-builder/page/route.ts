import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { normalizePageSlug, pageSlugToHref } from '@/lib/page-slug'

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

/**
 * Прибирає populated-об'єкти upload/relationship у блоках до чистих ID перед записом у Payload.
 */
function sanitizeBlockForSave(block: Record<string, unknown>): Record<string, unknown> {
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
        if (Array.isArray(val)) {
            out[key] = val.map((item) =>
                item && typeof item === 'object' && !Array.isArray(item)
                    ? sanitizeBlockForSave(item as Record<string, unknown>)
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

        const cleanContent = Array.isArray(body.content)
            ? body.content.map((b) => sanitizeBlockForSave(b))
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
