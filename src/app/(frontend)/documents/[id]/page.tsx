import { Download } from 'lucide-react'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'

import { DocumentBackButton } from '@/components/documents/DocumentBackButton'
import { OfficeDocumentViewer } from '@/components/documents/OfficeDocumentViewer'
import { buildOfficePreview } from '@/lib/office-preview'

export const dynamic = 'force-dynamic'

type Props = {
    params: Promise<{ id: string }>
}

export default async function DocumentDetailPage({ params }: Props) {
    const { id } = await params
    const numericId = Number(id)
    if (!Number.isFinite(numericId) || numericId <= 0) notFound()

    const payload = await getPayload({ config })
    let doc: Record<string, unknown> | null = null
    try {
        doc = (await payload.findByID({
            collection: 'documents',
            id: numericId,
            depth: 0,
        })) as Record<string, unknown>
    } catch {
        notFound()
    }
    if (!doc) notFound()

    const filename = doc.filename ? String(doc.filename) : null
    const mimeType = doc.mimeType ? String(doc.mimeType) : null

    const preview = await buildOfficePreview(filename, mimeType)
    const inlineFileUrl = `/api/documents/${numericId}/download?inline=1`
    const downloadUrl = `/api/documents/${numericId}/download`

    return (
        <main className="flex-1 bg-background dark:bg-blue-900/10">
            <div className="mx-auto max-w-6xl space-y-5 px-4 pt-5 pb-12 sm:px-6">
                <div className="flex items-center justify-between gap-3">
                    <DocumentBackButton />

                    <a
                        href={downloadUrl}
                        download
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
                    >
                        <Download className="h-4 w-4" />
                        <span>Завантажити</span>
                    </a>
                </div>

                <OfficeDocumentViewer
                    preview={preview}
                    inlineFileUrl={inlineFileUrl}
                    downloadUrl={downloadUrl}
                />
            </div>
        </main>
    )
}
