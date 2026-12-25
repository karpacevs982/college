import { NextResponse } from 'next/server'

import { parseSearchFilterType, searchSite } from '@/lib/site-search'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q') ?? ''
    const type = parseSearchFilterType(searchParams.get('type'))
    const rawLimit = Number(searchParams.get('limit') ?? 12)
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(rawLimit, 50)) : 12

    try {
        const result = await searchSite(q, { type, limit })
        return NextResponse.json(result)
    } catch (error) {
        console.error('[GET /api/search]', error)
        return NextResponse.json({ error: 'Search failed' }, { status: 500 })
    }
}
