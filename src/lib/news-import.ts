import 'server-only'

import { execFile } from 'child_process'
import crypto from 'crypto'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import { promisify } from 'util'
import * as cheerio from 'cheerio'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import type { Payload } from 'payload'
import sharp from 'sharp'

const execFileAsync = promisify(execFile)

export type UploadedMediaRef = {
    id: number | string
    url: string
    alt: string
}

export type ImportedNewsBlock =
    | { blockType: 'heading'; level: 'h2' | 'h3' | 'h4'; text: string }
    | { blockType: 'paragraph'; content: unknown }
    | { blockType: 'image'; media: number | string; previewUrl: string; caption?: string }
    | {
          blockType: 'gallery'
          images: Array<{ media: number | string; previewUrl: string; caption?: string }>
      }

function textToLexical(text: string) {
    const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l, idx, arr) => l.length > 0 || (arr.length === 1 && idx === 0))

    const paragraphs = lines.length > 0 ? lines : ['']
    return {
        root: {
            type: 'root',
            children: paragraphs.map((line) => ({
                type: 'paragraph',
                children: line
                    ? [
                          {
                              type: 'text',
                              text: line,
                              format: 0,
                              version: 1,
                              detail: 0,
                              mode: 'normal',
                              style: '',
                          },
                      ]
                    : [],
                direction: 'ltr',
                format: '',
                indent: 0,
                textFormat: 0,
                textStyle: '',
                version: 1,
            })),
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
        },
    }
}

function listToLexical(items: string[], listType: 'bullet' | 'number' = 'bullet') {
    const clean = items.map((s) => s.trim()).filter(Boolean)
    return {
        root: {
            type: 'root',
            children: [
                {
                    type: 'list',
                    tag: listType === 'number' ? 'ol' : 'ul',
                    listType,
                    start: 1,
                    direction: 'ltr',
                    format: '',
                    indent: 0,
                    version: 1,
                    children: clean.map((item, idx) => ({
                        type: 'listitem',
                        value: idx + 1,
                        direction: 'ltr',
                        format: '',
                        indent: 0,
                        version: 1,
                        children: [
                            {
                                type: 'text',
                                text: item,
                                format: 0,
                                version: 1,
                                detail: 0,
                                mode: 'normal',
                                style: '',
                            },
                        ],
                    })),
                },
            ],
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
        },
    }
}

export async function uploadBufferToMedia(
    payload: Payload,
    opts: {
        buffer: Buffer
        filename: string
        mimeType: string
        alt: string
    },
): Promise<UploadedMediaRef> {
    let finalBuf = opts.buffer
    let finalMime = opts.mimeType
    let finalName = opts.filename

    const allowedMimes = new Set([
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/svg+xml',
    ])

    if (!allowedMimes.has(finalMime)) {
        finalBuf = await sharp(finalBuf).png().toBuffer()
        finalMime = 'image/png'
        finalName = `${path.basename(opts.filename, path.extname(opts.filename))}.png`
    }

    const created = (await payload.create({
        collection: 'media',
        data: {
            alt: opts.alt || finalName,
        },
        file: {
            data: finalBuf,
            mimetype: finalMime,
            name: finalName,
            size: finalBuf.length,
        },
    })) as unknown as {
        id: number | string
        url?: string
        filename?: string
        alt?: string
    }

    const url =
        created.url ||
        (created.filename ? `/api/payload/media/file/${encodeURIComponent(created.filename)}` : '')

    return {
        id: created.id,
        url,
        alt: created.alt || opts.alt || finalName,
    }
}

export async function importDocxToBlocks(
    payload: Payload,
    buffer: Buffer,
    baseName: string,
): Promise<{
    suggestedTitle: string
    suggestedExcerpt: string
    blocks: ImportedNewsBlock[]
}> {
    const uploadedByMarker = new Map<string, UploadedMediaRef>()
    let imgCounter = 0

    const result = await mammoth.convertToHtml(
        { buffer },
        {
            convertImage: mammoth.images.imgElement(async (image) => {
                try {
                    const imgBuf = await image.readAsBuffer()
                    imgCounter += 1
                    const ext = (image.contentType?.split('/')[1] || 'png').replace('jpeg', 'jpg')
                    const filename = `${baseName}-img-${imgCounter}.${ext}`
                    const uploaded = await uploadBufferToMedia(payload, {
                        buffer: imgBuf,
                        filename,
                        mimeType: image.contentType || 'image/png',
                        alt: `${baseName} зображення ${imgCounter}`,
                    })
                    const marker = `__MEDIA_${uploaded.id}__`
                    uploadedByMarker.set(marker, uploaded)
                    return { src: marker }
                } catch {
                    return { src: '' }
                }
            }),
        },
    )

    const $ = cheerio.load(result.value)
    const blocks: ImportedNewsBlock[] = []
    let suggestedTitle = ''
    let suggestedExcerpt = ''

    const emitImagesIn = (el: cheerio.Cheerio<any>) => {
        el.find('img').each((_, img) => {
            const src = $(img).attr('src') || ''
            const ref = uploadedByMarker.get(src)
            if (ref) {
                blocks.push({
                    blockType: 'image',
                    media: ref.id,
                    previewUrl: ref.url,
                    caption: '',
                })
            }
        })
    }

    $('body')
        .children()
        .each((_, node) => {
            const tag = (node.tagName || '').toLowerCase()
            const el = $(node)

            if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
                const text = el.text().replace(/\s+/g, ' ').trim()
                if (text) {
                    if (!suggestedTitle && (tag === 'h1' || tag === 'h2')) {
                        suggestedTitle = text
                    }
                    blocks.push({
                        blockType: 'heading',
                        level: tag === 'h1' || tag === 'h2' ? 'h2' : tag === 'h3' ? 'h3' : 'h4',
                        text,
                    })
                }
                emitImagesIn(el)
                return
            }

            if (tag === 'p') {
                emitImagesIn(el)
                const text = el.text().replace(/\s+/g, ' ').trim()
                if (text) {
                    if (!suggestedExcerpt && text.length > 20) {
                        suggestedExcerpt = text.slice(0, 220)
                    }
                    blocks.push({
                        blockType: 'paragraph',
                        content: textToLexical(text),
                    })
                }
                return
            }

            if (tag === 'ul' || tag === 'ol') {
                const items: string[] = []
                el.find('li').each((__, li) => {
                    const t = $(li).text().replace(/\s+/g, ' ').trim()
                    if (t) items.push(t)
                })
                if (items.length > 0) {
                    blocks.push({
                        blockType: 'paragraph',
                        content: listToLexical(items, tag === 'ol' ? 'number' : 'bullet'),
                    })
                }
                emitImagesIn(el)
                return
            }

            if (tag === 'table') {
                const rows: string[] = []
                el.find('tr').each((__, tr) => {
                    const cells: string[] = []
                    $(tr)
                        .find('th, td')
                        .each((___, cell) => {
                            const cText = $(cell).text().replace(/\s+/g, ' ').trim()
                            if (cText) cells.push(cText)
                        })
                    if (cells.length > 0) rows.push(cells.join(' — '))
                })
                if (rows.length > 0) {
                    blocks.push({
                        blockType: 'paragraph',
                        content: textToLexical(rows.join('\n')),
                    })
                }
                emitImagesIn(el)
                return
            }

            if (tag === 'img') {
                const src = el.attr('src') || ''
                const ref = uploadedByMarker.get(src)
                if (ref) {
                    blocks.push({
                        blockType: 'image',
                        media: ref.id,
                        previewUrl: ref.url,
                        caption: '',
                    })
                }
            }
        })

    return {
        suggestedTitle: suggestedTitle || baseName,
        suggestedExcerpt,
        blocks,
    }
}

