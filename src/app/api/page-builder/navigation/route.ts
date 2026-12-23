import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { DEFAULT_HEADER_BRAND, type HeaderBrand } from '@/lib/get-navigation'
import { links as fallbackLinks } from '@/lib/navigation'
import { pageSlugToHref } from '@/lib/page-slug'
import { invalidateServerCache } from '@/lib/server-cache'
import { normalizeInternalHref } from '@/lib/normalize-internal-href'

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

type RawNavGlobal = {
    brandTitle?: string | null
    brandSubtitle?: string | null
    logoUrl?: string | null
    items?: RawNavItem[] | null
}

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const nav = (await payload.findGlobal({ slug: 'navigation', depth: 1 })) as RawNavGlobal | null
        const rawItems = nav?.items ?? []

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

        const brand: HeaderBrand = {
            title:
                nav?.brandTitle === undefined || nav?.brandTitle === null
                    ? DEFAULT_HEADER_BRAND.title
                    : String(nav.brandTitle),
            subtitle:
                nav?.brandSubtitle === undefined || nav?.brandSubtitle === null
                    ? DEFAULT_HEADER_BRAND.subtitle
                    : String(nav.brandSubtitle),
            logoUrl: String(nav?.logoUrl ?? '').trim() || DEFAULT_HEADER_BRAND.logoUrl,
        }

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

        return NextResponse.json({ items, pages, brand })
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

        const body = (await req.json()) as {
            items?: EditorItem[]
            brand?: Partial<HeaderBrand>
        }
        const extraHosts = [req.headers.get('host'), req.headers.get('x-forwarded-host')]
        const items = (body.items ?? [])
            .map((it) => ({
                label: String(it.label ?? '').trim(),
                href: normalizeInternalHref(String(it.href ?? ''), extraHosts),
                pageId: it.pageId ?? null,
            }))
            .filter((it) => it.label && (it.href || it.pageId))

        const brandTitle =
            body.brand?.title !== undefined
                ? String(body.brand.title).trim()
                : DEFAULT_HEADER_BRAND.title
        const brandSubtitle =
            body.brand?.subtitle !== undefined
                ? String(body.brand.subtitle).trim()
                : DEFAULT_HEADER_BRAND.subtitle
        const logoUrl =
            body.brand?.logoUrl !== undefined
                ? normalizeInternalHref(String(body.brand.logoUrl), extraHosts) ||
                  DEFAULT_HEADER_BRAND.logoUrl
                : DEFAULT_HEADER_BRAND.logoUrl

        await payload.updateGlobal({
            slug: 'navigation',
            data: {
                brandTitle,
                brandSubtitle,
                logoUrl,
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
