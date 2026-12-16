import path from 'path'
import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import {
    importDocxToBlocks,
    importPdfToBlocks,
    importPptxToSlideImages,
    uploadBufferToMedia,
} from '@/lib/news-import'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json(
                { error: 'Необхідна авторизація адміністратора' },
                { status: 401 },
            )
        }

        const formData = await req.formData()
        const file = formData.get('file')
        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'Оберіть файл для імпорту' }, { status: 400 })
        }

        const ext = path.extname(file.name).toLowerCase()
        const baseName = path.basename(file.name, ext) || 'news-file'
        const buffer = Buffer.from(await file.arrayBuffer())

        // Пряме завантаження зображення (обкладинка або фото)
        if (['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'].includes(ext) || file.type.startsWith('image/')) {
            const media = await uploadBufferToMedia(payload, {
                buffer,
                filename: file.name,
                mimeType: file.type || 'image/png',
                alt: baseName,
            })
            return NextResponse.json({
                kind: 'media',
                media,
            })
        }

        if (ext === '.docx') {
            const imported = await importDocxToBlocks(payload, buffer, baseName)
            return NextResponse.json({
                kind: 'docx',
                suggestedTitle: imported.suggestedTitle,
                suggestedExcerpt: imported.suggestedExcerpt,
                blocks: imported.blocks,
            })
        }

        if (ext === '.pdf') {
            const imported = await importPdfToBlocks(payload, buffer, baseName)
            return NextResponse.json({
                kind: 'pdf',
                suggestedTitle: imported.suggestedTitle,
                suggestedExcerpt: imported.suggestedExcerpt,
                blocks: imported.blocks,
            })
        }

        if (ext === '.pptx') {
            const imported = await importPptxToSlideImages(payload, buffer, baseName)
            return NextResponse.json({
                kind: 'pptx',
                suggestedTitle: imported.suggestedTitle,
                blocks: imported.blocks,
            })
        }

        if (ext === '.doc' || ext === '.ppt') {
            return NextResponse.json(
                {
                    error: `Старий формат ${ext} не підтримує автоматичний розбір. Збережіть файл як ${ext}x і завантажте знову.`,
                },
                { status: 400 },
            )
        }

        return NextResponse.json(
            { error: 'Підтримуються файли Word (.docx), PDF (.pdf), PowerPoint (.pptx) або зображення' },
            { status: 400 },
        )
    } catch (err) {
        console.error('[POST /api/page-builder/news-import]', err)
        return NextResponse.json(
            { error: 'Помилка обробки файлу. Перевірте формат документа.' },
            { status: 500 },
        )
    }
}