async function getPageObjSafe(
    objs: { get: (name: string, cb?: (obj: unknown) => void) => unknown },
    name: string,
): Promise<unknown | null> {
    return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), 1200)
        try {
            const immediate = objs.get(name, (resolved) => {
                clearTimeout(timer)
                resolve(resolved ?? null)
            })
            if (immediate) {
                clearTimeout(timer)
                resolve(immediate)
            }
        } catch {
            clearTimeout(timer)
            resolve(null)
        }
    })
}

async function pdfImageObjToPng(imgObj: unknown): Promise<Buffer | null> {
    if (!imgObj || typeof imgObj !== 'object') return null
    const obj = imgObj as {
        width?: number
        height?: number
        data?: Uint8Array | Uint8ClampedArray
        kind?: number
    }
    const width = Number(obj.width ?? 0)
    const height = Number(obj.height ?? 0)
    const raw = obj.data
    if (!raw || width < 40 || height < 40) return null

    const pixels = width * height
    const len = raw.length
    let channels: 1 | 3 | 4 | null = null
    if (len === pixels * 4) channels = 4
    else if (len === pixels * 3) channels = 3
    else if (len === pixels) channels = 1

    if (!channels) return null

    try {
        return await sharp(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength), {
            raw: { width, height, channels },
        })
            .png()
            .toBuffer()
    } catch {
        return null
    }
}

