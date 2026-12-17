export type EditableNewsMedia = {
    id: number | string
    url: string
}

export type EditableNewsBlock =
    | { blockType: 'heading'; level: 'h2' | 'h3' | 'h4'; text: string }
    | { blockType: 'paragraph'; content: unknown }
    | {
          blockType: 'image'
          media?: number | string | null
          previewUrl?: string
          externalUrl?: string
          caption?: string
      }
    | {
          blockType: 'gallery'
          images: Array<{
              media?: number | string | null
              previewUrl?: string
              externalUrl?: string
              caption?: string
          }>
      }
    | { blockType: 'youtube'; url: string; caption?: string }
    | {
          blockType: 'linkList'
          title?: string
          links: Array<{ label: string; href: string }>
      }
    | {
          blockType: 'buttonGroup'
          align?: 'left' | 'center' | 'right'
          buttons: Array<{
              label: string
              href: string
              color?: string
              variant?: 'solid' | 'outline'
          }>
      }
    | {
          blockType: 'dataTable'
          title?: string
          description?: string
          headerColor?: string
          splitMultilineCells?: boolean
          tableData: {
              headers: string[]
              colWidths?: string[]
              rows: string[][]
          }
      }

export type EditableNewsItem = {
    id: number | string
    title: string
    slug: string
    excerpt: string
    tags: string[]
    publishedAt: string
    status: 'draft' | 'published'
    coverImage: EditableNewsMedia | null
    content: EditableNewsBlock[]
}

export function resolveMediaRef(raw: unknown): {
    id: number | string | null
    previewUrl: string
} {
    if (raw == null) return { id: null, previewUrl: '' }
    if (typeof raw === 'number' || typeof raw === 'string') {
        return { id: raw, previewUrl: '' }
    }
    if (typeof raw === 'object') {
        const obj = raw as {
            id?: number | string
            url?: string
            filename?: string
            sizes?: { card?: { url?: string }; thumbnail?: { url?: string } }
        }
        const previewUrl =
            obj.sizes?.card?.url ||
            obj.url ||
            (obj.filename ? `/api/payload/media/file/${encodeURIComponent(obj.filename)}` : '')
        return {
            id: obj.id ?? null,
            previewUrl,
        }
    }
    return { id: null, previewUrl: '' }
}

export function mapPayloadNewsToEditable(doc: Record<string, unknown>): EditableNewsItem {
    const coverRef = resolveMediaRef(doc.coverImage)
    const coverImage =
        coverRef.id != null ? { id: coverRef.id, url: coverRef.previewUrl } : null

    const rawTags = Array.isArray(doc.tags) ? doc.tags : []
    const tags = rawTags
        .map((t) => {
            if (typeof t === 'string') return t
            if (t && typeof t === 'object' && 'tag' in t) {
                return String((t as { tag?: unknown }).tag ?? '')
            }
            return ''
        })
        .filter(Boolean)

    const rawBlocks = Array.isArray(doc.content) ? doc.content : []
    const content: EditableNewsBlock[] = []

    for (const raw of rawBlocks) {
        if (!raw || typeof raw !== 'object') continue
        const b = raw as Record<string, unknown>
        const bt = String(b.blockType ?? '')

        if (bt === 'heading') {
            const lvl = b.level === 'h3' || b.level === 'h4' ? b.level : 'h2'
            content.push({
                blockType: 'heading',
                level: lvl,
                text: String(b.text ?? ''),
            })
        } else if (bt === 'paragraph') {
            content.push({
                blockType: 'paragraph',
                content: b.content,
            })
        } else if (bt === 'image') {
            const ref = resolveMediaRef(b.media)
            content.push({
                blockType: 'image',
                media: ref.id,
                previewUrl: ref.previewUrl || String(b.externalUrl ?? ''),
                externalUrl: b.externalUrl ? String(b.externalUrl) : '',
                caption: b.caption ? String(b.caption) : '',
            })
        } else if (bt === 'gallery') {
            const imgs = Array.isArray(b.images) ? b.images : []
            content.push({
                blockType: 'gallery',
                images: imgs.map((im) => {
                    const obj = (im ?? {}) as Record<string, unknown>
                    const ref = resolveMediaRef(obj.media)
                    return {
                        media: ref.id,
                        previewUrl: ref.previewUrl || String(obj.externalUrl ?? ''),
                        externalUrl: obj.externalUrl ? String(obj.externalUrl) : '',
                        caption: obj.caption ? String(obj.caption) : '',
                    }
                }),
            })
        } else if (bt === 'youtube') {
            content.push({
                blockType: 'youtube',
                url: String(b.url ?? ''),
                caption: b.caption ? String(b.caption) : '',
            })
        } else if (bt === 'linkList') {
            const links = Array.isArray(b.links) ? b.links : []
            content.push({
                blockType: 'linkList',
                title: b.title ? String(b.title) : '',
                links: links.map((l) => {
                    const obj = (l ?? {}) as Record<string, unknown>
                    return {
                        label: String(obj.label ?? ''),
                        href: String(obj.href ?? ''),
                    }
                }),
            })
        } else if (bt === 'buttonGroup') {
            const btns = Array.isArray(b.buttons) ? b.buttons : []
            content.push({
                blockType: 'buttonGroup',
                align: b.align === 'left' || b.align === 'right' ? b.align : 'center',
                buttons: btns.map((btn) => {
                    const obj = (btn ?? {}) as Record<string, unknown>
                    return {
                        label: String(obj.label ?? ''),
                        href: String(obj.href ?? ''),
                        color: obj.color ? String(obj.color) : 'blue',
                        variant: obj.variant === 'outline' ? 'outline' : 'solid',
                    }
                }),
            })
        } else if (bt === 'dataTable') {
            const rawTable = (b.tableData && typeof b.tableData === 'object' ? b.tableData : {}) as {
                headers?: unknown
                colWidths?: unknown
                rows?: unknown
            }
            const headers = Array.isArray(rawTable.headers)
                ? rawTable.headers.map((h) => String(h ?? ''))
                : ['№', 'Назва', 'Опис']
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
            content.push({
                blockType: 'dataTable',
                title: b.title ? String(b.title) : '',
                description: b.description ? String(b.description) : '',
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

    return {
        id: Number(doc.id ?? 0),
        title: String(doc.title ?? ''),
        slug: String(doc.slug ?? ''),
        excerpt: String(doc.excerpt ?? ''),
        tags,
        publishedAt: doc.publishedAt ? String(doc.publishedAt) : new Date().toISOString(),
        status: doc._status === 'published' ? 'published' : 'draft',
        coverImage,
        content,
    }
}
