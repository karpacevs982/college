import { NextRequest, NextResponse } from 'next/server'
import { getPayload, type Payload } from 'payload'
import config from '@payload-config'

import {
    mapPayloadNewsToEditable,
    type EditableNewsBlock,
} from '@/lib/news-editor-types'
import { invalidateServerCache } from '@/lib/server-cache'
import {
    normalizeInternalHref,
    normalizeLinksInJsonString,
} from '@/lib/normalize-internal-href'

export const dynamic = 'force-dynamic'

const CYR_TO_LAT: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z',
    и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
    р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
    ь: '', ю: 'yu', я: 'ya', ы: 'y', э: 'e', ё: 'yo', ъ: '',
}

function slugifyNews(raw: string): string {
    const lower = raw.toLowerCase().trim()
    let translit = ''
    for (const ch of lower) {
        translit += ch in CYR_TO_LAT ? CYR_TO_LAT[ch] : ch
    }
    return translit
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
}

async function ensureUniqueSlug(
    payload: Payload,
    base: string,
    excludeId?: number | string,
): Promise<string> {
    const clean = slugifyNews(base) || `news-${Date.now()}`
    let candidate = clean
    let counter = 2

    while (true) {
        const res = await payload.find({
            collection: 'news',
            where: { slug: { equals: candidate } },
            limit: 1,
            draft: true,
            depth: 0,
        })
        const conflict = res.docs[0] as { id?: number | string } | undefined
        if (!conflict || (excludeId != null && String(conflict.id) === String(excludeId))) {
            return candidate
        }
        candidate = `${clean}-${counter}`
        counter += 1
    }
}