export async function importPdfToBlocks(
    payload: Payload,
    buffer: Buffer,
    baseName: string,
): Promise<{
    suggestedTitle: string
    suggestedExcerpt: string
    blocks: ImportedNewsBlock[]
}> {
    for (const key of Object.keys(Array.prototype)) {
        const desc = Object.getOwnPropertyDescriptor(Array.prototype, key)
        if (desc?.configurable) {
            Object.defineProperty(Array.prototype, key, { ...desc, enumerable: false })
        }
    }
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        useWorkerFetch: false,
        disableFontFace: true,
    })

    const pdf = await loadingTask.promise
    const pageLimit = Math.min(pdf.numPages, 30)
    const blocks: ImportedNewsBlock[] = []
    let suggestedTitle = ''
    let suggestedExcerpt = ''
    let imgCounter = 0

    for (let pageNum = 1; pageNum <= pageLimit; pageNum++) {
        const page = await pdf.getPage(pageNum)

        // 1. Текст сторінки
        const textContent = await page.getTextContent()
        type Line = { x: number; y: number; height: number; text: string }
        const lines: Line[] = []

        for (const rawItem of textContent.items) {
            if (!('str' in rawItem)) continue
            const str = rawItem.str
            if (!str || !str.trim()) continue
            const transform = Array.isArray(rawItem.transform) ? rawItem.transform : [12, 0, 0, 12, 0, 0]
            const x = Number(transform[4] ?? 0)
            const y = Number(transform[5] ?? 0)
            const h = Math.max(Math.abs(Number(rawItem.height ?? 0)), Math.abs(Number(transform[0] ?? 12)), 8)

            const last = lines[lines.length - 1]
            if (last && Math.abs(last.y - y) <= Math.max(4, h * 0.45)) {
                last.x = Math.min(last.x, x)
                last.text = `${last.text} ${str.trim()}`.replace(/\s+/g, ' ').trim()
                last.height = Math.max(last.height, h)
            } else {
                lines.push({ x, y, height: h, text: str.trim() })
            }
        }

        const heights = lines.map((l) => l.height).sort((a, b) => a - b)
        const medianHeight = heights[Math.floor(heights.length / 2)] || 12
        const xs = lines.map((l) => l.x).sort((a, b) => a - b)
        const leftMarginX = xs[Math.floor(xs.length * 0.15)] ?? 0

        const BULLET_RE =
            /^(?:[\u2022\u2023\u2043\u2219\u25AA\u25AB\u25A0\u25A1\u25CF\u25CB\u25E6\u00B7\uF0B7\uF0A7\uF0D8\uF0FC\uF076\uF0A8\uF0B0▪▫●○◦■□◆◇➢➣➤‣⁃]\s*|[–—\-*]\s+)/
        const NUMBERED_RE = /^\d+[.)]\s+/

        let paraBuffer: string[] = []
        let listItems: string[] = []
        let listType: 'bullet' | 'number' | null = null
        let prevY: number | null = null

        const flushPara = () => {
            if (paraBuffer.length === 0) return
            const joined = paraBuffer.join(' ').replace(/\s+/g, ' ').trim()
            if (joined) {
                if (!suggestedExcerpt && joined.length > 20) {
                    suggestedExcerpt = joined.slice(0, 220)
                }
                blocks.push({
                    blockType: 'paragraph',
                    content: textToLexical(joined),
                })
            }
            paraBuffer = []
        }

        const flushList = () => {
            if (listItems.length === 0 || !listType) return
            const cleanItems = listItems.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean)
            if (cleanItems.length > 0) {
                if (!suggestedExcerpt && cleanItems[0].length > 20) {
                    suggestedExcerpt = cleanItems[0].slice(0, 220)
                }
                blocks.push({
                    blockType: 'paragraph',
                    content: listToLexical(cleanItems, listType),
                })
            }
            listItems = []
            listType = null
        }

        for (const line of lines) {
            const isHeading = line.height >= medianHeight * 1.25 && line.text.length <= 140
            if (isHeading) {
                flushPara()
                flushList()
                if (!suggestedTitle) suggestedTitle = line.text
                blocks.push({
                    blockType: 'heading',
                    level: line.height >= medianHeight * 1.45 ? 'h2' : 'h3',
                    text: line.text,
                })
                prevY = line.y
                continue
            }

            if (BULLET_RE.test(line.text)) {
                flushPara()
                if (listType === 'number') flushList()
                listType = 'bullet'
                const itemText = line.text.replace(BULLET_RE, '').trim()
                if (itemText) listItems.push(itemText)
                prevY = line.y
                continue
            }

            if (NUMBERED_RE.test(line.text)) {
                flushPara()
                if (listType === 'bullet') flushList()
                listType = 'number'
                const itemText = line.text.replace(NUMBERED_RE, '').trim()
                if (itemText) listItems.push(itemText)
                prevY = line.y
                continue
            }

            if (listItems.length > 0) {
                const largeGap = prevY !== null && Math.abs(prevY - line.y) > line.height * 1.65
                const firstLineIndented = line.x > leftMarginX + medianHeight * 0.8
                if (largeGap || firstLineIndented) {
                    flushList()
                    paraBuffer.push(line.text)
                } else {
                    listItems[listItems.length - 1] = `${listItems[listItems.length - 1]} ${line.text}`
                }
                prevY = line.y
                continue
            }

            if (
                (prevY !== null && Math.abs(prevY - line.y) > line.height * 2.1) ||
                (paraBuffer.length > 0 && line.x > leftMarginX + medianHeight * 0.8)
            ) {
                flushPara()
            }
            paraBuffer.push(line.text)
            prevY = line.y
        }
        flushPara()
        flushList()

        // 2. Вбудовані зображення сторінки
        try {
            const ops = await page.getOperatorList()
            const seenNames = new Set<string>()
            for (let i = 0; i < ops.fnArray.length; i++) {
                const fn = ops.fnArray[i]
                if (
                    fn === pdfjs.OPS.paintImageXObject ||
                    fn === pdfjs.OPS.paintImageMaskXObject
                ) {
                    const imgName = String(ops.argsArray[i]?.[0] ?? '')
                    if (!imgName || seenNames.has(imgName)) continue
                    seenNames.add(imgName)

                    const imgObj = await getPageObjSafe(page.objs, imgName)
                    const pngBuf = await pdfImageObjToPng(imgObj)
                    if (!pngBuf) continue

                    imgCounter += 1
                    const uploaded = await uploadBufferToMedia(payload, {
                        buffer: pngBuf,
                        filename: `${baseName}-p${pageNum}-img-${imgCounter}.png`,
                        mimeType: 'image/png',
                        alt: `${baseName} зображення ${imgCounter}`,
                    })
                    blocks.push({
                        blockType: 'image',
                        media: uploaded.id,
                        previewUrl: uploaded.url,
                        caption: '',
                    })
                }
            }
        } catch {
            // Ігноруємо окремі сторінки без витягуваних XObject зображень
        }
    }

    await loadingTask.destroy()

    return {
        suggestedTitle: suggestedTitle || baseName,
        suggestedExcerpt,
        blocks,
    }
}

function escapeXml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')
}

function wrapTextLines(text: string, maxChars: number, maxLines: number): string[] {
    const words = text.trim().split(/\s+/).filter(Boolean)
    const lines: string[] = []
    let current = ''

    for (const w of words) {
        if (!current) {
            current = w
        } else if (current.length + 1 + w.length <= maxChars) {
            current = `${current} ${w}`
        } else {
            lines.push(current)
            current = w
            if (lines.length >= maxLines) break
        }
    }
    if (current && lines.length < maxLines) {
        lines.push(current)
    }
    return lines
}

async function pickLargestImageBuffer(images: Buffer[]): Promise<Buffer | null> {
    if (images.length === 0) return null
    if (images.length === 1) return images[0]
    let best: Buffer = images[0]
    let bestArea = 0
    for (const buf of images) {
        try {
            const meta = await sharp(buf).metadata()
            const area = (meta.width ?? 0) * (meta.height ?? 0)
            if (area > bestArea) {
                bestArea = area
                best = buf
            }
        } catch {
            // Skip unreadable image
        }
    }
    return best
}

