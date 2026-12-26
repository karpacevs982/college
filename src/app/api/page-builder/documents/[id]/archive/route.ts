import fs from 'fs'
import path from 'path'
import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import {
    listArchivedDocumentVersions,
    resolveArchivedFilePath,
} from '@/lib/document-archive'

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

function guessMime(filename: string): string {
    const ext = path.extname(filename).slice(1).toLowerCase()
    return MIME_BY_EXT[ext] || 'application/octet-stream'
}

export async function GET(req: NextRequest, { params }: { params: Params }) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { id } = await params
        const downloadFile = req.nextUrl.searchParams.get('file')

        if (downloadFile) {
            const resolved = resolveArchivedFilePath(id, downloadFile)
            if (!resolved) {
                return NextResponse.json({ error: 'Архівний файл не знайдено' }, { status: 404 })
            }
            const buffer = await fs.promises.readFile(resolved.diskPath)
            const mimeType = guessMime(resolved.originalFilename)
            const ext = path.extname(resolved.originalFilename).slice(1).toLowerCase()
            const fallbackName = ext ? `archive.${ext}` : 'archive'
            const encoded = encodeURIComponent(resolved.originalFilename)

            return new NextResponse(new Uint8Array(buffer), {
                status: 200,
                headers: {
                    'Content-Type': mimeType,
                    'Content-Disposition': `attachment; filename="${fallbackName}"; filename*=UTF-8''${encoded}`,
                    'Cache-Control': 'no-store',
                },
            })
        }

        const versions = await listArchivedDocumentVersions(id)
        return NextResponse.json({ versions })
    } catch (err) {
        console.error('[GET /api/page-builder/documents/[id]/archive]', err)
        return NextResponse.json({ error: 'Помилка завантаження архіву версій' }, { status: 500 })
    }
}

export async function POST(req: NextRequest, { params }: { params: Params }) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { id } = await params
        const numericId = Number(id)
        const docId: number | string = Number.isFinite(numericId) && numericId > 0 ? numericId : id

        const body = (await req.json().catch(() => ({}))) as { archiveFile?: string }
        const archiveFile = String(body.archiveFile || '').trim()
        if (!archiveFile) {
            return NextResponse.json({ error: 'Не вказано архівний файл' }, { status: 400 })
        }

        const resolved = resolveArchivedFilePath(docId, archiveFile)
        if (!resolved) {
            return NextResponse.json({ error: 'Архівний файл не знайдено або вже видалено' }, { status: 404 })
        }

        const buffer = await fs.promises.readFile(resolved.diskPath)
        const mimetype = guessMime(resolved.originalFilename)

        // Оновлення документа через Payload: beforeOperation-хук автоматично збереже
        // поточну версію в архів на 7 днів перед заміною.
        await payload.update({
            collection: 'documents',
            id: docId,
            data: {},
            file: {
                data: buffer,
                mimetype,
                name: resolved.originalFilename,
                size: buffer.length,
            },
        })

        const versions = await listArchivedDocumentVersions(docId)
        return NextResponse.json({ ok: true, versions })
    } catch (err) {
        console.error('[POST /api/page-builder/documents/[id]/archive]', err)
        const message = err instanceof Error ? err.message : 'Не вдалося відновити версію'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function PUT(req: NextRequest, { params }: { params: Params }) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { id } = await params
        const numericId = Number(id)
        const docId: number | string = Number.isFinite(numericId) && numericId > 0 ? numericId : id

        const formData = await req.formData()
        const file = formData.get('file')
        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'Оберіть файл для заміни' }, { status: 400 })
        }

        const buffer = Buffer.from(await file.arrayBuffer())
        const mimetype = guessMime(file.name) !== 'application/octet-stream'
            ? guessMime(file.name)
            : file.type || 'application/pdf'

        // Оновлення через Payload автоматично запустить beforeOperation-хук,
        // який збереже старий файл в архів на 7 днів перед заміною.
        await payload.update({
            collection: 'documents',
            id: docId,
            data: {},
            file: {
                data: buffer,
                mimetype,
                name: file.name,
                size: buffer.length,
            },
        })

        const versions = await listArchivedDocumentVersions(docId)
        return NextResponse.json({ ok: true, versions })
    } catch (err) {
        console.error('[PUT /api/page-builder/documents/[id]/archive]', err)
        const message = err instanceof Error ? err.message : 'Не вдалося замінити файл'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
