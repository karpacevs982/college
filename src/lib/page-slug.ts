/**
 * Утиліти нормалізації slug сторінок page-builder.
 * Підтримують:
 * - Головну сторінку: "/" або "home" -> slug "home", URL "/"
 * - Вкладені шляхи будь-якої глибини: "/students/new-page/" -> slug "students/new-page", URL "/students/new-page"
 */

export function slugifySegment(input: string): string {
    return input
        .toLowerCase()
        .trim()
        .replace(/['"`’ʼ]/g, '')
        .replace(/[^a-z0-9\u0400-\u04ff]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

export function normalizePageSlug(raw: string): string {
    const trimmed = raw.trim()
    if (trimmed === '/' || trimmed.toLowerCase() === 'home') return 'home'

    const segments = trimmed
        .split('/')
        .map((s) => slugifySegment(s))
        .filter(Boolean)

    if (segments.length === 0) return ''
    if (segments.length === 1 && segments[0] === 'home') return 'home'
    return segments.join('/')
}

export function pageSlugToHref(slug?: string | null): string {
    if (!slug) return '/'
    const clean = slug.trim().replace(/^\/+|\/+$/g, '')
    if (!clean || clean === 'home') return '/'
    return `/${clean}`
}

export function pathnameToPageSlug(pathname: string): string {
    const clean = (pathname || '/').split('?')[0].split('#')[0].replace(/^\/+|\/+$/g, '')
    return clean || 'home'
}
