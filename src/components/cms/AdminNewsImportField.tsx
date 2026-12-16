'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useDocumentInfo, useForm } from '@payloadcms/ui'

function normalizeMediaId(val: unknown): number | undefined {
    if (val == null) return undefined
    if (typeof val === 'object' && 'id' in val) {
        const n = Number((val as { id?: unknown }).id)
        return Number.isFinite(n) && n > 0 ? n : undefined
    }
    const n = Number(val)
    return Number.isFinite(n) && n > 0 ? n : undefined
}

function normalizeExistingBlocks(rawBlocks: unknown): Array<Record<string, unknown>> {
    if (!Array.isArray(rawBlocks)) return []
    return rawBlocks
        .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
        .map((block) => {
            if (block.blockType === 'image') {
                const mediaId = normalizeMediaId(block.media)
                return {
                    ...block,
                    ...(mediaId ? { media: mediaId } : {}),
                }
            }
            if (block.blockType === 'gallery' && Array.isArray(block.images)) {
                return {
                    ...block,
                    images: block.images.map((im) => {
                        if (!im || typeof im !== 'object') return im
                        const rec = im as Record<string, unknown>
                        const mediaId = normalizeMediaId(rec.media)
                        return {
                            ...rec,
                            ...(mediaId ? { media: mediaId } : {}),
                        }
                    }),
                }
            }
            return block
        })
}

const TRASH_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>'

function createTrashButton(title: string): HTMLButtonElement {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.title = title
    btn.setAttribute('aria-label', title)
    btn.innerHTML = TRASH_SVG
    Object.assign(btn.style, {
        position: 'relative',
        zIndex: '2',
        pointerEvents: 'auto',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '28px',
        height: '28px',
        borderRadius: '6px',
        border: 'none',
        background: 'transparent',
        color: '#9ca3af',
        cursor: 'pointer',
        padding: '0',
        flexShrink: '0',
        transition: 'background-color 150ms ease, color 150ms ease',
    })
    btn.addEventListener('mouseenter', () => {
        btn.style.backgroundColor = 'rgba(239, 68, 68, 0.14)'
        btn.style.color = '#ef4444'
    })
    btn.addEventListener('mouseleave', () => {
        btn.style.backgroundColor = 'transparent'
        btn.style.color = '#9ca3af'
    })
    return btn
}

