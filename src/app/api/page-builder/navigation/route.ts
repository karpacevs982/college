import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { links as fallbackLinks } from '@/lib/navigation'
import { pageSlugToHref } from '@/lib/page-slug'
import { invalidateServerCache } from '@/lib/server-cache'

export const dynamic = 'force-dynamic'

type EditorItem = {
    label: string
    href: string
    pageId?: number | string | null
}

type RawNavItem = {
    label?: string
    type?: 'page' | 'url'
    page?: { id?: number | string; slug?: string } | number | string | null
    url?: string | null
}

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const nav = await payload.findGlobal({ slug: 'navigation', depth: 1 })
        const rawItems = (nav?.items as RawNavItem[] | undefined) ?? []

        const items: EditorItem[] =
            rawItems.length > 0
                ? rawItems.map((it) => {
                      if (it.type === 'page' && it.page && typeof it.page === 'object') {
                          return {
                              label: it.label ?? '',
                              href: pageSlugToHref(it.page.slug),
                              pageId: it.page.id ?? null,
                          }
                      }
                      return { label: it.label ?? '', href: it.url ?? '/', pageId: null }
                  })
                : fallbackLinks.map((l) => ({ label: l.label, href: l.href, pageId: null }))

        const pagesRes = await payload.find({
            collection: 'articles',
            limit: 300,
            depth: 0,
            draft: true,
            sort: 'title',
        })
        const pages = (pagesRes.docs as Array<{ id: number | string; title?: string; slug?: string }>).map(
            (p) => ({ id: p.id, title: p.title ?? p.slug ?? '', href: pageSlugToHref(p.slug) }),
        )

        return NextResponse.json({ items, pages })
    } catch (err) {
        console.error('[GET /api/page-builder/navigation]', err)
        return NextResponse.json({ error: 'Помилка завантаження меню' }, { status: 500 })
    }
}

export async function PUT(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const body = (await req.json()) as { items?: EditorItem[] }
        const items = (body.items ?? [])
            .map((it) => ({
                label: String(it.label ?? '').trim(),
                href: String(it.href ?? '').trim(),
                pageId: it.pageId ?? null,
            }))
            .filter((it) => it.label && (it.href || it.pageId))

        await payload.updateGlobal({
            slug: 'navigation',
            data: {
                items: items.map((it) =>
                    it.pageId
                        ? { label: it.label, type: 'page' as const, page: it.pageId }
                        : { label: it.label, type: 'url' as const, url: it.href },
                ),
            },
        })

        invalidateServerCache('nav:')
        return NextResponse.json({ ok: true })
    } catch (err) {
        console.error('[PUT /api/page-builder/navigation]', err)
        const message = err instanceof Error ? err.message : 'Помилка збереження меню'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
