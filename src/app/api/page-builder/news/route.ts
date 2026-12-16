import { NextRequest, NextResponse } from 'next/server'
import { getPayload, type Where } from 'payload'
import config from '@payload-config'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const q = (req.nextUrl.searchParams.get('q') || '').trim()
        const limit = Math.min(Number(req.nextUrl.searchParams.get('limit')) || 30, 60)

        const where: Where | undefined = q
            ? {
                  or: [
                      { title: { contains: q } },
                      { excerpt: { contains: q } },
                  ],
              }
            : undefined

        const res = await payload.find({
            collection: 'news',
            where,
            sort: '-publishedAt',
            limit,
            depth: 0,
            draft: false,
        })

        const items = (
            res.docs as Array<{
                id: number | string
                title?: string
                slug?: string
                excerpt?: string
                publishedAt?: string
            }>
        ).map((n) => ({
            id: n.id,
            title: n.title || `Новина #${n.id}`,
            slug: n.slug || String(n.id),
            href: `/news/${n.slug || n.id}`,
            excerpt: n.excerpt || '',
            publishedAt: n.publishedAt ?? null,
        }))

        return NextResponse.json({
            items,
            totalDocs: res.totalDocs,
        })
    } catch (err) {
        console.error('[GET /api/page-builder/news]', err)
        return NextResponse.json({ error: 'Помилка завантаження списку новин' }, { status: 500 })
    }
}
