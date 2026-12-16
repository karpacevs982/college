import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { pathnameToPageSlug, pageSlugToHref } from '@/lib/page-slug'

export const dynamic = 'force-dynamic'

function detectRelatedCollection(pathname: string): { label: string; href: string } | null {
    if (pathname.startsWith('/news')) {
        return { label: 'Новини', href: '/admin/collections/news' }
    }
    if (pathname.startsWith('/courses')) {
        return { label: 'Освітні програми', href: '/admin/collections/courses' }
    }
    if (pathname.startsWith('/documents')) {
        return { label: 'Документи', href: '/admin/collections/documents' }
    }
    if (pathname.startsWith('/entrants/entrance-2025')) {
        return { label: 'Дерева документів', href: '/admin/collections/documentTrees' }
    }
    if (pathname.startsWith('/students/') || pathname.startsWith('/teachers')) {
        return { label: 'Списки посилань', href: '/admin/collections/linkLists' }
    }
    return null
}

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })

        if (!user) {
            return NextResponse.json({ authenticated: false })
        }

        const rawPath = req.nextUrl.searchParams.get('path') || '/'
        const slug = pathnameToPageSlug(rawPath)

        const [latestRes, pubRes] = await Promise.all([
            payload.find({
                collection: 'articles',
                where: { slug: { equals: slug } },
                limit: 1,
                depth: 0,
                draft: true,
            }),
            payload.find({
                collection: 'articles',
                where: {
                    and: [
                        { slug: { equals: slug } },
                        { _status: { equals: 'published' } },
                    ],
                },
                limit: 1,
                depth: 0,
                draft: false,
            }),
        ])

        const doc = latestRes.docs[0] as
            | { id: number | string; title?: string; slug?: string; _status?: string }
            | undefined
        const pubDoc = pubRes.docs[0]

        return NextResponse.json({
            authenticated: true,
            user: {
                id: user.id,
                email: (user as { email?: string }).email ?? '',
                name: (user as { name?: string }).name ?? '',
            },
            slug,
            canonicalHref: pageSlugToHref(slug),
            cmsPage: doc
                ? {
                      id: doc.id,
                      title: doc.title ?? slug,
                      slug: doc.slug ?? slug,
                      status: doc._status === 'draft' ? 'draft' : 'published',
                      isPublished: Boolean(pubDoc),
                      editUrl: `/admin/collections/articles/${doc.id}`,
                  }
                : null,
            relatedCollection: detectRelatedCollection(rawPath),
        })
    } catch (err) {
        console.error('[GET /api/page-builder/status]', err)
        return NextResponse.json({ authenticated: false, error: 'internal_error' }, { status: 500 })
    }
}
