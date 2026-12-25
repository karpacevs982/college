import fs from 'fs'
import path from 'path'
import readline from 'readline'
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
const OVERWRITE = process.env.MIGRATION_OVERWRITE === '1'
const EXTRA_TAG = process.env.MIGRATION_EXTRA_TAG?.trim() || ''

function unescapeMysqlField(raw: string | undefined): string | null {
    if (raw === undefined || raw === '\\N' || raw === 'NULL') return null
    return raw.replace(/\\([nrt\\])/g, (_, ch) =>
        ch === 'n' ? '\n' : ch === 'r' ? '\r' : ch === 't' ? '\t' : '\\',
    )
}

interface ParsedRow {
    id: number
    old_id: number
    title: string | null
    tags: string | null
    add_date: Date | null
    content_type: 'html' | 'html_b64' | 'html_hex' | 'html_raw' | 'pdf'
    content_path: string
}

function parseTsvLine(line: string): ParsedRow | null {
    if (!line.trim()) return null
    const cols = line.split('\t')
    if (cols.length < 7) return null
    const id = Number(cols[0])
    const old_id = Number(cols[1])
    if (!Number.isFinite(id) || !Number.isFinite(old_id)) return null

    const title = unescapeMysqlField(cols[2])
    const rawTags = unescapeMysqlField(cols[3])
    const dateStr = unescapeMysqlField(cols[4])
    const add_date = dateStr ? new Date(dateStr) : null
    const contentTypeRaw = (unescapeMysqlField(cols[5]) || 'html').toLowerCase()
    const content_type: 'html' | 'html_b64' | 'html_hex' | 'html_raw' | 'pdf' =
        contentTypeRaw === 'html_b64'
            ? 'html_b64'
            : contentTypeRaw === 'html_hex'
              ? 'html_hex'
              : contentTypeRaw === 'html_raw'
                ? 'html_raw'
                : contentTypeRaw === 'pdf'
                  ? 'pdf'
                  : 'html'
    const content_path = unescapeMysqlField(cols[6]) || ''

    return {
        id,
        old_id,
        title,
        tags: rawTags,
        add_date: add_date && !Number.isNaN(add_date.getTime()) ? add_date : null,
        content_type,
        content_path,
    }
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

    console.log(`Reading stream from ${TSV_PATH}`)
    if (LIMIT && LIMIT > 0) {
        console.log(`Applying MIGRATION_LIMIT=${LIMIT}`)
    }
    if (EXTRA_TAG) {
        console.log(`Appending extra tag: "${EXTRA_TAG}"`)
    }
    if (DRY_RUN) {
        console.log('*** DRY RUN — no writes ***')
    }
    if (OVERWRITE) {
        console.log('*** OVERWRITE mode — existing news with matching legacyId will be updated ***')
    }

    const payload = await getPayload({ config })
    console.log('✓ Payload initialised')

    const rl = readline.createInterface({
        input: fs.createReadStream(TSV_PATH, { encoding: 'utf8' }),
        crlfDelay: Infinity,
    })

    const stats = { ok: 0, skipped: 0, failed: 0, images: 0, seen: 0 }
    const failures: Array<{ oldId: number; reason: string }> = []

    for await (const line of rl) {
        const row = parseTsvLine(line)
        if (!row) continue
        if (LIMIT && LIMIT > 0 && stats.seen >= LIMIT) break
        stats.seen++

        const oldId = row.old_id
        try {
            if (row.content_type === 'pdf') {
                stats.skipped++
                continue
            }

            let html = ''
            if (row.content_type === 'html_b64') {
                const b64 = row.content_path.replace(/\s+/g, '')
                if (!b64) {
                    stats.failed++
                    failures.push({ oldId, reason: 'empty base64 html' })
                    continue
                }
                html = Buffer.from(b64, 'base64').toString('utf8')
            } else if (row.content_type === 'html_hex') {
                const hex = row.content_path.replace(/\s+/g, '')
                if (!hex) {
                    stats.failed++
                    failures.push({ oldId, reason: 'empty hex html' })
                    continue
                }
                html = Buffer.from(hex, 'hex').toString('utf8')
            } else if (row.content_type === 'html_raw') {
                if (!row.content_path.trim()) {
                    stats.failed++
                    failures.push({ oldId, reason: 'empty raw html' })
                    continue
                }
                html = row.content_path
            } else {
                const htmlPath = resolveHtmlPath(row.content_path)
                if (!htmlPath) {
                    stats.failed++
                    failures.push({ oldId, reason: `missing file: ${row.content_path}` })
                    continue
                }
                html = fs.readFileSync(htmlPath, 'utf8')
            }

            const mergedTags = EXTRA_TAG
                ? [row.tags, EXTRA_TAG].filter(Boolean).join(', ')
                : row.tags

            const result = await migrateOneNews(
                payload,
                { ...row, content_type: 'html', tags: mergedTags },
                html,
                {
                    dryRun: DRY_RUN,
                    imagesOutDir: IMAGES_OUT_DIR,
                    overwrite: OVERWRITE,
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

    rl.close()

    console.log(`\n=== TSV Import ${DRY_RUN ? 'DRY-RUN ' : ''}complete ===`)
    console.log(`Processed: ${stats.seen}`)
    console.log(`OK:        ${stats.ok}`)
    console.log(`Skipped:   ${stats.skipped}`)
    console.log(`Failed:    ${stats.failed}`)
    console.log(`Images:    ${stats.images}`)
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
