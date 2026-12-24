import fs from 'fs'
import path from 'path'
import { getPayload } from 'payload'
import config from '../../../payload.config'

import { migrateOneNews } from './migrate-news'

const TSV_PATH =
    process.env.MIGRATION_TSV ??
    path.resolve(process.env.HOME || '.', 'legacy-import/news_v2.tsv')
const UPLOADS_DIR =
    process.env.MIGRATION_UPLOADS_DIR ??
    path.resolve(process.env.HOME || '.', 'legacy-import')
const IMAGES_OUT_DIR =
    process.env.MIGRATION_IMAGES_OUT_DIR ??
    path.resolve(process.cwd(), 'data/uploads/news-images')
const LIMIT = process.env.MIGRATION_LIMIT ? Number(process.env.MIGRATION_LIMIT) : undefined
const DRY_RUN = process.env.MIGRATION_DRY_RUN === '1'
const EXTRA_TAG = process.env.MIGRATION_EXTRA_TAG?.trim() || ''

function unescapeMysqlField(raw: string | undefined): string | null {
    if (raw === undefined || raw === '\\N' || raw === 'NULL') return null
    return raw
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\\\/g, '\\')
}

interface ParsedRow {
    id: number
    old_id: number
    title: string | null
    tags: string | null
    add_date: Date | null
    content_type: 'html' | 'pdf'
    content_path: string
}

function parseTsv(content: string): ParsedRow[] {
    const lines = content.split(/\r?\n/)
    const rows: ParsedRow[] = []
    for (const line of lines) {
        if (!line.trim()) continue
        const cols = line.split('\t')
        if (cols.length < 7) continue
        const id = Number(cols[0])
        const old_id = Number(cols[1])
        if (!Number.isFinite(id) || !Number.isFinite(old_id)) continue

        const title = unescapeMysqlField(cols[2])
        const rawTags = unescapeMysqlField(cols[3])
        const dateStr = unescapeMysqlField(cols[4])
        const add_date = dateStr ? new Date(dateStr) : null
        const contentTypeRaw = (unescapeMysqlField(cols[5]) || 'html').toLowerCase()
        const content_type: 'html' | 'pdf' = contentTypeRaw === 'pdf' ? 'pdf' : 'html'
        const content_path = unescapeMysqlField(cols[6]) || ''

        rows.push({
            id,
            old_id,
            title,
            tags: rawTags,
            add_date: add_date && !Number.isNaN(add_date.getTime()) ? add_date : null,
            content_type,
            content_path,
        })
    }
    return rows
}

function resolveHtmlPath(contentPath: string): string | null {
    const cleaned = contentPath.replace(/^\/+/, '')
    const candidates = [
        path.join(UPLOADS_DIR, contentPath),
        path.join(UPLOADS_DIR, cleaned),
    ]
    for (const p of candidates) {
        if (fs.existsSync(p)) return p
    }
    return null
}

async function main() {
    if (!fs.existsSync(TSV_PATH)) {
        throw new Error(`TSV file not found: ${TSV_PATH}`)
    }

    const rawTsv = fs.readFileSync(TSV_PATH, 'utf8')
    let rows = parseTsv(rawTsv)
    console.log(`Loaded ${rows.length} rows from ${TSV_PATH}`)

    if (LIMIT && LIMIT > 0) {
        rows = rows.slice(0, LIMIT)
        console.log(`Applying MIGRATION_LIMIT=${LIMIT}`)
    }
    if (EXTRA_TAG) {
        console.log(`Appending extra tag: "${EXTRA_TAG}"`)
    }
    if (DRY_RUN) {
        console.log('*** DRY RUN — no writes ***')
    }

    const payload = await getPayload({ config })
    console.log('✓ Payload initialised')

    const stats = { ok: 0, skipped: 0, failed: 0, images: 0 }
    const failures: Array<{ oldId: number; reason: string }> = []

    for (const row of rows) {
        const oldId = row.old_id
        try {
            if (row.content_type !== 'html') {
                stats.skipped++
                continue
            }

            const htmlPath = resolveHtmlPath(row.content_path)
            if (!htmlPath) {
                stats.failed++
                failures.push({ oldId, reason: `missing file: ${row.content_path}` })
                continue
            }

            const html = fs.readFileSync(htmlPath, 'utf8')
            const mergedTags = EXTRA_TAG
                ? [row.tags, EXTRA_TAG].filter(Boolean).join(', ')
                : row.tags

            const result = await migrateOneNews(
                payload,
                { ...row, tags: mergedTags },
                html,
                {
                    dryRun: DRY_RUN,
                    imagesOutDir: IMAGES_OUT_DIR,
                },
            )

            if (result.status === 'ok') {
                stats.ok++
                stats.images += result.imagesCount ?? 0
                if (stats.ok % 25 === 0) {
                    console.log(
                        `  Progress: ${stats.ok} ok, ${stats.skipped} skip, ${stats.failed} fail`,
                    )
                }
            } else if (result.status === 'skipped') {
                stats.skipped++
            } else {
                stats.failed++
                failures.push({ oldId, reason: result.reason ?? 'unknown' })
            }
        } catch (err) {
            stats.failed++
            const msg = err instanceof Error ? err.message : String(err)
            failures.push({ oldId, reason: msg })
            console.error(`[old_id=${oldId}] failed: ${msg}`)
        }
    }

    console.log(`\n=== TSV Import ${DRY_RUN ? 'DRY-RUN ' : ''}complete ===`)
    console.log(`OK:       ${stats.ok}`)
    console.log(`Skipped:  ${stats.skipped}`)
    console.log(`Failed:   ${stats.failed}`)
    console.log(`Images:   ${stats.images}`)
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