async function renderSlideToPng(opts: {
    slideIndex: number
    totalSlides: number
    title: string
    bullets: string[]
    embeddedImages: Buffer[]
}): Promise<Buffer> {
    const W = 1280
    const H = 720
    const primaryImage = await pickLargestImageBuffer(opts.embeddedImages)
    const hasImg = primaryImage !== null
    const onlyImage = hasImg && opts.bullets.length === 0 && opts.title.startsWith('Слайд ')

    if (onlyImage && primaryImage) {
        return sharp(primaryImage)
            .resize(W, H, { fit: 'contain', background: { r: 15, g: 23, b: 42, alpha: 1 } })
            .png()
            .toBuffer()
    }

    const titleMaxChars = hasImg ? 30 : 46
    const titleLines = wrapTextLines(opts.title, titleMaxChars, 3)

    const bulletMaxChars = hasImg ? 42 : 68
    const bulletItems: string[] = []
    for (const b of opts.bullets.slice(0, 7)) {
        const wrapped = wrapTextLines(b, bulletMaxChars, 2)
        wrapped.forEach((line, idx) => {
            bulletItems.push(idx === 0 ? `• ${line}` : `  ${line}`)
        })
        if (bulletItems.length >= 11) break
    }

    const titleStartY = 135
    const titleLineH = 54
    const bodyStartY = titleStartY + titleLines.length * titleLineH + 34
    const bodyLineH = 38

    const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b1736"/>
      <stop offset="60%" stop-color="#112454"/>
      <stop offset="100%" stop-color="#1e3a8a"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect x="0" y="0" width="${W}" height="8" fill="#38bdf8"/>
  <rect x="72" y="48" width="150" height="34" rx="17" fill="rgba(56,189,248,0.18)" stroke="rgba(56,189,248,0.45)"/>
  <text x="147" y="70" text-anchor="middle" font-family="Arial, Segoe UI, sans-serif" font-size="16" font-weight="700" fill="#bae6fd">Слайд ${opts.slideIndex} / ${opts.totalSlides}</text>
  ${titleLines
      .map(
          (line, idx) =>
              `<text x="72" y="${titleStartY + idx * titleLineH}" font-family="Arial, Segoe UI, sans-serif" font-size="40" font-weight="700" fill="#ffffff">${escapeXml(line)}</text>`,
      )
      .join('\n  ')}
  ${bulletItems
      .slice(0, 11)
      .map(
          (line, idx) =>
              `<text x="72" y="${bodyStartY + idx * bodyLineH}" font-family="Arial, Segoe UI, sans-serif" font-size="24" fill="#e2e8f0">${escapeXml(line)}</text>`,
      )
      .join('\n  ')}
</svg>`

    let canvas = sharp(Buffer.from(svg))

    if (primaryImage) {
        try {
            const resized = await sharp(primaryImage)
                .resize(460, 460, { fit: 'inside', withoutEnlargement: true })
                .png()
                .toBuffer()
            const meta = await sharp(resized).metadata()
            const imgW = meta.width ?? 420
            const imgH = meta.height ?? 320
            const left = Math.max(740, W - 72 - imgW)
            const top = Math.max(120, Math.round((H - imgH) / 2))
            canvas = canvas.composite([{ input: resized, left, top }])
        } catch {
            // Якщо вбудоване зображення не декодується — залишаємо текстовий слайд
        }
    }

    return canvas.png().toBuffer()
}

type EmuTransform = {
    x: number
    y: number
    cx: number
    cy: number
    chX: number
    chY: number
    chCx: number
    chCy: number
}

function mapEmuRect(
    rect: { x: number; y: number; cx: number; cy: number },
    parentStack: EmuTransform[],
): { x: number; y: number; cx: number; cy: number } {
    let { x, y, cx, cy } = rect
    for (let i = parentStack.length - 1; i >= 0; i--) {
        const g = parentStack[i]
        if (g.chCx > 0 && g.chCy > 0) {
            const sx = g.cx / g.chCx
            const sy = g.cy / g.chCy
            x = g.x + (x - g.chX) * sx
            y = g.y + (y - g.chY) * sy
            cx *= sx
            cy *= sy
        } else {
            x += g.x
            y += g.y
        }
    }
    return { x, y, cx, cy }
}

function parseHexColorWithAlpha(
    container: cheerio.Cheerio<any>,
    $: cheerio.CheerioAPI,
): { hex: string; alpha: number } | null {
    const srgb = container.find('a\\:srgbClr, srgbClr').first()
    if (!srgb.length) return null
    const val = (srgb.attr('val') || '').replace(/^#/, '').trim()
    if (!/^[0-9a-fA-F]{6}$/.test(val)) return null
    const alphaNode = srgb.find('a\\:alpha, alpha').first()
    const rawAlpha = alphaNode.length ? Number(alphaNode.attr('val')) : 100000
    const alpha = Number.isFinite(rawAlpha) ? Math.max(0, Math.min(1, rawAlpha / 100000)) : 1
    return { hex: `#${val}`, alpha }
}

async function clipAndCompositeLayer(
    buf: Buffer,
    left: number,
    top: number,
    targetW: number,
    targetH: number,
    canvasW: number,
    canvasH: number,
): Promise<sharp.OverlayOptions | null> {
    const rw = Math.max(1, Math.round(targetW))
    const rh = Math.max(1, Math.round(targetH))
    const rl = Math.round(left)
    const rt = Math.round(top)

    const visLeft = Math.max(0, rl)
    const visTop = Math.max(0, rt)
    const visRight = Math.min(canvasW, rl + rw)
    const visBottom = Math.min(canvasH, rt + rh)
    const visW = visRight - visLeft
    const visH = visBottom - visTop
    if (visW <= 0 || visH <= 0) return null

    let layerBuf = await sharp(buf).resize(rw, rh, { fit: 'fill' }).png().toBuffer()

    if (visW < rw || visH < rh) {
        const cropLeft = visLeft - rl
        const cropTop = visTop - rt
        layerBuf = await sharp(layerBuf)
            .extract({
                left: Math.max(0, cropLeft),
                top: Math.max(0, cropTop),
                width: visW,
                height: visH,
            })
            .png()
            .toBuffer()
    }

    return { input: layerBuf, left: visLeft, top: visTop }
}