export function AdminNewsImportField() {
    const { getData, removeFieldRow } = useForm()
    const { id } = useDocumentInfo()

    const removeFieldRowRef = useRef(removeFieldRow)
    removeFieldRowRef.current = removeFieldRow

    useEffect(() => {
        const injectTrashButtons = () => {
            const rowNodes = document.querySelectorAll<HTMLElement>('div[id^="content-row-"]')

            rowNodes.forEach((rowEl) => {
                const actionsWrap = rowEl.querySelector<HTMLElement>(
                    ':scope > .collapsible > .collapsible__toggle-wrap > .collapsible__actions-wrap',
                )
                if (!actionsWrap) return
                if (actionsWrap.querySelector('[data-quick-delete="true"]')) return

                const btn = createTrashButton('Видалити блок')
                btn.setAttribute('data-quick-delete', 'true')
                btn.addEventListener('click', (e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    const match = rowEl.id.match(/^content-row-(\d+)$/)
                    if (!match) return
                    const rowIndex = Number(match[1])
                    if (Number.isFinite(rowIndex)) {
                        removeFieldRowRef.current({ path: 'content', rowIndex })
                    }
                })

                const actionsEl = actionsWrap.querySelector(':scope > .collapsible__actions')
                if (actionsEl) {
                    actionsWrap.insertBefore(btn, actionsEl)
                } else {
                    actionsWrap.prepend(btn)
                }
            })
        }

        injectTrashButtons()

        const observer = new MutationObserver(() => {
            injectTrashButtons()
        })
        observer.observe(document.body, { childList: true, subtree: true })

        return () => observer.disconnect()
    }, [])

    const docxInputRef = useRef<HTMLInputElement>(null)
    const pdfInputRef = useRef<HTMLInputElement>(null)
    const pptxInputRef = useRef<HTMLInputElement>(null)

    const [importingKind, setImportingKind] = useState<'docx' | 'pdf' | 'pptx' | null>(null)
    const [error, setError] = useState<string | null>(null)

    const handleFileImport = async (file: File, kind: 'docx' | 'pdf' | 'pptx') => {
        setError(null)
        setImportingKind(kind)

        try {
            const importForm = new FormData()
            importForm.append('file', file)

            const importRes = await fetch('/api/page-builder/news-import', {
                method: 'POST',
                body: importForm,
                credentials: 'include',
            })

            const imported = (await importRes.json()) as {
                error?: string
                suggestedTitle?: string
                suggestedExcerpt?: string
                blocks?: Array<Record<string, unknown>>
            }

            if (!importRes.ok) {
                throw new Error(imported.error || 'Не вдалося імпортувати файл')
            }

            const formData = (getData?.() ?? {}) as Record<string, unknown>
            const existingBlocks = normalizeExistingBlocks(formData.content)
            const importedBlocks = Array.isArray(imported.blocks) ? imported.blocks : []
            const mergedContent = [...existingBlocks, ...importedBlocks]

            const title =
                String(formData.title ?? '').trim() ||
                String(imported.suggestedTitle ?? '').trim() ||
                file.name.replace(/\.[^.]+$/, '').trim() ||
                'Нова новина'

            const slug = String(formData.slug ?? '').trim()
            const excerpt =
                String(formData.excerpt ?? '').trim() ||
                String(imported.suggestedExcerpt ?? '').trim()

            const tags = Array.isArray(formData.tags)
                ? formData.tags
                      .map((t) =>
                          typeof t === 'string'
                              ? t.trim()
                              : String((t as { tag?: unknown })?.tag ?? '').trim(),
                      )
                      .filter(Boolean)
                : []

            const publishedAt = formData.publishedAt
                ? String(formData.publishedAt)
                : new Date().toISOString()

            const coverImage = formData.coverImage ?? undefined

            const saveRes = await fetch('/api/page-builder/news-manage', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    ...(id ? { id } : {}),
                    title,
                    slug,
                    excerpt,
                    tags,
                    publishedAt,
                    coverImage,
                    content: mergedContent,
                    publish: id ? formData._status === 'published' : false,
                }),
            })

            const saved = (await saveRes.json()) as {
                error?: string
                item?: { id?: number | string }
            }

            if (!saveRes.ok) {
                throw new Error(saved.error || 'Не вдалося зберегти імпортований контент')
            }

            const savedId = saved?.item?.id ?? id
            if (!savedId) {
                throw new Error('Не отримано ID збереженої новини')
            }

            if (id && String(savedId) === String(id)) {
                window.location.reload()
            } else {
                window.location.assign(`/admin/collections/news/${savedId}`)
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Помилка під час імпорту файлу')
            setImportingKind(null)
        }
    }

    const onInputChange =
        (kind: 'docx' | 'pdf' | 'pptx') => (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) {
                void handleFileImport(file, kind)
            }
        }

    const isBusy = importingKind !== null

    return (
        <div
            style={{
                background: 'var(--theme-elevation-50)',
                border: '1px solid var(--theme-elevation-200)',
                borderRadius: '10px',
                padding: '16px 18px',
                marginBottom: '20px',
                color: 'var(--theme-text)',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    marginBottom: '12px',
                }}
            >
                <div style={{ fontSize: '15px', fontWeight: 600 }}>
                    Швидкий імпорт із файлу
                </div>
                <div
                    style={{
                        fontSize: '13px',
                        color: 'var(--theme-elevation-700)',
                        lineHeight: 1.45,
                    }}
                >
                    Word та PDF розпізнають текст і зображення у блоки контенту для подальшого
                    редагування, а презентація PowerPoint перетворює слайди в окремі зображення
                    (по одному блоку на слайд).
                </div>
            </div>

            <input
                ref={docxInputRef}
                type="file"
                accept=".docx"
                style={{ display: 'none' }}
                onChange={onInputChange('docx')}
            />
            <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf"
                style={{ display: 'none' }}
                onChange={onInputChange('pdf')}
            />
            <input
                ref={pptxInputRef}
                type="file"
                accept=".pptx"
                style={{ display: 'none' }}
                onChange={onInputChange('pptx')}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => docxInputRef.current?.click()}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 14px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontWeight: 600,
                        fontSize: '13px',
                        cursor: isBusy ? 'not-allowed' : 'pointer',
                        opacity: isBusy && importingKind !== 'docx' ? 0.6 : 1,
                    }}
                >
                    <span>
                        {importingKind === 'docx'
                            ? 'Обробка Word...'
                            : '📄 Імпорт з Word (.docx)'}
                    </span>
                </button>

                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => pdfInputRef.current?.click()}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 14px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#dc2626',
                        color: '#ffffff',
                        fontWeight: 600,
                        fontSize: '13px',
                        cursor: isBusy ? 'not-allowed' : 'pointer',
                        opacity: isBusy && importingKind !== 'pdf' ? 0.6 : 1,
                    }}
                >
                    <span>
                        {importingKind === 'pdf'
                            ? 'Обробка PDF...'
                            : '📑 Імпорт з PDF (.pdf)'}
                    </span>
                </button>

                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => pptxInputRef.current?.click()}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 14px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#d97706',
                        color: '#ffffff',
                        fontWeight: 600,
                        fontSize: '13px',
                        cursor: isBusy ? 'not-allowed' : 'pointer',
                        opacity: isBusy && importingKind !== 'pptx' ? 0.6 : 1,
                    }}
                >
                    <span>
                        {importingKind === 'pptx'
                            ? 'Конвертація слайдів...'
                            : '📊 Презентація (.pptx) → картинки'}
                    </span>
                </button>

                {isBusy && (
                    <span
                        style={{
                            fontSize: '13px',
                            color: 'var(--theme-elevation-700)',
                            fontWeight: 500,
                        }}
                    >
                        Обробка та імпорт файлу...
                    </span>
                )}
            </div>

            {error && (
                <div
                    style={{
                        marginTop: '12px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: 'rgba(220, 38, 38, 0.12)',
                        border: '1px solid rgba(220, 38, 38, 0.35)',
                        color: '#ef4444',
                        fontSize: '13px',
                        fontWeight: 500,
                    }}
                >
                    {error}
                </div>
            )}
        </div>
    )
}

export default AdminNewsImportField
