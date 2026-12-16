import fs from 'fs'
import path from 'path'
import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { resolveDocumentDiskPath } from '@/lib/office-preview'

export const dynamic = 'force-dynamic'

type Params = Promise<{ id: string }>

const MIME_BY_EXT: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

export async function GET(req: NextRequest, { params }: { params: Params }) {
    try {
        const { id } = await params
        const numericId = Number(id)
        if (!Number.isFinite(numericId) || numericId <= 0) {
            return NextResponse.json({ error: 'Invalid document id' }, { status: 400 })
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
            return NextResponse.json({ error: 'Not found' }, { status: 404 })
        }

        if (!doc) {
            return NextResponse.json({ error: 'Not found' }, { status: 404 })
        }

        const filename = doc.filename ? String(doc.filename) : null
        if (!filename) {
            return NextResponse.json({ error: 'Not found' }, { status: 404 })
        }

        const diskPath = resolveDocumentDiskPath(filename)
        if (!diskPath) {
            return NextResponse.json({ error: 'File missing' }, { status: 404 })
        }

        const buffer = await fs.promises.readFile(diskPath)
        const ext = path.extname(filename).slice(1).toLowerCase()
        const mimeType =
            MIME_BY_EXT[ext] ||
            (doc.mimeType ? String(doc.mimeType) : '') ||
            'application/octet-stream'

        const isInline = req.nextUrl.searchParams.get('inline') === '1'
        const encoded = encodeURIComponent(path.basename(filename))
        const fallbackName = ext ? `document.${ext}` : 'document'

        const disposition = isInline
            ? 'inline'
            : `attachment; filename="${fallbackName}"; filename*=UTF-8''${encoded}`

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                'Content-Type': mimeType,
                'Content-Disposition': disposition,
                'Cache-Control': 'no-store',
            },
        })
    } catch (err) {
        console.error('[GET /api/documents/[id]/download]', err)
        return NextResponse.json({ error: 'Download error' }, { status: 500 })
    }
}
