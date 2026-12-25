import fs from 'fs'
import path from 'path'
import readline from 'readline'
import { getPayload, type Payload } from 'payload'
import config from '../../../payload.config'
import { resolveDocumentCategory } from '../../lib/document-categories'

const TSV_PATH =
    process.env.MIGRATION_TSV ?? '/home/ubuntu/legacy-pdf-import/articles_pdf.tsv'
const UPLOADS_DIR =
    process.env.MIGRATION_UPLOADS_DIR ?? '/home/ubuntu/legacy-pdf-import'
const LIMIT = process.env.MIGRATION_LIMIT ? Number(process.env.MIGRATION_LIMIT) : undefined
const DRY_RUN = process.env.MIGRATION_DRY_RUN === '1'
const DELETE_SOURCE = process.env.MIGRATION_DELETE_SOURCE === '1'

function unescapeMysqlField(raw: string | undefined): string | null {
    if (raw === undefined || raw === '\\N' || raw === 'NULL') return null
    return raw.replace(/\\([nrt\\])/g, (_, ch) =>
        ch === 'n' ? '\n' : ch === 'r' ? '\r' : ch === 't' ? '\t' : '\\',
    )
}

interface ParsedArticlePdfRow {
    old_id: number
    title: string | null
    content_path: string
}

function parseTsvLine(line: string): ParsedArticlePdfRow | null {
    if (!line.trim()) return null
    const cols = line.split('\t')
    if (cols.length < 3) return null
    const old_id = Number(cols[0])
    if (!Number.isFinite(old_id)) return null
    const title = unescapeMysqlField(cols[1])
    const content_path = unescapeMysqlField(cols[2]) || ''
    if (!content_path) return null
    return { old_id, title, content_path }
}

function resolvePdfPath(contentPath: string): string | null {
    const cleaned = contentPath.replace(/^\/+/, '')
    const base = path.basename(cleaned)
    const candidates = [
        path.join(UPLOADS_DIR, contentPath),
        path.join(UPLOADS_DIR, cleaned),
        path.join(UPLOADS_DIR, base),
    ]
    for (const p of candidates) {
        if (fs.existsSync(p)) return p
    }
    return null
}

async function loadExistingLegacyIds(payload: Payload): Promise<Set<number>> {
    const res = await payload.find({
        collection: 'documents',
        where: { legacyId: { exists: true } },
        limit: 100000,
        depth: 0,
        pagination: false,
    })
    const ids = new Set<number>()
    for (const doc of res.docs) {
        const lid = (doc as unknown as Record<string, unknown>).legacyId
        if (typeof lid === 'number') ids.add(lid)
    }
    return ids
}

async function main() {
    if (!fs.existsSync(TSV_PATH)) {
        throw new Error(`TSV file not found: ${TSV_PATH}`)
    }

    console.log(`Reading stream from ${TSV_PATH}`)
    console.log(`PDF source dir: ${UPLOADS_DIR}`)
    if (LIMIT && LIMIT > 0) console.log(`Applying MIGRATION_LIMIT=${LIMIT}`)
    if (DRY_RUN) console.log('*** DRY RUN — no writes ***')
    if (DELETE_SOURCE) {
        console.log('*** DELETE_SOURCE enabled — source PDFs removed after upload ***')
    }

    const payload = await getPayload({ config })
    console.log('✓ Payload initialised')

    const existingIds = await loadExistingLegacyIds(payload)
    console.log(`✓ Existing documents with legacyId: ${existingIds.size}`)

    const rl = readline.createInterface({
        input: fs.createReadStream(TSV_PATH, { encoding: 'utf8' }),
        crlfDelay: Infinity,
    })

    const stats = { seen: 0, ok: 0, skipped: 0, failed: 0 }
    const failures: Array<{ oldId: number; reason: string }> = []

    for await (const line of rl) {
        const row = parseTsvLine(line)
        if (!row) continue
        if (LIMIT && LIMIT > 0 && stats.seen >= LIMIT) break
        stats.seen++

        const oldId = row.old_id
        try {
            if (existingIds.has(oldId)) {
                stats.skipped++
                continue
            }

            const filePath = resolvePdfPath(row.content_path)
            if (!filePath) {
                stats.failed++
                failures.push({ oldId, reason: `missing file: ${row.content_path}` })
                continue
            }

            const stat = fs.statSync(filePath)
            const publishedAt = stat.mtime.toISOString()
            const rawTitle = row.title?.trim() || ''
            const title = String(oldId)
            const categoryValue = resolveDocumentCategory(rawTitle).value || 'bez_katehorii'

            if (!DRY_RUN) {
                const data = fs.readFileSync(filePath)
                await payload.create({
                    collection: 'documents',
                    data: {
                        legacyId: oldId,
                        title,
                        category: [categoryValue],
                        subcategory: '',
                        publishedAt,
                    } as never,
                    file: {
                        data,
                        name: `${oldId}.pdf`,
                        size: stat.size,
                        mimetype: 'application/pdf',
                    },
                })
                existingIds.add(oldId)
                if (DELETE_SOURCE) {
                    try {
                        fs.unlinkSync(filePath)
                    } catch {
                        // ignore cleanup error
                    }
                }
            }

            stats.ok++
            if (stats.ok % 100 === 0) {
                console.log(
                    `  Progress: ${stats.ok} ok, ${stats.skipped} skip, ${stats.failed} fail`,
                )
            }
        } catch (err) {
            stats.failed++
            const msg = err instanceof Error ? err.message : String(err)
            failures.push({ oldId, reason: msg })
            console.error(`[old_id=${oldId}] failed: ${msg}`)
        }
    }

    rl.close()

    console.log(`\n=== PDF Articles Import ${DRY_RUN ? 'DRY-RUN ' : ''}complete ===`)
    console.log(`Processed: ${stats.seen}`)
    console.log(`OK:        ${stats.ok}`)
    console.log(`Skipped:   ${stats.skipped}`)
    console.log(`Failed:    ${stats.failed}`)
    if (failures.length > 0) {
        console.log('\nFailures (first 20):')
        failures.slice(0, 20).forEach((f) => console.log(`  old_id=${f.oldId}: ${f.reason}`))
    }

    process.exit(stats.failed > 0 ? 1 : 0)
}

main().catch((err) => {
    console.error('Fatal:', err)
    process.exit(1)
})