async function renderVisualSlideFromXml(opts: {
    zip: JSZip
    slidePath: string
    $: cheerio.CheerioAPI
    slideCx: number
    slideCy: number
    paragraphs: string[]
}): Promise<Buffer | null> {
    const { zip, slidePath, $, slideCx, slideCy, paragraphs } = opts
    const W = 1920
    const H = Math.max(720, Math.min(2160, Math.round((1920 * slideCy) / slideCx)))
    const scaleX = W / slideCx
    const scaleY = H / slideCy

    const slideFileName = path.posix.basename(slidePath)
    const relsPath = `ppt/slides/_rels/${slideFileName}.rels`
    const relsMap = new Map<string, string>()
    const relsFile = zip.files[relsPath]
    if (relsFile) {
        const relsXml = await relsFile.async('string')
        const $r = cheerio.load(relsXml, { xmlMode: true })
        $r('Relationship').each((_, rel) => {
            const id = $r(rel).attr('Id') || ''
            const type = $r(rel).attr('Type') || ''
            const target = $r(rel).attr('Target') || ''
            if (id && type.includes('/image') && target) {
                relsMap.set(id, target)
            }
        })
    }

    const loadRelImage = async (rId: string): Promise<Buffer | null> => {
        const target = relsMap.get(rId)
        if (!target) return null
        const normalized = path.posix.normalize(path.posix.join('ppt/slides', target))
        const entry = zip.files[normalized]
        if (!entry) return null
        const ext = path.posix.extname(normalized).toLowerCase()
        if (!['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return null
        return entry.async('nodebuffer')
    }

    const overlays: sharp.OverlayOptions[] = []
    let bgHex = '#ffffff'
    let picCount = 0
    let maxCoveredRatio = 0

    // 1. Slide background (solid color or image)
    const bgNode = $('p\\:cSld > p\\:bg, cSld > bg').first()
    if (bgNode.length) {
        const bgBlip = bgNode.find('a\\:blipFill a\\:blip, blipFill blip').first()
        const bgRid = bgBlip.attr('r:embed') || bgBlip.attr('embed') || ''
        if (bgRid) {
            const bgBuf = await loadRelImage(bgRid)
            if (bgBuf) {
                const layer = await clipAndCompositeLayer(bgBuf, 0, 0, W, H, W, H)
                if (layer) {
                    overlays.push(layer)
                    picCount += 1
                    maxCoveredRatio = 1
                }
            }
        } else {
            const solidFill = bgNode.find('a\\:solidFill, solidFill').first()
            const parsedBg = parseHexColorWithAlpha(solidFill, $)
            if (parsedBg) bgHex = parsedBg.hex
        }
    }

    // 2. Walk shape tree in true z-order
    const walkContainer = async (
        container: cheerio.Cheerio<any>,
        parentStack: EmuTransform[],
    ): Promise<void> => {
        const children = container.children().toArray()
        for (const node of children) {
            const rawName = (node as { name?: string }).name || ''
            const localName = rawName.includes(':') ? rawName.split(':')[1] : rawName
            const el = $(node)

            if (localName === 'grpSp') {
                const xfrm = el.children('p\\:grpSpPr, grpSpPr').find('a\\:xfrm, xfrm').first()
                const off = xfrm.children('a\\:off, off').first()
                const ext = xfrm.children('a\\:ext, ext').first()
                const chOff = xfrm.children('a\\:chOff, chOff').first()
                const chExt = xfrm.children('a\\:chExt, chExt').first()
                const gx: EmuTransform = {
                    x: Number(off.attr('x')) || 0,
                    y: Number(off.attr('y')) || 0,
                    cx: Number(ext.attr('cx')) || 0,
                    cy: Number(ext.attr('cy')) || 0,
                    chX: Number(chOff.attr('x')) || 0,
                    chY: Number(chOff.attr('y')) || 0,
                    chCx: Number(chExt.attr('cx')) || 0,
                    chCy: Number(chExt.attr('cy')) || 0,
                }
                await walkContainer(el, [...parentStack, gx])
                continue
            }

            if (localName === 'pic') {
                const blipFill = el.children('p\\:blipFill, blipFill').first()
                const blip = blipFill.find('a\\:blip, blip').first()
                const rId = blip.attr('r:embed') || blip.attr('embed') || ''
                if (!rId) continue

                const xfrm = el.children('p\\:spPr, spPr').children('a\\:xfrm, xfrm').first()
                const off = xfrm.children('a\\:off, off').first()
                const ext = xfrm.children('a\\:ext, ext').first()
                const rawCx = Number(ext.attr('cx')) || 0
                const rawCy = Number(ext.attr('cy')) || 0
                if (rawCx <= 0 || rawCy <= 0) continue

                const mapped = mapEmuRect(
                    {
                        x: Number(off.attr('x')) || 0,
                        y: Number(off.attr('y')) || 0,
                        cx: rawCx,
                        cy: rawCy,
                    },
                    parentStack,
                )

                const imgBuf = await loadRelImage(rId)
                if (!imgBuf) continue

                let processed = imgBuf
                try {
                    const srcRect = blipFill.children('a\\:srcRect, srcRect').first()
                    const cropLFrac = (Number(srcRect.attr('l')) || 0) / 100000
                    const cropTFrac = (Number(srcRect.attr('t')) || 0) / 100000
                    const cropRFrac = (Number(srcRect.attr('r')) || 0) / 100000
                    const cropBFrac = (Number(srcRect.attr('b')) || 0) / 100000

                    if (cropLFrac > 0 || cropTFrac > 0 || cropRFrac > 0 || cropBFrac > 0) {
                        const meta = await sharp(processed).metadata()
                        const iw = meta.width ?? 0
                        const ih = meta.height ?? 0
                        if (iw > 1 && ih > 1) {
                            const cLeft = Math.max(0, Math.min(iw - 1, Math.round(iw * cropLFrac)))
                            const cTop = Math.max(0, Math.min(ih - 1, Math.round(ih * cropTFrac)))
                            const cW = Math.max(
                                1,
                                Math.min(iw - cLeft, Math.round(iw * (1 - cropLFrac - cropRFrac))),
                            )
                            const cH = Math.max(
                                1,
                                Math.min(ih - cTop, Math.round(ih * (1 - cropTFrac - cropBFrac))),
                            )
                            if (cW > 0 && cH > 0) {
                                processed = await sharp(processed)
                                    .extract({ left: cLeft, top: cTop, width: cW, height: cH })
                                    .toBuffer()
                            }
                        }
                    }

                    const flipH = xfrm.attr('flipH') === '1' || xfrm.attr('flipH') === 'true'
                    const flipV = xfrm.attr('flipV') === '1' || xfrm.attr('flipV') === 'true'
                    const rotRaw = Number(xfrm.attr('rot')) || 0
                    const rotDeg = rotRaw !== 0 ? rotRaw / 60000 : 0

                    if (flipH || flipV || Math.abs(rotDeg) > 0.1) {
                        let pipe = sharp(processed)
                        if (flipH) pipe = pipe.flop()
                        if (flipV) pipe = pipe.flip()
                        if (Math.abs(rotDeg) > 0.1) {
                            pipe = pipe.rotate(rotDeg, {
                                background: { r: 0, g: 0, b: 0, alpha: 0 },
                            })
                        }
                        processed = await pipe.png().toBuffer()
                    }

                    const layer = await clipAndCompositeLayer(
                        processed,
                        mapped.x * scaleX,
                        mapped.y * scaleY,
                        mapped.cx * scaleX,
                        mapped.cy * scaleY,
                        W,
                        H,
                    )
                    if (layer) {
                        overlays.push(layer)
                        picCount += 1
                        const ratio = (mapped.cx * mapped.cy) / (slideCx * slideCy)
                        if (ratio > maxCoveredRatio) maxCoveredRatio = ratio
                    }
                } catch {
                    // Skip broken image layer without failing the whole slide
                }
                continue
            }

            if (localName === 'sp') {
                const spPr = el.children('p\\:spPr, spPr').first()
                const xfrm = spPr.children('a\\:xfrm, xfrm').first()
                const off = xfrm.children('a\\:off, off').first()
                const ext = xfrm.children('a\\:ext, ext').first()
                const rawCx = Number(ext.attr('cx')) || 0
                const rawCy = Number(ext.attr('cy')) || 0
                if (rawCx <= 0 || rawCy <= 0) continue

                const solidFill = spPr.children('a\\:solidFill, solidFill').first()
                const fill = solidFill.length ? parseHexColorWithAlpha(solidFill, $) : null

                const prstGeom = spPr.children('a\\:prstGeom, prstGeom').attr('prst') || 'rect'
                const txBody = el.children('p\\:txBody, txBody').first()
                const textLines: string[] = []
                const textStyle: {
                    fontSizePx: number
                    fontColor: string
                    fontWeight: string
                    align: 'left' | 'center' | 'right'
                } = {
                    fontSizePx: 28,
                    fontColor: '#0f172a',
                    fontWeight: '400',
                    align: 'left',
                }

                if (txBody.length) {
                    txBody.find('a\\:p, p').each((_, pEl) => {
                        const p = $(pEl)
                        const algn = p.children('a\\:pPr, pPr').attr('algn')
                        if (algn === 'ctr') textStyle.align = 'center'
                        else if (algn === 'r') textStyle.align = 'right'
                        const runs: string[] = []
                        p.find('a\\:r, r').each((__, rEl) => {
                            const r = $(rEl)
                            const t = r.find('a\\:t, t').text()
                            if (t) {
                                runs.push(t)
                                if (textLines.length === 0 && runs.length === 1) {
                                    const rPr = r.children('a\\:rPr, rPr').first()
                                    const sz = Number(rPr.attr('sz'))
                                    if (Number.isFinite(sz) && sz > 0) {
                                        // hundredths of a point -> px at 96dpi, scaled to 1920px canvas
                                        textStyle.fontSizePx = Math.max(
                                            14,
                                            Math.min(120, Math.round((sz / 100) * (96 / 72) * (W / 1280))),
                                        )
                                    }
                                    if (rPr.attr('b') === '1' || rPr.attr('b') === 'true') {
                                        textStyle.fontWeight = '700'
                                    }
                                    const rFill = rPr.children('a\\:solidFill, solidFill').first()
                                    const rColor = rFill.length
                                        ? parseHexColorWithAlpha(rFill, $)
                                        : null
                                    if (rColor) textStyle.fontColor = rColor.hex
                                }
                            }
                        })
                        const line = runs.join('').trim()
                        if (line) textLines.push(line)
                    })
                }

                if (!fill && textLines.length === 0) continue

                const mapped = mapEmuRect(
                    {
                        x: Number(off.attr('x')) || 0,
                        y: Number(off.attr('y')) || 0,
                        cx: rawCx,
                        cy: rawCy,
                    },
                    parentStack,
                )

                const sw = Math.max(1, Math.round(mapped.cx * scaleX))
                const sh = Math.max(1, Math.round(mapped.cy * scaleY))
                if (sw <= 0 || sh <= 0) continue

                const rx =
                    prstGeom === 'roundRect'
                        ? Math.min(24, Math.round(Math.min(sw, sh) * 0.16))
                        : prstGeom === 'ellipse'
                          ? Math.round(Math.min(sw, sh) / 2)
                          : 0

                const fillSvg = fill
                    ? prstGeom === 'ellipse'
                        ? `<ellipse cx="${sw / 2}" cy="${sh / 2}" rx="${sw / 2}" ry="${sh / 2}" fill="${fill.hex}" fill-opacity="${fill.alpha}"/>`
                        : `<rect x="0" y="0" width="${sw}" height="${sh}" rx="${rx}" ry="${rx}" fill="${fill.hex}" fill-opacity="${fill.alpha}"/>`
                    : ''

                const lineHeight = Math.round(textStyle.fontSizePx * 1.25)
                const totalTextH = textLines.length * lineHeight
                const startY = Math.max(
                    textStyle.fontSizePx,
                    Math.round((sh - totalTextH) / 2 + textStyle.fontSizePx * 0.85),
                )
                const anchor =
                    textStyle.align === 'center'
                        ? 'middle'
                        : textStyle.align === 'right'
                          ? 'end'
                          : 'start'
                const txX =
                    textStyle.align === 'center'
                        ? Math.round(sw / 2)
                        : textStyle.align === 'right'
                          ? sw - 12
                          : 12

                const textSvg = textLines
                    .map(
                        (line, idx) =>
                            `<text x="${txX}" y="${startY + idx * lineHeight}" text-anchor="${anchor}" font-family="Arial, DejaVu Sans, Liberation Sans, sans-serif" font-size="${textStyle.fontSizePx}" font-weight="${textStyle.fontWeight}" fill="${textStyle.fontColor}">${escapeXml(line)}</text>`,
                    )
                    .join('')

                const svg = `<svg width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}" xmlns="http://www.w3.org/2000/svg">${fillSvg}${textSvg}</svg>`
                try {
                    const layer = await clipAndCompositeLayer(
                        Buffer.from(svg),
                        mapped.x * scaleX,
                        mapped.y * scaleY,
                        sw,
                        sh,
                        W,
                        H,
                    )
                    if (layer) overlays.push(layer)
                } catch {
                    // Ignore malformed shape layer
                }
            }
        }
    }

    const spTree = $('p\\:cSld > p\\:spTree, cSld > spTree').first()
    if (spTree.length) {
        await walkContainer(spTree, [])
    }

    const onlySlideNumber =
        paragraphs.length === 0 ||
        paragraphs.every((p) => /^\d{1,3}$/.test(p.trim()) || p.trim().length <= 2)

    const shouldUseVisual =
        picCount > 0 && (maxCoveredRatio >= 0.35 || picCount >= 2 || onlySlideNumber)

    if (!shouldUseVisual) return null

    const baseBg = await sharp({
        create: {
            width: W,
            height: H,
            channels: 4,
            background: bgHex,
        },
    })
        .png()
        .toBuffer()

    return sharp(baseBg).composite(overlays).png().toBuffer()
}

async function renderPptxViaLibreOffice(buffer: Buffer): Promise<Buffer[] | null> {
    const tmpDir = path.join(os.tmpdir(), `krfk-pptx-lo-${crypto.randomUUID()}`)
    const inputPath = path.join(tmpDir, 'input.pptx')
    const pdfPath = path.join(tmpDir, 'input.pdf')
    const slidesDir = path.join(tmpDir, 'slides')

    try {
        await fs.mkdir(slidesDir, { recursive: true })
        await fs.writeFile(inputPath, buffer)

        await execFileAsync(
            'soffice',
            [
                '--headless',
                '--nologo',
                '--nofirststartwizard',
                '--convert-to',
                'pdf',
                '--outdir',
                tmpDir,
                inputPath,
            ],
            { timeout: 120000 },
        )

        await execFileAsync(
            'pdftoppm',
            ['-png', '-r', '150', pdfPath, path.join(slidesDir, 'slide')],
            { timeout: 120000 },
        )

        const entries = await fs.readdir(slidesDir)
        const pngFiles = entries
            .filter((name) => /^slide-\d+\.png$/i.test(name))
            .sort((a, b) => {
                const numA = Number(a.match(/slide-(\d+)\.png$/i)?.[1] ?? 0)
                const numB = Number(b.match(/slide-(\d+)\.png$/i)?.[1] ?? 0)
                return numA - numB
            })
            .slice(0, 60)

        if (pngFiles.length === 0) return null

        const out: Buffer[] = []
        for (const name of pngFiles) {
            out.push(await fs.readFile(path.join(slidesDir, name)))
        }
        return out
    } catch {
        console.warn('[news-import] LibreOffice/pdftoppm not available — using XML compositor')
        return null
    } finally {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
    }
}

async function renderPptxViaPowerPointCom(buffer: Buffer): Promise<Buffer[] | null> {
    if (process.platform !== 'win32') return null

    const tmpDir = path.join(os.tmpdir(), `krfk-pptx-${crypto.randomUUID()}`)
    const inputPath = path.join(tmpDir, 'input.pptx')
    const slidesDir = path.join(tmpDir, 'slides')

    try {
        await fs.mkdir(slidesDir, { recursive: true })
        await fs.writeFile(inputPath, buffer)

        const psScript = [
            "$ErrorActionPreference = 'Stop'",
            '$inFile = $env:PPTX_IN',
            '$outDir = $env:PPTX_OUT',
            '$hadExisting = (Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0',
            '$ppt = $null',
            '$pres = $null',
            'try {',
            '  $ppt = New-Object -ComObject PowerPoint.Application',
            '  $ppt.DisplayAlerts = 1',
            '  $pres = $ppt.Presentations.Open($inFile, -1, 0, 0)',
            "  $pres.Export($outDir, 'PNG', 1920, 1080)",
            '} finally {',
            '  if ($pres) { try { $pres.Close() } catch {} }',
            '  if ($ppt -and (-not $hadExisting)) { try { $ppt.Quit() } catch {} }',
            '}',
        ].join('; ')

        await execFileAsync(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
            {
                env: {
                    ...process.env,
                    PPTX_IN: inputPath,
                    PPTX_OUT: slidesDir,
                },
                timeout: 120000,
                windowsHide: true,
            },
        )

        const entries = await fs.readdir(slidesDir)
        const pngFiles = entries
            .filter((name) => /\.png$/i.test(name))
            .sort((a, b) => {
                const numA = Number(a.match(/(\d+)\.png$/i)?.[1] ?? 0)
                const numB = Number(b.match(/(\d+)\.png$/i)?.[1] ?? 0)
                return numA - numB
            })
            .slice(0, 60)

        if (pngFiles.length === 0) return null

        const out: Buffer[] = []
        for (const name of pngFiles) {
            out.push(await fs.readFile(path.join(slidesDir, name)))
        }
        return out
    } catch (err) {
        console.warn('[news-import] PowerPoint COM export fallback:', err)
        return null
    } finally {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
    }
}

export async function importPptxToSlideImages(
    payload: Payload,
    buffer: Buffer,
    baseName: string,
): Promise<{
    suggestedTitle: string
    blocks: Array<Extract<ImportedNewsBlock, { blockType: 'image' }>>
}> {
    const zip = await JSZip.loadAsync(buffer)
    const slideFiles = Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
        .sort((a, b) => {
            const numA = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0)
            const numB = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0)
            return numA - numB
        })
        .slice(0, 60)

    let slideCx = 12192000
    let slideCy = 6858000
    const presFile = zip.files['ppt/presentation.xml']
    if (presFile) {
        const presXml = await presFile.async('string')
        const $p = cheerio.load(presXml, { xmlMode: true })
        const sldSz = $p('p\\:sldSz, sldSz').first()
        const cx = Number(sldSz.attr('cx'))
        const cy = Number(sldSz.attr('cy'))
        if (Number.isFinite(cx) && cx > 0 && Number.isFinite(cy) && cy > 0) {
            slideCx = cx
            slideCy = cy
        }
    }

    let firstSlideTitle = ''
    if (slideFiles[0]) {
        const xml0 = await zip.files[slideFiles[0]].async('string')
        const $0 = cheerio.load(xml0, { xmlMode: true })
        $0('a\\:p, p').each((_, pEl) => {
            if (firstSlideTitle) return
            const runs: string[] = []
            $0(pEl)
                .find('a\\:t, t')
                .each((__, tEl) => {
                    const txt = $0(tEl).text()
                    if (txt) runs.push(txt)
                })
            const line = runs.join('').replace(/\s+/g, ' ').trim()
            if (line) firstSlideTitle = line
        })
    }

    // Tier 1: PowerPoint COM (Windows) -> Tier 2: LibreOffice + pdftoppm (Linux/macOS/Windows)
    const renderedPngs =
        (await renderPptxViaPowerPointCom(buffer)) ?? (await renderPptxViaLibreOffice(buffer))

    if (renderedPngs && renderedPngs.length > 0) {
        const blocks: Array<Extract<ImportedNewsBlock, { blockType: 'image' }>> = []
        for (let i = 0; i < renderedPngs.length; i++) {
            const idx = i + 1
            const uploaded = await uploadBufferToMedia(payload, {
                buffer: renderedPngs[i],
                filename: `${baseName}-slide-${String(idx).padStart(2, '0')}.png`,
                mimeType: 'image/png',
                alt: `${baseName} — Слайд ${idx}`,
            })
            blocks.push({
                blockType: 'image',
                media: uploaded.id,
                previewUrl: uploaded.url,
                caption: `Слайд ${idx}`,
            })
        }

        return {
            suggestedTitle: firstSlideTitle || baseName,
            blocks,
        }
    }

    // Tier 3: Per-slide z-order XML compositor for visual slides, fallback SVG for pure text slides
    const total = slideFiles.length
    const blocks: Array<Extract<ImportedNewsBlock, { blockType: 'image' }>> = []

    for (let i = 0; i < slideFiles.length; i++) {
        const slideIndex = i + 1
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

        let pngBuf = await renderVisualSlideFromXml({
            zip,
            slidePath,
            $,
            slideCx,
            slideCy,
            paragraphs,
        })

        if (!pngBuf) {
            const embeddedImages: Buffer[] = []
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
                    if (type.includes('/image') && target) targets.push(target)
                })
                for (const target of targets) {
                    const normalized = path.posix.normalize(path.posix.join('ppt/slides', target))
                    const imgEntry = zip.files[normalized]
                    if (imgEntry) {
                        const ext = path.posix.extname(normalized).toLowerCase()
                        if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) {
                            embeddedImages.push(await imgEntry.async('nodebuffer'))
                        }
                    }
                }
            }

            pngBuf = await renderSlideToPng({
                slideIndex,
                totalSlides: total,
                title: paragraphs[0] || `Слайд ${slideIndex}`,
                bullets: paragraphs.length > 1 ? paragraphs.slice(1) : [],
                embeddedImages,
            })
        }

        const uploaded = await uploadBufferToMedia(payload, {
            buffer: pngBuf,
            filename: `${baseName}-slide-${String(slideIndex).padStart(2, '0')}.png`,
            mimeType: 'image/png',
            alt: `${baseName} — Слайд ${slideIndex}`,
        })
        blocks.push({
            blockType: 'image',
            media: uploaded.id,
            previewUrl: uploaded.url,
            caption: `Слайд ${slideIndex}`,
        })
    }

    return {
        suggestedTitle: firstSlideTitle || baseName,
        blocks,
    }
}
