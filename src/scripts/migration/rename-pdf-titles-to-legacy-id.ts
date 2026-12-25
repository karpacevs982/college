import { getPayload } from 'payload'
import config from '../../../payload.config'

const DRY_RUN = process.env.MIGRATION_DRY_RUN === '1'
const LIMIT = process.env.MIGRATION_LIMIT ? Number(process.env.MIGRATION_LIMIT) : undefined

function isPdfDoc(doc: Record<string, unknown>): boolean {
    const mime = typeof doc.mimeType === 'string' ? doc.mimeType.toLowerCase() : ''
    const filename = typeof doc.filename === 'string' ? doc.filename.toLowerCase() : ''
    return mime === 'application/pdf' || filename.endsWith('.pdf')
}

async function main() {
    if (DRY_RUN) console.log('*** DRY RUN — no writes ***')
    if (LIMIT && LIMIT > 0) console.log(`Applying MIGRATION_LIMIT=${LIMIT}`)

    const payload = await getPayload({ config })
    console.log('✓ Payload initialised')

    const res = await payload.find({
        collection: 'documents',
        where: { legacyId: { exists: true } },
        limit: 100000,
        depth: 0,
        pagination: false,
    })

    console.log(`✓ Found ${res.docs.length} documents with legacyId`)

    const stats = {
        seen: 0,
        updated: 0,
        alreadyMatching: 0,
        skippedNonPdf: 0,
        failed: 0,
    }
    const failures: Array<{ id: number | string; legacyId: number; reason: string }> = []

    for (const raw of res.docs) {
        const doc = raw as unknown as Record<string, unknown>
        const legacyId = doc.legacyId
        if (typeof legacyId !== 'number' || !Number.isFinite(legacyId)) continue

        if (!isPdfDoc(doc)) {
            stats.skippedNonPdf++
            continue
        }

        if (LIMIT && LIMIT > 0 && stats.seen >= LIMIT) break
        stats.seen++

        const id = doc.id as number | string
        const currentTitle = typeof doc.title === 'string' ? doc.title : ''
        const nextTitle = String(legacyId)

        if (currentTitle === nextTitle) {
            stats.alreadyMatching++
            continue
        }

        try {
            if (!DRY_RUN) {
                await payload.update({
                    collection: 'documents',
                    id,
                    data: {
                        title: nextTitle,
                    },
                })
            }
            stats.updated++
            if (stats.updated <= 10 || stats.updated % 100 === 0) {
                console.log(`  [id=${id}] "${currentTitle}" -> "${nextTitle}"`)
            }
        } catch (err) {
            stats.failed++
            const reason = err instanceof Error ? err.message : String(err)
            failures.push({ id, legacyId, reason })
            console.error(`[id=${id}, legacyId=${legacyId}] failed: ${reason}`)
        }
    }

    console.log(`\n=== Rename PDF titles to legacyId ${DRY_RUN ? 'DRY-RUN ' : ''}complete ===`)
    console.log(`Processed PDFs:   ${stats.seen}`)
    console.log(`Updated:          ${stats.updated}`)
    console.log(`Already matching: ${stats.alreadyMatching}`)
    console.log(`Skipped non-PDF:  ${stats.skippedNonPdf}`)
    console.log(`Failed:           ${stats.failed}`)

    if (failures.length > 0) {
        console.log('\nFailures (first 20):')
        failures.slice(0, 20).forEach((f) =>
            console.log(`  id=${f.id} (legacyId=${f.legacyId}): ${f.reason}`),
        )
    }

    process.exit(stats.failed > 0 ? 1 : 0)
}

main().catch((err) => {
    console.error('Fatal:', err)
    process.exit(1)
})
