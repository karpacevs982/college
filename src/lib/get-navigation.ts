import 'server-only'

import { getPayload } from 'payload'
import config from '@payload-config'

import { links as fallbackLinks } from './navigation'
import { pageSlugToHref } from './page-slug'
import { cachedServerQuery } from './server-cache'
import { normalizeInternalHref } from './normalize-internal-href'

export type NavLink = { label: string; href: string }

export type HeaderBrand = {
    title: string
    subtitle: string
    logoUrl: string
}

export const DEFAULT_HEADER_BRAND: HeaderBrand = {
    title: 'КРФКНУ"КАІ"',
    subtitle: 'ВСП КРФК НАУ · з 1951 року',
    logoUrl: '/logo-minimal.png',
}

type RawPageRef = { slug?: string } | number | string | null | undefined

type RawNavItem = {
    label?: string
    type?: 'page' | 'url'
    page?: RawPageRef
    url?: string | null
}

type RawNavGlobal = {
    brandTitle?: string | null
    brandSubtitle?: string | null
    logoUrl?: string | null
    items?: RawNavItem[] | null
}

function resolveHref(item: RawNavItem): string | null {
    if (item.type === 'page') {
        const p = item.page
        if (p && typeof p === 'object' && p.slug) return pageSlugToHref(p.slug)
        return null
    }
    return item.url ? normalizeInternalHref(item.url) || null : null
}

// Читає global 'navigation'. Якщо порожній/недоступний — повертає статичний
// fallback (src/lib/navigation.ts), щоб хедер ніколи не лишився без меню.
export async function getHeaderData(): Promise<{ links: NavLink[]; brand: HeaderBrand }> {
    return cachedServerQuery('nav:header', 60_000, async () => {
        try {
            const payload = await getPayload({ config })
            const nav = (await payload.findGlobal({ slug: 'navigation', depth: 1 })) as RawNavGlobal | null
            const items = nav?.items ?? []
            const resolved = items
                .map((it) => ({ label: it.label ?? '', href: resolveHref(it) }))
                .filter((l): l is NavLink => Boolean(l.label && l.href))

            const brand: HeaderBrand = {
                title:
                    nav?.brandTitle === undefined || nav?.brandTitle === null
                        ? DEFAULT_HEADER_BRAND.title
                        : String(nav.brandTitle).trim(),
                subtitle:
                    nav?.brandSubtitle === undefined || nav?.brandSubtitle === null
                        ? DEFAULT_HEADER_BRAND.subtitle
                        : String(nav.brandSubtitle).trim(),
                logoUrl: normalizeInternalHref(String(nav?.logoUrl ?? '')) || DEFAULT_HEADER_BRAND.logoUrl,
            }

            return {
                links: resolved.length > 0 ? resolved : fallbackLinks,
                brand,
            }
        } catch {
            return {
                links: fallbackLinks,
                brand: DEFAULT_HEADER_BRAND,
            }
        }
    })
}

export async function getNavigation(): Promise<NavLink[]> {
    return (await getHeaderData()).links
}