function sanitizeContentBlocks(
    rawBlocks: unknown,
    extraHosts?: Array<string | null | undefined>,
): Array<Record<string, unknown>> {
    if (!Array.isArray(rawBlocks)) return []
    const out: Array<Record<string, unknown>> = []

    for (const raw of rawBlocks) {
        if (!raw || typeof raw !== 'object') continue
        const b = raw as EditableNewsBlock

        if (b.blockType === 'heading') {
            const text = String(b.text ?? '').trim()
            if (!text) continue
            out.push({
                blockType: 'heading',
                level: b.level === 'h3' || b.level === 'h4' ? b.level : 'h2',
                text,
            })
        } else if (b.blockType === 'paragraph') {
            const sideRaw = (b as { sideActionsData?: string | null }).sideActionsData
            out.push({
                blockType: 'paragraph',
                content: b.content,
                ...(typeof sideRaw === 'string' && sideRaw.trim()
                    ? { sideActionsData: normalizeLinksInJsonString(sideRaw, extraHosts) }
                    : {}),
            })
        } else if (b.blockType === 'image') {
            const numId = b.media != null && Number.isFinite(Number(b.media)) ? Number(b.media) : undefined
            const rawExt = String(b.externalUrl ?? '').trim() || (!numId ? String(b.previewUrl ?? '').trim() : '')
            const extUrl = normalizeInternalHref(rawExt, extraHosts)
            if (!numId && !extUrl) continue
            out.push({
                blockType: 'image',
                ...(numId ? { media: numId } : {}),
                ...(extUrl ? { externalUrl: extUrl } : {}),
                ...(b.caption ? { caption: String(b.caption).trim() } : {}),
            })
        } else if (b.blockType === 'gallery') {
            const imgs = (Array.isArray(b.images) ? b.images : [])
                .map((im) => {
                    const numId =
                        im.media != null && Number.isFinite(Number(im.media))
                            ? Number(im.media)
                            : undefined
                    const rawExt =
                        String(im.externalUrl ?? '').trim() ||
                        (!numId ? String(im.previewUrl ?? '').trim() : '')
                    const extUrl = normalizeInternalHref(rawExt, extraHosts)
                    if (!numId && !extUrl) return null
                    return {
                        ...(numId ? { media: numId } : {}),
                        ...(extUrl ? { externalUrl: extUrl } : {}),
                        ...(im.caption ? { caption: String(im.caption).trim() } : {}),
                    }
                })
                .filter((x): x is NonNullable<typeof x> => x !== null)
            if (imgs.length === 0) continue
            out.push({
                blockType: 'gallery',
                images: imgs,
            })
        } else if (b.blockType === 'youtube') {
            const url = String(b.url ?? '').trim()
            if (!url) continue
            out.push({
                blockType: 'youtube',
                url,
                ...(b.caption ? { caption: String(b.caption).trim() } : {}),
            })
        } else if (b.blockType === 'linkList') {
            const links = (Array.isArray(b.links) ? b.links : [])
                .map((l) => ({
                    label: String(l.label ?? '').trim(),
                    href: normalizeInternalHref(String(l.href ?? ''), extraHosts),
                }))
                .filter((l) => l.label && l.href)
            if (links.length === 0) continue
            out.push({
                blockType: 'linkList',
                ...(b.title ? { title: String(b.title).trim() } : {}),
                links,
            })
        } else if (b.blockType === 'buttonGroup') {
            const buttons = (Array.isArray(b.buttons) ? b.buttons : [])
                .map((btn) => ({
                    label: String(btn.label ?? '').trim(),
                    href: normalizeInternalHref(String(btn.href ?? ''), extraHosts),
                    color: btn.color ? String(btn.color) : 'blue',
                    variant: btn.variant === 'outline' ? 'outline' : 'solid',
                }))
                .filter((btn) => btn.label && btn.href)
            if (buttons.length === 0) continue
            out.push({
                blockType: 'buttonGroup',
                align: b.align === 'left' || b.align === 'right' ? b.align : 'center',
                buttons,
            })
        } else if (b.blockType === 'dataTable') {
            const rawTable = b.tableData ?? { headers: [], colWidths: [], rows: [] }
            const headers = Array.isArray(rawTable.headers)
                ? rawTable.headers.map((h) => String(h ?? ''))
                : []
            const colCount = Math.max(headers.length, 1)
            const colWidths = Array.from({ length: colCount }, (_, ci) =>
                Array.isArray(rawTable.colWidths) ? String(rawTable.colWidths[ci] ?? '') : '',
            )
            const rows = Array.isArray(rawTable.rows)
                ? rawTable.rows.map((r) =>
                      Array.from({ length: colCount }, (_, ci) =>
                          Array.isArray(r) ? String(r[ci] ?? '') : '',
                      ),
                  )
                : []
            if (headers.length === 0 && rows.length === 0) continue
            out.push({
                blockType: 'dataTable',
                ...(b.title ? { title: String(b.title).trim() } : {}),
                ...(b.description ? { description: String(b.description).trim() } : {}),
                headerColor: b.headerColor ? String(b.headerColor) : 'blue',
                splitMultilineCells: b.splitMultilineCells !== false,
                tableData: {
                    headers,
                    colWidths,
                    rows,
                },
            })
        }
    }

    return out
}

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const idParam = req.nextUrl.searchParams.get('id')
        if (idParam) {
            const doc = await payload.findByID({
                collection: 'news',
                id: Number(idParam),
                depth: 2,
                draft: true,
            })
            return NextResponse.json({
                item: mapPayloadNewsToEditable(doc as unknown as Record<string, unknown>),
            })
        }

        const res = await payload.find({
            collection: 'news',
            sort: '-publishedAt',
            limit: 100,
            depth: 2,
            draft: true,
        })

        return NextResponse.json({
            items: (res.docs as unknown as Record<string, unknown>[]).map(mapPayloadNewsToEditable),
        })
    } catch (err) {
        console.error('[GET /api/page-builder/news-manage]', err)
        return NextResponse.json({ error: 'Помилка завантаження новин' }, { status: 500 })
    }
}

