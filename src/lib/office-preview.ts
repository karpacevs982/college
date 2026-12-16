import 'server-only'

import fs from 'fs'
import path from 'path'
import * as cheerio from 'cheerio'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import * as XLSX from 'xlsx'

export type ExcelSheetData = {
    name: string
    rows: string[][]
}

export type PptxSlideData = {
    index: number
    title: string
    paragraphs: string[]
    images: string[]
}

export type OfficePreviewData =
    | { kind: 'pdf' }
    | { kind: 'word'; html: string }
    | { kind: 'excel'; sheets: ExcelSheetData[] }
    | { kind: 'powerpoint'; slides: PptxSlideData[] }
    | { kind: 'legacy'; formatLabel: string }
    | { kind: 'unsupported' }

function getUploadsDocumentsDir(): string {
    if (process.env.UPLOADS_DIR) {
        return path.resolve(process.env.UPLOADS_DIR, 'payload/documents')
    }
    return path.resolve(process.cwd(), 'data/uploads/payload/documents')
}

export function resolveDocumentDiskPath(filename: string): string | null {
    const baseDir = getUploadsDocumentsDir()
    const target = path.resolve(baseDir, path.basename(filename))
    if (!target.startsWith(baseDir)) return null
    if (!fs.existsSync(target)) return null
    return target
}

function guessImageMime(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase()
    if (ext === '.png') return 'image/png'
    if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
    if (ext === '.gif') return 'image/gif'
    if (ext === '.webp') return 'image/webp'
    if (ext === '.svg') return 'image/svg+xml'
    return 'image/png'
}

async function parsePptx(buffer: Buffer): Promise<PptxSlideData[]> {
    const zip = await JSZip.loadAsync(buffer)
    const slideFiles = Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
        .sort((a, b) => {
            const numA = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0)
            const numB = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0)
            return numA - numB
        })

    const slides: PptxSlideData[] = []

    for (let i = 0; i < slideFiles.length; i++) {
        const slidePath = slideFiles[i]
        const xml = await zip.files[slidePath].async('string')
        const $ = cheerio.load(xml, { xmlMode: true })

        const paragraphs: string[] = []
        $('a\\:p, p').each((_, pEl) => {
            const runs: string[] = []
            $(pEl)
                .find('a\\:t, t')
                .each((__, tEl) => {
                    const txt = $(tEl).text()
                    if (txt) runs.push(txt)
                })
            const line = runs.join('').replace(/\s+/g, ' ').trim()
            if (line) paragraphs.push(line)
        })

        // Збираємо вбудовані зображення слайду через .rels
        const images: string[] = []
        const slideFileName = path.posix.basename(slidePath)
        const relsPath = `ppt/slides/_rels/${slideFileName}.rels`
        const relsFile = zip.files[relsPath]
        if (relsFile) {
            const relsXml = await relsFile.async('string')
            const $r = cheerio.load(relsXml, { xmlMode: true })
            const targets: string[] = []
            $r('Relationship').each((_, rel) => {
                const type = $r(rel).attr('Type') || ''
                const target = $r(rel).attr('Target') || ''
                if (type.includes('/image') && target) {
                    targets.push(target)
                }
            })

            for (const target of targets.slice(0, 6)) {
                const normalized = path.posix.normalize(path.posix.join('ppt/slides', target))
                const imgEntry = zip.files[normalized]
                if (imgEntry) {
                    const ext = path.posix.extname(normalized).toLowerCase()
                    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].includes(ext)) {
                        const b64 = await imgEntry.async('base64')
                        images.push(`data:${guessImageMime(normalized)};base64,${b64}`)
                    }
                }
            }
        }

        const title = paragraphs[0] || `Слайд ${i + 1}`
        const body = paragraphs.length > 1 ? paragraphs.slice(1) : []

        slides.push({
            index: i + 1,
            title,
            paragraphs: body,
            images,
        })
    }

    return slides
}

export async function buildOfficePreview(
    filename: string | null,
    mimeType: string | null,
): Promise<OfficePreviewData> {
    const ext = filename ? path.extname(filename).toLowerCase() : ''
    const mime = (mimeType || '').toLowerCase()

    if (mime === 'application/pdf' || ext === '.pdf') {
        return { kind: 'pdf' }
    }

    if (!filename) return { kind: 'unsupported' }
    const diskPath = resolveDocumentDiskPath(filename)
    if (!diskPath) return { kind: 'unsupported' }

    try {
        const buffer = await fs.promises.readFile(diskPath)

        // Word (.docx)
        if (
            ext === '.docx' ||
            mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
            const result = await mammoth.convertToHtml({ buffer })
            // Прибираємо потенційні script-теги на всяк випадок
            const cleanHtml = result.value.replace(/<script[\s\S]*?<\/script>/gi, '')
            return { kind: 'word', html: cleanHtml }
        }

        // Excel (.xlsx / .xls)
        if (
            ext === '.xlsx' ||
            ext === '.xls' ||
            mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
            mime === 'application/vnd.ms-excel'
        ) {
            const wb = XLSX.read(buffer, { type: 'buffer' })
            const sheets: ExcelSheetData[] = wb.SheetNames.map((name) => {
                const ws = wb.Sheets[name]
                const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
                    header: 1,
                    defval: '',
                    blankrows: false,
                })
                const rows = rawRows.slice(0, 500).map((r) =>
                    (Array.isArray(r) ? r : []).slice(0, 40).map((cell) => {
                        if (cell == null) return ''
                        return String(cell)
                    }),
                )
                return { name, rows }
            })
            return { kind: 'excel', sheets }
        }

        // PowerPoint (.pptx)
        if (
            ext === '.pptx' ||
            mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ) {
            const slides = await parsePptx(buffer)
            return { kind: 'powerpoint', slides }
        }

        // Старі бінарні формати (.doc / .ppt)
        if (ext === '.doc' || mime === 'application/msword') {
            return { kind: 'legacy', formatLabel: 'Word (.doc)' }
        }
        if (ext === '.ppt' || mime === 'application/vnd.ms-powerpoint') {
            return { kind: 'legacy', formatLabel: 'PowerPoint (.ppt)' }
        }

        return { kind: 'unsupported' }
    } catch (err) {
        console.error('[buildOfficePreview]', err)
        return { kind: 'unsupported' }
    }
}
