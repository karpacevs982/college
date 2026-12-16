import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { buildOfficePreview } from '@/lib/office-preview'

export const dynamic = 'force-dynamic'

type Params = Promise<{ id: string }>

export async function GET(_req: NextRequest, { params }: { params: Params }) {
    try {
        const { id } = await params
        const numericId = Number(id)
        if (!Number.isFinite(numericId) || numericId <= 0) {
            return NextResponse.json({ error: 'Невірний ідентифікатор документа' }, { status: 400 })
        }

        const payload = await getPayload({ config })
        let doc: Record<string, unknown> | null = null
        try {
            doc = (await payload.findByID({
                collection: 'documents',
                id: numericId,
                depth: 0,
            })) as Record<string, unknown>
        } catch {
            return NextResponse.json({ error: 'Документ не знайдено' }, { status: 404 })
        }

        if (!doc) {
            return NextResponse.json({ error: 'Документ не знайдено' }, { status: 404 })
        }

        const filename = doc.filename ? String(doc.filename) : null
        const mimeType = doc.mimeType ? String(doc.mimeType) : null

        const preview = await buildOfficePreview(filename, mimeType)

        return NextResponse.json({
            preview,
            inlineFileUrl: `/api/documents/${numericId}/download?inline=1`,
            downloadUrl: `/api/documents/${numericId}/download`,
        })
    } catch (err) {
        console.error('[GET /api/documents/[id]/preview]', err)
        return NextResponse.json({ error: 'Помилка завантаження документа' }, { status: 500 })
    }
}
