import { NextRequest, NextResponse } from 'next/server'
import { getPayload, type Where } from 'payload'
import config from '@payload-config'
import { getDocumentCategoryOptions } from '@/lib/document-categories'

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

        const orClauses: Where[] = q
            ? [
                  { title: { contains: q } },
                  { filename: { contains: q } },
                  { subcategory: { contains: q } },
                  ...(/^\d+$/.test(q)
                      ? ([{ id: { equals: Number(q) } }, { legacyId: { equals: Number(q) } }] as Where[])
                      : []),
              ]
            : []

        const where: Where | undefined = orClauses.length > 0 ? { or: orClauses } : undefined

        const res = await payload.find({
            collection: 'documents',
            where,
            limit,
            sort: '-publishedAt',
            depth: 0,
        })

        const docs = (
            res.docs as Array<{
                id: number | string
                title?: string
                filename?: string
                url?: string
                mimeType?: string
                filesize?: number
                publishedAt?: string
            }>
        ).map((d) => ({
            id: d.id,
            title: d.title || d.filename || `Документ #${d.id}`,
            filename: d.filename || '',
            url: d.url || `/documents/${d.id}`,
            href: `/documents/${d.id}`,
            mimeType: d.mimeType || 'application/pdf',
            filesize: d.filesize ?? null,
            publishedAt: d.publishedAt ?? null,
        }))

        return NextResponse.json({
            docs,
            totalDocs: res.totalDocs,
        })
    } catch (err) {
        console.error('[GET /api/page-builder/documents]', err)
        return NextResponse.json({ error: 'Помилка завантаження списку документів' }, { status: 500 })
    }
}

function guessMimeByExt(filename: string, fallbackType: string): string {
    const ext = filename.toLowerCase().split('.').pop() || ''
    const map: Record<string, string> = {
        pdf: 'application/pdf',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ppt: 'application/vnd.ms-powerpoint',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    }
    return map[ext] || fallbackType || 'application/pdf'
}

export async function POST(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const formData = await req.formData()
        const file = formData.get('file')
        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'Оберіть файл (PDF, Word, Excel або PowerPoint)' }, { status: 400 })
        }

        const rawTitle = String(formData.get('title') || '').trim()
        const title = rawTitle || file.name.replace(/\.[^.]+$/, '')
        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)

        const defaultCategory = getDocumentCategoryOptions()[0]?.value || 'other'
        const mimetype = guessMimeByExt(file.name, file.type)

        const created = (await payload.create({
            collection: 'documents',
            data: {
                title,
                category: [defaultCategory],
                publishedAt: new Date().toISOString(),
            },
            file: {
                data: buffer,
                mimetype,
                name: file.name,
                size: buffer.length,
            },
        })) as unknown as {
            id: number | string
            title?: string
            filename?: string
            url?: string
            mimeType?: string
        }

        return NextResponse.json({
            doc: {
                id: created.id,
                title: created.title || title,
                filename: created.filename || file.name,
                url: created.url || `/documents/${created.id}`,
                href: `/documents/${created.id}`,
                mimeType: created.mimeType || mimetype,
            },
        })
    } catch (err) {
        console.error('[POST /api/page-builder/documents]', err)
        const message = err instanceof Error ? err.message : 'Не вдалося завантажити файл'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