export async function POST(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const body = (await req.json()) as Record<string, unknown>
        const title = String(body.title ?? '').trim()
        if (!title) {
            return NextResponse.json({ error: 'Введіть заголовок новини' }, { status: 400 })
        }

        const publish = body.publish !== false
        const slug = await ensureUniqueSlug(payload, String(body.slug ?? '').trim() || title)
        const tags = Array.isArray(body.tags)
            ? body.tags.map((t) => String(t).trim()).filter(Boolean).map((tag) => ({ tag }))
            : []

        const coverRaw = body.coverImage as { id?: number | string } | number | string | null | undefined
        const coverId =
            coverRaw && typeof coverRaw === 'object'
                ? Number(coverRaw.id)
                : coverRaw != null
                  ? Number(coverRaw)
                  : undefined

        const created = await payload.create({
            collection: 'news',
            data: {
                title,
                slug,
                excerpt: String(body.excerpt ?? '').trim(),
                tags,
                duplicateToLibrary: tags.some((t) => /^(library|бібліотека|библиотека)$/i.test(t.tag)),
                publishedAt: body.publishedAt ? String(body.publishedAt) : new Date().toISOString(),
                ...(coverId && Number.isFinite(coverId) ? { coverImage: coverId } : {}),
                content: sanitizeContentBlocks(body.content, [
                    req.headers.get('host'),
                    req.headers.get('x-forwarded-host'),
                ]),
                _status: publish ? 'published' : 'draft',
            },
            draft: !publish,
        })

        const fullDoc = await payload.findByID({
            collection: 'news',
            id: created.id,
            depth: 2,
            draft: true,
        })

        invalidateServerCache('page:')
        return NextResponse.json({
            ok: true,
            item: mapPayloadNewsToEditable(fullDoc as unknown as Record<string, unknown>),
        })
    } catch (err) {
        console.error('[POST /api/page-builder/news-manage]', err)
        return NextResponse.json({ error: 'Не вдалося створити новину' }, { status: 500 })
    }
}

export async function PUT(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const body = (await req.json()) as Record<string, unknown>
        const id = Number(body.id)
        if (!Number.isFinite(id) || id <= 0) {
            return NextResponse.json({ error: 'Невірний ID новини' }, { status: 400 })
        }

        const title = String(body.title ?? '').trim()
        if (!title) {
            return NextResponse.json({ error: 'Введіть заголовок новини' }, { status: 400 })
        }

        const publish = body.publish !== false
        const slug = await ensureUniqueSlug(payload, String(body.slug ?? '').trim() || title, id)
        const tags = Array.isArray(body.tags)
            ? body.tags.map((t) => String(t).trim()).filter(Boolean).map((tag) => ({ tag }))
            : []

        const coverRaw = body.coverImage as { id?: number | string } | number | string | null | undefined
        const coverId =
            coverRaw && typeof coverRaw === 'object'
                ? Number(coverRaw.id)
                : coverRaw != null
                  ? Number(coverRaw)
                  : null

        await payload.update({
            collection: 'news',
            id,
            data: {
                title,
                slug,
                excerpt: String(body.excerpt ?? '').trim(),
                tags,
                duplicateToLibrary: tags.some((t) => /^(library|бібліотека|библиотека)$/i.test(t.tag)),
                publishedAt: body.publishedAt ? String(body.publishedAt) : new Date().toISOString(),
                coverImage: coverId && Number.isFinite(coverId) ? coverId : null,
                content: sanitizeContentBlocks(body.content, [
                    req.headers.get('host'),
                    req.headers.get('x-forwarded-host'),
                ]),
                _status: publish ? 'published' : 'draft',
            },
            draft: !publish,
        })

        const fullDoc = await payload.findByID({
            collection: 'news',
            id,
            depth: 2,
            draft: true,
        })

        invalidateServerCache('page:')
        return NextResponse.json({
            ok: true,
            item: mapPayloadNewsToEditable(fullDoc as unknown as Record<string, unknown>),
        })
    } catch (err) {
        console.error('[PUT /api/page-builder/news-manage]', err)
        return NextResponse.json({ error: 'Не вдалося зберегти новину' }, { status: 500 })
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        let rawId: unknown = req.nextUrl.searchParams.get('id')
        if (!rawId) {
            try {
                const body = (await req.json()) as { id?: unknown }
                rawId = body.id
            } catch {
                // ignore
            }
        }
        const id = Number(rawId)
        if (!Number.isFinite(id) || id <= 0) {
            return NextResponse.json({ error: 'Невірний ID новини' }, { status: 400 })
        }

        await payload.delete({ collection: 'news', id })
        invalidateServerCache('page:')
        return NextResponse.json({ ok: true })
    } catch (err) {
        console.error('[DELETE /api/page-builder/news-manage]', err)
        return NextResponse.json({ error: 'Не вдалося видалити новину' }, { status: 500 })
    }
}
