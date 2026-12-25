'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    Check,
    ExternalLink,
    FileText,
    Heading2,
    Image as ImageIcon,
    Images,
    Link2,
    Loader2,
    LogOut,
    Newspaper,
    Pencil,
    Plus,
    Presentation,
    Rocket,
    Save,
    Table,
    Trash2,
    Upload,
    Youtube,
} from 'lucide-react'

import { COLOR_OPTIONS } from '@/blocks/shared-options'
import {
    lexicalToPlainText,
    plainTextToLexical,
} from '@/components/cms/visual-builder/block-templates'
import { RichTextMiniEditor } from '@/components/cms/visual-builder/RichTextMiniEditor'
import {
    PdfPickerModal,
    type PickedDocument,
} from '@/components/cms/visual-builder/PdfPickerModal'
import type {
    EditableNewsBlock,
    EditableNewsItem,
    EditableNewsMedia,
} from '@/lib/news-editor-types'

function createEmptyNews(): EditableNewsItem {
    return {
        id: 0,
        title: '',
        slug: '',
        excerpt: '',
        tags: [],
        publishedAt: new Date().toISOString(),
        status: 'draft',
        coverImage: null,
        content: [
            {
                blockType: 'paragraph',
                content: plainTextToLexical('Введіть текст новини або імпортуйте його з Word (.docx) чи PDF вище...'),
            },
        ],
    }
}

function toDateInputValue(iso: string): string {
    try {
        const d = new Date(iso)
        if (Number.isNaN(d.getTime())) return ''
        return d.toISOString().slice(0, 10)
    } catch {
        return ''
    }
}

export function NewsVisualEditor({
    initialNews,
    initialEditId = null,
    returnHref = '/news',
}: {
    initialNews: EditableNewsItem[]
    initialEditId?: number | string | null
    returnHref?: string
}) {
    const router = useRouter()
    const [newsList, setNewsList] = useState<EditableNewsItem[]>(initialNews)
    const [editing, setEditing] = useState<EditableNewsItem | null>(() => {
        if (initialEditId == null) return null
        const found = initialNews.find((n) => String(n.id) === String(initialEditId))
        return found ? structuredClone(found) : null
    })
    const [tagsInput, setTagsInput] = useState(() =>
        editing ? editing.tags.join(', ') : '',
    )
    const [saving, setSaving] = useState<'draft' | 'publish' | null>(null)
    const [importingLabel, setImportingLabel] = useState<string | null>(null)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [toast, setToast] = useState<string | null>(null)
    const [pdfTarget, setPdfTarget] = useState<((doc: PickedDocument) => void) | null>(null)

    const docxInputRef = useRef<HTMLInputElement>(null)
    const pdfInputRef = useRef<HTMLInputElement>(null)
    const pptxInputRef = useRef<HTMLInputElement>(null)
    const coverInputRef = useRef<HTMLInputElement>(null)
    const extraImageUploadRef = useRef<{
        input: HTMLInputElement | null
        onUploaded?: (media: EditableNewsMedia) => void
    }>({ input: null })

    const showToast = (msg: string) => {
        setToast(msg)
        setTimeout(() => {
            setToast((prev) => (prev === msg ? null : prev))
        }, 3200)
    }

    const openEditor = (item: EditableNewsItem) => {
        const clone = structuredClone(item)
        setEditing(clone)
        setTagsInput(clone.tags.join(', '))
        setErrorMsg(null)
    }

    const openNew = () => {
        const fresh = createEmptyNews()
        setEditing(fresh)
        setTagsInput('')
        setErrorMsg(null)
    }

    const updateBlock = (idx: number, nextBlock: EditableNewsBlock) => {
        if (!editing) return
        const next = [...editing.content]
        next[idx] = nextBlock
        setEditing({ ...editing, content: next })
    }

    const moveBlock = (idx: number, dir: -1 | 1) => {
        if (!editing) return
        const target = idx + dir
        if (target < 0 || target >= editing.content.length) return
        const next = [...editing.content]
        ;[next[idx], next[target]] = [next[target], next[idx]]
        setEditing({ ...editing, content: next })
    }

    const removeBlock = (idx: number) => {
        if (!editing) return
        setEditing({
            ...editing,
            content: editing.content.filter((_, i) => i !== idx),
        })
    }

    const addBlock = (block: EditableNewsBlock) => {
        if (!editing) return
        setEditing({
            ...editing,
            content: [...editing.content, block],
        })
    }

    const handleImportFile = async (
        file: File,
        kindLabel: string,
        mode: 'document' | 'presentation' | 'cover' | 'photo',
        galleryIdx?: number,
    ) => {
        setImportingLabel(kindLabel)
        setErrorMsg(null)
        try {
            const fd = new FormData()
            fd.append('file', file)
            const res = await fetch('/api/page-builder/news-import', {
                method: 'POST',
                credentials: 'include',
                body: fd,
            })
            const data = (await res.json()) as {
                error?: string
                suggestedTitle?: string
                suggestedExcerpt?: string
                blocks?: EditableNewsBlock[]
                media?: EditableNewsMedia
            }
            if (!res.ok) {
                setErrorMsg(data.error || 'Помилка імпорту файлу')
                return
            }

            if (mode === 'cover' && data.media && editing) {
                setEditing({ ...editing, coverImage: data.media })
                showToast('Обкладинку завантажено!')
                return
            }

            if (mode === 'photo' && data.media && extraImageUploadRef.current.onUploaded) {
                extraImageUploadRef.current.onUploaded(data.media)
                showToast('Зображення додано!')
                return
            }

            if (mode === 'presentation' && editing && data.blocks && data.blocks[0]) {
                const importedGallery = data.blocks[0]
                if (importedGallery.blockType === 'gallery') {
                    if (galleryIdx !== undefined && editing.content[galleryIdx]?.blockType === 'gallery') {
                        const existing = editing.content[galleryIdx] as Extract<
                            EditableNewsBlock,
                            { blockType: 'gallery' }
                        >
                        updateBlock(galleryIdx, {
                            blockType: 'gallery',
                            images: [...existing.images, ...importedGallery.images],
                        })
                    } else {
                        setEditing({
                            ...editing,
                            title: editing.title.trim() ? editing.title : data.suggestedTitle || '',
                            content: [...editing.content, importedGallery],
                        })
                    }
                    showToast(`Презентацію перетворено на ${importedGallery.images.length} зображень!`)
                }
                return
            }

            if (mode === 'document' && editing && data.blocks) {
                const importedBlocks = data.blocks
                const isOnlyDefault =
                    editing.content.length === 0 ||
                    (editing.content.length === 1 &&
                        editing.content[0].blockType === 'paragraph' &&
                        lexicalToPlainText(editing.content[0].content).includes(
                            'Введіть текст новини або імпортуйте',
                        ))

                const replace =
                    isOnlyDefault ||
                    window.confirm(
                        `Витягнуто ${importedBlocks.length} блоків (текст і фото). Замінити поточний вміст новини? (Скасувати — додати в кінець)`,
                    )

                setEditing({
                    ...editing,
                    title: editing.title.trim() ? editing.title : data.suggestedTitle || '',
                    excerpt: editing.excerpt.trim()
                        ? editing.excerpt
                        : data.suggestedExcerpt || '',
                    content: replace ? importedBlocks : [...editing.content, ...importedBlocks],
                })
                showToast(`Імпортовано ${importedBlocks.length} блоків — тепер їх можна редагувати!`)
            }
        } catch {
            setErrorMsg('Помилка з’єднання із сервером під час імпорту')
        } finally {
            setImportingLabel(null)
        }
    }

    const handleSave = async (publish: boolean) => {
        if (!editing) return
        setErrorMsg(null)
        if (!editing.title.trim()) {
            setErrorMsg('Введіть заголовок новини')
            return
        }

        setSaving(publish ? 'publish' : 'draft')
        try {
            const tags = tagsInput
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)

            const isNew = !editing.id || editing.id === 0
            const res = await fetch('/api/page-builder/news-manage', {
                method: isNew ? 'POST' : 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    ...editing,
                    tags,
                    publish,
                }),
            })
            const data = (await res.json()) as {
                ok?: boolean
                item?: EditableNewsItem
                error?: string
            }
            if (!res.ok || !data.item) {
                setErrorMsg(data.error || 'Не вдалося зберегти новину')
                setSaving(null)
                return
            }

            const saved = data.item
            setEditing(structuredClone(saved))
            setTagsInput(saved.tags.join(', '))
            setNewsList((prev) => {
                const exists = prev.some((n) => String(n.id) === String(saved.id))
                if (exists) {
                    return prev.map((n) => (String(n.id) === String(saved.id) ? saved : n))
                }
                return [saved, ...prev]
            })
            showToast(publish ? 'Новину опубліковано!' : 'Чернетку збережено!')
            router.refresh()
        } catch {
            setErrorMsg('Помилка з’єднання із сервером')
        } finally {
            setSaving(null)
        }
    }

    const handleDelete = async (item: EditableNewsItem) => {
        if (!item.id) {
            setEditing(null)
            return
        }
        if (!window.confirm(`Видалити новину «${item.title}»?`)) return
        try {
            const res = await fetch(`/api/page-builder/news-manage?id=${item.id}`, {
                method: 'DELETE',
                credentials: 'include',
            })
            if (!res.ok) {
                setErrorMsg('Не вдалося видалити новину')
                return
            }
            setNewsList((prev) => prev.filter((n) => String(n.id) !== String(item.id)))
            if (editing && String(editing.id) === String(item.id)) {
                setEditing(null)
            }
            showToast('Новину видалено')
            router.refresh()
        } catch {
            setErrorMsg('Помилка з’єднання із сервером')
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 pb-24 dark:bg-gray-900">
            {/* Приховані інпути для імпорту та фото */}
            <input
                ref={docxInputRef}
                type="file"
                accept=".docx"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handleImportFile(f, 'Розбір Word (.docx)...', 'document')
                    e.target.value = ''
                }}
            />
            <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handleImportFile(f, 'Витяг тексту та фото з PDF...', 'document')
                    e.target.value = ''
                }}
            />
            <input
                ref={pptxInputRef}
                type="file"
                accept=".pptx"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handleImportFile(f, 'Конвертація слайдів у зображення...', 'presentation')
                    e.target.value = ''
                }}
            />
            <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handleImportFile(f, 'Завантаження обкладинки...', 'cover')
                    e.target.value = ''
                }}
            />
            <input
                ref={(el) => {
                    extraImageUploadRef.current.input = el
                }}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handleImportFile(f, 'Завантаження зображення...', 'photo')
                    e.target.value = ''
                }}
            />

            {/* Верхня панель */}
            <div className="sticky top-[72px] z-40 border-b border-slate-800 bg-slate-950/95 px-4 py-3 text-white shadow-lg backdrop-blur-md">
                <div className="container mx-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                        {editing ? (
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                <span>Усі новини</span>
                            </button>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600/20 px-3 py-1 text-xs font-bold text-blue-300 ring-1 ring-blue-500/40">
                                <Newspaper className="h-3.5 w-3.5" />
                                Редактор новин
                            </span>
                        )}

                        {editing && (
                            <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    editing.status === 'published'
                                        ? 'bg-emerald-500/20 text-emerald-300'
                                        : 'bg-amber-500/20 text-amber-300'
                                }`}
                            >
                                {editing.id
                                    ? editing.status === 'published'
                                        ? 'Опубліковано'
                                        : 'Чернетка'
                                    : 'Нова новина'}
                            </span>
                        )}

                        {!editing && (
                            <span className="text-xs text-slate-400">
                                {newsList.length} публікацій
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {editing ? (
                            <>
                                <button
                                    type="button"
                                    disabled={saving !== null}
                                    onClick={() => void handleSave(false)}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                                >
                                    {saving === 'draft' ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Save className="h-3.5 w-3.5" />
                                    )}
                                    <span>Чернетка</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={saving !== null}
                                    onClick={() => void handleSave(true)}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                                >
                                    {saving === 'publish' ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Rocket className="h-3.5 w-3.5" />
                                    )}
                                    <span>Опублікувати</span>
                                </button>
                                {Boolean(editing.id) && (
                                    <a
                                        href={`/news/${editing.id}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                                    >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                        <span>На сайті</span>
                                    </a>
                                )}
                            </>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={openNew}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-4 w-4" />
                                    <span>Нова новина</span>
                                </button>
                                <a
                                    href="/admin/collections/news"
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                                >
                                    <span>Payload</span>
                                </a>
                            </>
                        )}

                        <button
                            type="button"
                            onClick={() => {
                                window.location.href = returnHref
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>Вийти</span>
                        </button>
                    </div>
                </div>
            </div>

            {toast && (
                <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/95 px-4 py-2.5 text-sm font-medium text-emerald-200 shadow-2xl">
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span>{toast}</span>
                </div>
            )}

            {!editing ? (
                /* Список новин для вибору */
                <div className="container mx-auto max-w-6xl px-4 py-8">
                    <div className="mb-6">
                        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                            Керування новинами
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Оберіть новину для редагування або створіть нову (з імпортом Word, PDF чи презентацій).
                        </p>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <button
                            type="button"
                            onClick={openNew}
                            className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-blue-500/50 bg-blue-50/40 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50 dark:bg-blue-950/20"
                        >
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                                <Plus className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="text-sm font-bold text-foreground">
                                    Створити новину
                                </div>
                                <div className="mt-1 text-xs text-muted-foreground">
                                    Вручну або завантажити з Word / PDF / PowerPoint
                                </div>
                            </div>
                        </button>

                        {newsList.map((item) => (
                            <div
                                key={item.id}
                                onClick={() => openEditor(item)}
                                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm transition hover:-translate-y-0.5 hover:border-blue-500/60 hover:shadow-lg"
                            >
                                <div className="relative aspect-video bg-muted">
                                    {item.coverImage?.url ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={item.coverImage.url}
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full items-center justify-center text-muted-foreground/40">
                                            <Newspaper className="h-10 w-10" />
                                        </div>
                                    )}
                                    <span
                                        className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow ${
                                            item.status === 'published'
                                                ? 'bg-emerald-600 text-white'
                                                : 'bg-amber-500 text-slate-950'
                                        }`}
                                    >
                                        {item.status === 'published' ? 'Опубліковано' : 'Чернетка'}
                                    </span>
                                    <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute top-2.5 right-2.5 flex items-center gap-1"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => openEditor(item)}
                                            className="cursor-pointer rounded-lg bg-blue-600 p-1.5 text-white shadow hover:bg-blue-500"
                                            title="Редагувати"
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void handleDelete(item)}
                                            className="cursor-pointer rounded-lg bg-red-600 p-1.5 text-white shadow hover:bg-red-500"
                                            title="Видалити"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex flex-1 flex-col p-4">
                                    <div className="text-xs text-muted-foreground">
                                        {toDateInputValue(item.publishedAt)}
                                    </div>
                                    <h3 className="mt-1 font-semibold leading-snug line-clamp-2 group-hover:text-blue-600">
                                        {item.title}
                                    </h3>
                                    {item.excerpt && (
                                        <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">
                                            {item.excerpt}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                /* Візуальний редактор однієї новини */
                <div className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
                    {errorMsg && (
                        <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
                            {errorMsg}
                        </div>
                    )}

                    {/* Панель швидкого імпорту з Word, PDF та PowerPoint */}
                    <div className="rounded-2xl border border-blue-500/30 bg-card p-5 shadow-sm">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold text-foreground">
                                    Швидке наповнення з файлів
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Word та PDF імпортують текст і фото як редаговані блоки; PowerPoint перетворюється на картинки слайдів
                                </p>
                            </div>
                            {importingLabel && (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600/15 px-3 py-1 text-xs font-semibold text-blue-600 dark:text-sky-300">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    {importingLabel}
                                </span>
                            )}
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-3">
                            <button
                                type="button"
                                disabled={importingLabel !== null}
                                onClick={() => docxInputRef.current?.click()}
                                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-blue-500/40 bg-blue-500/10 px-3.5 py-2.5 text-left text-xs font-semibold text-blue-700 transition hover:bg-blue-600 hover:text-white disabled:opacity-50 dark:text-sky-300"
                            >
                                <FileText className="h-4 w-4 shrink-0" />
                                <span>Імпорт з Word (.docx)</span>
                            </button>
                            <button
                                type="button"
                                disabled={importingLabel !== null}
                                onClick={() => pdfInputRef.current?.click()}
                                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-left text-xs font-semibold text-red-700 transition hover:bg-red-600 hover:text-white disabled:opacity-50 dark:text-red-300"
                            >
                                <FileText className="h-4 w-4 shrink-0" />
                                <span>Імпорт з PDF (.pdf)</span>
                            </button>
                            <button
                                type="button"
                                disabled={importingLabel !== null}
                                onClick={() => pptxInputRef.current?.click()}
                                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-orange-500/40 bg-orange-500/10 px-3.5 py-2.5 text-left text-xs font-semibold text-orange-700 transition hover:bg-orange-600 hover:text-white disabled:opacity-50 dark:text-orange-300"
                            >
                                <Presentation className="h-4 w-4 shrink-0" />
                                <span>Презентація (.pptx) → картинки</span>
                            </button>
                        </div>
                    </div>

                    {/* Основні дані новини */}
                    <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                                Заголовок новини *
                            </label>
                            <input
                                type="text"
                                value={editing.title}
                                onChange={(e) =>
                                    setEditing({ ...editing, title: e.target.value })
                                }
                                placeholder="Введіть заголовок новини..."
                                className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-base font-semibold outline-none focus:border-blue-500"
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                                Короткий опис (для картки в стрічці)
                            </label>
                            <textarea
                                rows={2}
                                value={editing.excerpt}
                                onChange={(e) =>
                                    setEditing({ ...editing, excerpt: e.target.value })
                                }
                                placeholder="1–2 речення анонсу..."
                                className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                                    Дата публікації
                                </label>
                                <input
                                    type="date"
                                    value={toDateInputValue(editing.publishedAt)}
                                    onChange={(e) =>
                                        setEditing({
                                            ...editing,
                                            publishedAt: e.target.value
                                                ? new Date(e.target.value).toISOString()
                                                : new Date().toISOString(),
                                        })
                                    }
                                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                                    Теги (через кому)
                                </label>
                                <input
                                    type="text"
                                    value={tagsInput}
                                    onChange={(e) => setTagsInput(e.target.value)}
                                    placeholder="Події, Авіація, Вступ"
                                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>

                        {(() => {
                            const isLibTag = (t: string) => /^(library|бібліотека|библиотека)$/i.test(t.trim())
                            const parsedTags = tagsInput
                                .split(',')
                                .map((t) => t.trim())
                                .filter(Boolean)
                            const hasLibTag = parsedTags.some(isLibTag)
                            const toggleLibraryTag = (checked: boolean) => {
                                const rest = parsedTags.filter((t) => !isLibTag(t))
                                const next = checked ? [...rest, 'library'] : rest
                                setTagsInput(next.join(', '))
                            }
                            return (
                                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 transition hover:border-blue-500/60 hover:bg-muted/70">
                                    <div className="flex items-start gap-3">
                                        <input
                                            type="checkbox"
                                            checked={hasLibTag}
                                            onChange={(e) => toggleLibraryTag(e.target.checked)}
                                            className="mt-0.5 h-4 w-4 accent-blue-600"
                                        />
                                        <div>
                                            <div className="text-sm font-semibold">
                                                Дублювати в «Новини бібліотеки»
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                Новина з’явиться і в загальній стрічці новин, і в блоці «Новини бібліотеки».
                                            </div>
                                        </div>
                                    </div>
                                    <span className="shrink-0 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-sky-300">
                                        тег: library
                                    </span>
                                </label>
                            )
                        })()}

                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                                Зображення банера
                            </label>
                            <div className="flex flex-wrap items-center gap-3">
                                {editing.coverImage?.url && (
                                    <div className="relative h-20 w-36 overflow-hidden rounded-xl border border-border">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={editing.coverImage.url}
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => coverInputRef.current?.click()}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <Upload className="h-3.5 w-3.5" />
                                    <span>
                                        {editing.coverImage ? 'Змінити обкладинку' : 'Завантажити обкладинку'}
                                    </span>
                                </button>
                                {editing.coverImage && (
                                    <button
                                        type="button"
                                        onClick={() => setEditing({ ...editing, coverImage: null })}
                                        className="cursor-pointer rounded-xl border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/10"
                                    >
                                        Прибрати
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Блоки контенту новини (редагуються окремо) */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between px-1">
                            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                                Вміст новини ({editing.content.length} блоків)
                            </h2>
                        </div>

                        {editing.content.map((blk, idx) => (
                            <div
                                key={idx}
                                className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:p-5"
                            >
                                <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
                                    <span className="text-xs font-bold text-blue-600 dark:text-sky-400">
                                        #{idx + 1}{' '}
                                        {blk.blockType === 'heading'
                                            ? 'Заголовок'
                                            : blk.blockType === 'paragraph'
                                              ? 'Текстовий блок'
                                              : blk.blockType === 'image'
                                                ? 'Зображення'
                                                : blk.blockType === 'gallery'
                                                  ? `Галерея / Презентація (${blk.images.length})`
                                                  : blk.blockType === 'youtube'
                                                    ? 'YouTube відео'
                                                    : blk.blockType === 'buttonGroup'
                                                      ? 'Кнопки з посиланням'
                                                      : blk.blockType === 'dataTable'
                                                        ? 'Таблиця'
                                                        : 'Список посилань'}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => moveBlock(idx, -1)}
                                            className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                                        >
                                            <ArrowUp className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === editing.content.length - 1}
                                            onClick={() => moveBlock(idx, 1)}
                                            className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                                        >
                                            <ArrowDown className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => removeBlock(idx)}
                                            className="cursor-pointer rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>

                                {blk.blockType === 'heading' && (
                                    <div className="flex flex-col gap-2 sm:flex-row">
                                        <select
                                            value={blk.level}
                                            onChange={(e) =>
                                                updateBlock(idx, {
                                                    ...blk,
                                                    level: e.target.value as 'h2' | 'h3' | 'h4',
                                                })
                                            }
                                            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold outline-none focus:border-blue-500 sm:w-28"
                                        >
                                            <option value="h2">H2</option>
                                            <option value="h3">H3</option>
                                            <option value="h4">H4</option>
                                        </select>
                                        <input
                                            type="text"
                                            value={blk.text}
                                            onChange={(e) =>
                                                updateBlock(idx, { ...blk, text: e.target.value })
                                            }
                                            placeholder="Текст заголовка..."
                                            className="flex-1 rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-semibold outline-none focus:border-blue-500"
                                        />
                                    </div>
                                )}

                                {blk.blockType === 'paragraph' && (
                                    <RichTextMiniEditor
                                        value={blk.content}
                                        onChange={(content) =>
                                            updateBlock(idx, {
                                                blockType: 'paragraph',
                                                content,
                                            })
                                        }
                                        rows={Math.min(
                                            18,
                                            Math.max(
                                                8,
                                                lexicalToPlainText(blk.content).split('\n').length + 2,
                                            ),
                                        )}
                                        placeholder="Текст абзацу..."
                                        theme="auto"
                                    />
                                )}

                                {blk.blockType === 'image' && (
                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                                        <div className="relative h-32 w-48 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                                            {(blk.previewUrl || blk.externalUrl) ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={blk.previewUrl || blk.externalUrl}
                                                    alt=""
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-full items-center justify-center text-muted-foreground/50">
                                                    <ImageIcon className="h-8 w-8" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1 space-y-2.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    extraImageUploadRef.current.onUploaded = (m) => {
                                                        updateBlock(idx, {
                                                            ...blk,
                                                            media: m.id,
                                                            previewUrl: m.url,
                                                            externalUrl: '',
                                                        })
                                                    }
                                                    extraImageUploadRef.current.input?.click()
                                                }}
                                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                            >
                                                <Upload className="h-3.5 w-3.5" />
                                                <span>Завантажити / замінити фото</span>
                                            </button>
                                            <input
                                                type="text"
                                                value={blk.caption || ''}
                                                onChange={(e) =>
                                                    updateBlock(idx, {
                                                        ...blk,
                                                        caption: e.target.value,
                                                    })
                                                }
                                                placeholder="Підпис під фото (необов’язково)"
                                                className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs outline-none focus:border-blue-500"
                                            />
                                        </div>
                                    </div>
                                )}

                                {blk.blockType === 'gallery' && (
                                    <div className="space-y-3">
                                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                            {blk.images.map((im, iIdx) => (
                                                <div
                                                    key={iIdx}
                                                    className="space-y-2 rounded-xl border border-border bg-background p-2.5"
                                                >
                                                    <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
                                                        {(im.previewUrl || im.externalUrl) && (
                                                            // eslint-disable-next-line @next/next/no-img-element
                                                            <img
                                                                src={im.previewUrl || im.externalUrl}
                                                                alt=""
                                                                className="h-full w-full object-cover"
                                                            />
                                                        )}
                                                        <div className="absolute top-1.5 right-1.5 flex gap-1">
                                                            <button
                                                                type="button"
                                                                disabled={iIdx === 0}
                                                                onClick={() => {
                                                                    const nextImgs = [...blk.images]
                                                                    ;[nextImgs[iIdx], nextImgs[iIdx - 1]] = [
                                                                        nextImgs[iIdx - 1],
                                                                        nextImgs[iIdx],
                                                                    ]
                                                                    updateBlock(idx, {
                                                                        ...blk,
                                                                        images: nextImgs,
                                                                    })
                                                                }}
                                                                className="cursor-pointer rounded bg-slate-950/80 p-1 text-white disabled:opacity-30"
                                                            >
                                                                <ArrowLeft className="h-3 w-3" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={iIdx === blk.images.length - 1}
                                                                onClick={() => {
                                                                    const nextImgs = [...blk.images]
                                                                    ;[nextImgs[iIdx], nextImgs[iIdx + 1]] = [
                                                                        nextImgs[iIdx + 1],
                                                                        nextImgs[iIdx],
                                                                    ]
                                                                    updateBlock(idx, {
                                                                        ...blk,
                                                                        images: nextImgs,
                                                                    })
                                                                }}
                                                                className="cursor-pointer rounded bg-slate-950/80 p-1 text-white disabled:opacity-30"
                                                            >
                                                                <ArrowRight className="h-3 w-3" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    updateBlock(idx, {
                                                                        ...blk,
                                                                        images: blk.images.filter(
                                                                            (_, j) => j !== iIdx,
                                                                        ),
                                                                    })
                                                                }
                                                                className="cursor-pointer rounded bg-red-600 p-1 text-white"
                                                            >
                                                                <Trash2 className="h-3 w-3" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <input
                                                        type="text"
                                                        value={im.caption || ''}
                                                        onChange={(e) => {
                                                            const nextImgs = [...blk.images]
                                                            nextImgs[iIdx] = {
                                                                ...nextImgs[iIdx],
                                                                caption: e.target.value,
                                                            }
                                                            updateBlock(idx, {
                                                                ...blk,
                                                                images: nextImgs,
                                                            })
                                                        }}
                                                        placeholder="Підпис"
                                                        className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                                                    />
                                                </div>
                                            ))}
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    extraImageUploadRef.current.onUploaded = (m) => {
                                                        updateBlock(idx, {
                                                            ...blk,
                                                            images: [
                                                                ...blk.images,
                                                                {
                                                                    media: m.id,
                                                                    previewUrl: m.url,
                                                                    caption: '',
                                                                },
                                                            ],
                                                        })
                                                    }
                                                    extraImageUploadRef.current.input?.click()
                                                }}
                                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                <span>Додати фото</span>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {blk.blockType === 'youtube' && (
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <input
                                            type="text"
                                            value={blk.url}
                                            onChange={(e) =>
                                                updateBlock(idx, { ...blk, url: e.target.value })
                                            }
                                            placeholder="https://www.youtube.com/watch?v=..."
                                            className="rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                                        />
                                        <input
                                            type="text"
                                            value={blk.caption || ''}
                                            onChange={(e) =>
                                                updateBlock(idx, { ...blk, caption: e.target.value })
                                            }
                                            placeholder="Підпис до відео"
                                            className="rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                                        />
                                    </div>
                                )}

                                {blk.blockType === 'linkList' && (
                                    <div className="space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <input
                                                type="text"
                                                value={blk.title || ''}
                                                onChange={(e) =>
                                                    updateBlock(idx, { ...blk, title: e.target.value })
                                                }
                                                placeholder="Заголовок списку посилань"
                                                className="flex-1 rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-semibold outline-none focus:border-blue-500"
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateBlock(idx, {
                                                        ...blk,
                                                        links: [
                                                            ...blk.links,
                                                            { label: 'Нове посилання', href: '/documents' },
                                                        ],
                                                    })
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
                                            >
                                                <Plus className="h-3.5 w-3.5" /> Додати
                                            </button>
                                        </div>
                                        {blk.links.map((l, lIdx) => (
                                            <div key={lIdx} className="flex flex-wrap items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={l.label}
                                                    onChange={(e) => {
                                                        const nextLinks = [...blk.links]
                                                        nextLinks[lIdx] = {
                                                            ...nextLinks[lIdx],
                                                            label: e.target.value,
                                                        }
                                                        updateBlock(idx, { ...blk, links: nextLinks })
                                                    }}
                                                    placeholder="Назва"
                                                    className="min-w-[160px] flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
                                                />
                                                <input
                                                    type="text"
                                                    value={l.href}
                                                    onChange={(e) => {
                                                        const nextLinks = [...blk.links]
                                                        nextLinks[lIdx] = {
                                                            ...nextLinks[lIdx],
                                                            href: e.target.value,
                                                        }
                                                        updateBlock(idx, { ...blk, links: nextLinks })
                                                    }}
                                                    placeholder="/documents/12"
                                                    className="min-w-[140px] flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPdfTarget(() => (doc: PickedDocument) => {
                                                            const nextLinks = [...blk.links]
                                                            const shouldFill =
                                                                !nextLinks[lIdx].label?.trim() ||
                                                                nextLinks[lIdx].label === 'Нове посилання'
                                                            nextLinks[lIdx] = {
                                                                ...nextLinks[lIdx],
                                                                href: doc.href,
                                                                ...(shouldFill ? { label: doc.title } : {}),
                                                            }
                                                            updateBlock(idx, { ...blk, links: nextLinks })
                                                        })
                                                    }
                                                    className="cursor-pointer rounded-lg border border-blue-500/40 bg-blue-500/10 px-2.5 py-1.5 text-xs font-semibold text-blue-600 dark:text-sky-300"
                                                >
                                                    Файл
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        updateBlock(idx, {
                                                            ...blk,
                                                            links: blk.links.filter((_, j) => j !== lIdx),
                                                        })
                                                    }
                                                    className="cursor-pointer rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {blk.blockType === 'buttonGroup' && (
                                    <div className="space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-semibold text-muted-foreground">
                                                    Кнопки ({blk.buttons.length}) · Вирівнювання:
                                                </span>
                                                <select
                                                    value={blk.align || 'center'}
                                                    onChange={(e) =>
                                                        updateBlock(idx, {
                                                            ...blk,
                                                            align: e.target.value as 'left' | 'center' | 'right',
                                                        })
                                                    }
                                                    className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs"
                                                >
                                                    <option value="left">Ліворуч</option>
                                                    <option value="center">По центру</option>
                                                    <option value="right">Праворуч</option>
                                                </select>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateBlock(idx, {
                                                        ...blk,
                                                        buttons: [
                                                            ...blk.buttons,
                                                            {
                                                                label: 'Перейти',
                                                                href: 'https://',
                                                                color: 'blue',
                                                                variant: 'solid',
                                                            },
                                                        ],
                                                    })
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                                            >
                                                <Plus className="h-3.5 w-3.5" /> Додати кнопку
                                            </button>
                                        </div>

                                        {blk.buttons.map((btn, bIdx) => (
                                            <div
                                                key={bIdx}
                                                className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-background/60 p-2.5"
                                            >
                                                <input
                                                    type="text"
                                                    value={btn.label}
                                                    onChange={(e) => {
                                                        const nextBtns = [...blk.buttons]
                                                        nextBtns[bIdx] = { ...nextBtns[bIdx], label: e.target.value }
                                                        updateBlock(idx, { ...blk, buttons: nextBtns })
                                                    }}
                                                    placeholder="Напис на кнопці"
                                                    className="min-w-[140px] flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium"
                                                />
                                                <input
                                                    type="text"
                                                    value={btn.href}
                                                    onChange={(e) => {
                                                        const nextBtns = [...blk.buttons]
                                                        nextBtns[bIdx] = { ...nextBtns[bIdx], href: e.target.value }
                                                        updateBlock(idx, { ...blk, buttons: nextBtns })
                                                    }}
                                                    placeholder="https://... або /шлях"
                                                    className="min-w-[160px] flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPdfTarget(() => (doc: PickedDocument) => {
                                                            const nextBtns = [...blk.buttons]
                                                            const shouldFill =
                                                                !nextBtns[bIdx].label?.trim() ||
                                                                nextBtns[bIdx].label === 'Перейти'
                                                            nextBtns[bIdx] = {
                                                                ...nextBtns[bIdx],
                                                                href: doc.href,
                                                                ...(shouldFill ? { label: doc.title } : {}),
                                                            }
                                                            updateBlock(idx, { ...blk, buttons: nextBtns })
                                                        })
                                                    }
                                                    className="cursor-pointer rounded-lg border border-blue-500/40 bg-blue-500/10 px-2.5 py-1.5 text-xs font-semibold text-blue-600 dark:text-sky-300"
                                                >
                                                    Файл
                                                </button>
                                                <select
                                                    value={btn.color || 'blue'}
                                                    onChange={(e) => {
                                                        const nextBtns = [...blk.buttons]
                                                        nextBtns[bIdx] = { ...nextBtns[bIdx], color: e.target.value }
                                                        updateBlock(idx, { ...blk, buttons: nextBtns })
                                                    }}
                                                    className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                                                >
                                                    {COLOR_OPTIONS.map((c) => (
                                                        <option key={c.value} value={c.value}>
                                                            {c.label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <select
                                                    value={btn.variant || 'solid'}
                                                    onChange={(e) => {
                                                        const nextBtns = [...blk.buttons]
                                                        nextBtns[bIdx] = {
                                                            ...nextBtns[bIdx],
                                                            variant:
                                                                e.target.value === 'outline' ? 'outline' : 'solid',
                                                        }
                                                        updateBlock(idx, { ...blk, buttons: nextBtns })
                                                    }}
                                                    className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                                                >
                                                    <option value="solid">Залита</option>
                                                    <option value="outline">Контур</option>
                                                </select>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        updateBlock(idx, {
                                                            ...blk,
                                                            buttons: blk.buttons.filter((_, j) => j !== bIdx),
                                                        })
                                                    }
                                                    className="cursor-pointer rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {blk.blockType === 'dataTable' && (() => {
                                    const headers = blk.tableData?.headers ?? ['№', 'Назва', 'Опис']
                                    const colCount = Math.max(headers.length, 1)
                                    const colWidths = Array.from(
                                        { length: colCount },
                                        (_, ci) => blk.tableData?.colWidths?.[ci] ?? '',
                                    )
                                    const rows = (blk.tableData?.rows ?? []).map((r) =>
                                        Array.from({ length: colCount }, (_, ci) => r[ci] ?? ''),
                                    )
                                    const updateTable = (
                                        nextHeaders: string[],
                                        nextRows: string[][],
                                        nextWidths: string[] = colWidths,
                                    ) =>
                                        updateBlock(idx, {
                                            ...blk,
                                            tableData: {
                                                headers: nextHeaders,
                                                colWidths: nextWidths,
                                                rows: nextRows,
                                            },
                                        })

                                    return (
                                        <div className="space-y-3">
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                <input
                                                    type="text"
                                                    value={blk.title || ''}
                                                    onChange={(e) =>
                                                        updateBlock(idx, { ...blk, title: e.target.value })
                                                    }
                                                    placeholder="Заголовок таблиці (необов’язково)"
                                                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold outline-none focus:border-blue-500"
                                                />
                                                <select
                                                    value={blk.headerColor || 'blue'}
                                                    onChange={(e) =>
                                                        updateBlock(idx, { ...blk, headerColor: e.target.value })
                                                    }
                                                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-blue-500"
                                                >
                                                    {COLOR_OPTIONS.map((c) => (
                                                        <option key={c.value} value={c.value}>
                                                            Шапка: {c.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                                                <input
                                                    type="checkbox"
                                                    checked={blk.splitMultilineCells !== false}
                                                    onChange={(e) =>
                                                        updateBlock(idx, {
                                                            ...blk,
                                                            splitMultilineCells: e.target.checked,
                                                        })
                                                    }
                                                    className="h-4 w-4 rounded accent-blue-600"
                                                />
                                                <span>Розділяти підрядки всередині клітинки лінією (Enter = новий підрядок)</span>
                                            </label>

                                            <div className="space-y-2 rounded-xl border border-border/70 bg-background/50 p-3">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-semibold text-muted-foreground">
                                                        Колонки ({headers.length}) і ширина (% або px)
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateTable(
                                                                [...headers, `Колонка ${headers.length + 1}`],
                                                                rows.map((r) => [...r, '']),
                                                                [...colWidths, ''],
                                                            )
                                                        }
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold hover:bg-muted/80"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" /> Колонка
                                                    </button>
                                                </div>
                                                {headers.map((h, ci) => (
                                                    <div key={ci} className="flex items-center gap-1.5">
                                                        <span className="w-5 text-center text-xs text-muted-foreground">
                                                            {ci + 1}.
                                                        </span>
                                                        <input
                                                            type="text"
                                                            value={h}
                                                            onChange={(e) => {
                                                                const nextHeaders = [...headers]
                                                                nextHeaders[ci] = e.target.value
                                                                updateTable(nextHeaders, rows)
                                                            }}
                                                            placeholder={`Колонка ${ci + 1}`}
                                                            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={colWidths[ci] ?? ''}
                                                            onChange={(e) => {
                                                                const nextWidths = [...colWidths]
                                                                nextWidths[ci] = e.target.value
                                                                updateTable(headers, rows, nextWidths)
                                                            }}
                                                            placeholder="Ширина"
                                                            title="Напр. 15% або 120px"
                                                            className="w-20 shrink-0 rounded-lg border border-border bg-background px-2 py-1.5 text-center text-xs"
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={headers.length <= 1}
                                                            onClick={() =>
                                                                updateTable(
                                                                    headers.filter((_, j) => j !== ci),
                                                                    rows.map((r) => r.filter((_, j) => j !== ci)),
                                                                    colWidths.filter((_, j) => j !== ci),
                                                                )
                                                            }
                                                            className="cursor-pointer rounded-lg p-1 text-red-500 hover:bg-red-500/10 disabled:opacity-30"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-semibold text-muted-foreground">
                                                        Рядки ({rows.length})
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const firstDefault =
                                                                headers[0]?.trim() === '№'
                                                                    ? String(rows.length + 1)
                                                                    : ''
                                                            updateTable(headers, [
                                                                ...rows,
                                                                Array.from({ length: colCount }, (_, ci) =>
                                                                    ci === 0 ? firstDefault : '',
                                                                ),
                                                            ])
                                                        }}
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" /> Додати рядок
                                                    </button>
                                                </div>

                                                {rows.map((row, ri) => (
                                                    <div
                                                        key={ri}
                                                        className="space-y-2 rounded-xl border border-border/70 bg-background/60 p-3"
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-xs font-semibold text-muted-foreground">
                                                                Рядок #{ri + 1}
                                                            </span>
                                                            <div className="flex items-center gap-1">
                                                                <button
                                                                    type="button"
                                                                    disabled={ri === 0}
                                                                    onClick={() => {
                                                                        const next = [...rows]
                                                                        ;[next[ri - 1], next[ri]] = [
                                                                            next[ri],
                                                                            next[ri - 1],
                                                                        ]
                                                                        updateTable(headers, next)
                                                                    }}
                                                                    className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                                                                >
                                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={ri === rows.length - 1}
                                                                    onClick={() => {
                                                                        const next = [...rows]
                                                                        ;[next[ri + 1], next[ri]] = [
                                                                            next[ri],
                                                                            next[ri + 1],
                                                                        ]
                                                                        updateTable(headers, next)
                                                                    }}
                                                                    className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                                                                >
                                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        updateTable(
                                                                            headers,
                                                                            rows.filter((_, j) => j !== ri),
                                                                        )
                                                                    }
                                                                    className="rounded p-1 text-red-500 hover:bg-red-500/10"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                            {headers.map((h, ci) => (
                                                                <div key={ci}>
                                                                    <label className="mb-0.5 block text-[11px] text-muted-foreground">
                                                                        {h.trim() || `Колонка ${ci + 1}`}
                                                                    </label>
                                                                    <textarea
                                                                        rows={Math.min(
                                                                            6,
                                                                            Math.max(
                                                                                1,
                                                                                (row[ci] ?? '').split(/\r?\n/).length,
                                                                            ),
                                                                        )}
                                                                        value={row[ci] ?? ''}
                                                                        onChange={(e) => {
                                                                            const nextRows = rows.map((r, rIdx) =>
                                                                                rIdx === ri
                                                                                    ? r.map((cell, cIdx) =>
                                                                                          cIdx === ci
                                                                                              ? e.target.value
                                                                                              : cell,
                                                                                      )
                                                                                    : r,
                                                                            )
                                                                            updateTable(headers, nextRows)
                                                                        }}
                                                                        className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                                                                    />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )
                                })()}
                            </div>
                        ))}

                        {/* Панель додавання нового блоку вручну */}
                        <div className="rounded-2xl border-2 border-dashed border-border bg-card/50 p-4">
                            <div className="mb-2.5 text-xs font-semibold text-muted-foreground">
                                Додати блок у новину:
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() =>
                                        addBlock({
                                            blockType: 'paragraph',
                                            content: plainTextToLexical('Новий абзац тексту...'),
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <FileText className="h-3.5 w-3.5 text-blue-500" />
                                    <span>Текст</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        addBlock({
                                            blockType: 'heading',
                                            level: 'h2',
                                            text: 'Підзаголовок',
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <Heading2 className="h-3.5 w-3.5 text-indigo-500" />
                                    <span>Заголовок</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        extraImageUploadRef.current.onUploaded = (m) => {
                                            addBlock({
                                                blockType: 'image',
                                                media: m.id,
                                                previewUrl: m.url,
                                                caption: '',
                                            })
                                        }
                                        extraImageUploadRef.current.input?.click()
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <ImageIcon className="h-3.5 w-3.5 text-emerald-500" />
                                    <span>Фото</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        addBlock({
                                            blockType: 'gallery',
                                            images: [],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <Images className="h-3.5 w-3.5 text-purple-500" />
                                    <span>Галерея</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => pptxInputRef.current?.click()}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/10 px-3 py-2 text-xs font-semibold text-orange-600 hover:bg-orange-600 hover:text-white dark:text-orange-300"
                                >
                                    <Presentation className="h-3.5 w-3.5" />
                                    <span>Презентація (.pptx)</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        addBlock({
                                            blockType: 'youtube',
                                            url: '',
                                            caption: '',
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <Youtube className="h-3.5 w-3.5 text-red-500" />
                                    <span>YouTube</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        addBlock({
                                            blockType: 'linkList',
                                            title: 'Корисні матеріали',
                                            links: [],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <Link2 className="h-3.5 w-3.5 text-sky-500" />
                                    <span>Посилання</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        addBlock({
                                            blockType: 'buttonGroup',
                                            align: 'center',
                                            buttons: [
                                                {
                                                    label: 'Перейти',
                                                    href: 'https://',
                                                    color: 'blue',
                                                    variant: 'solid',
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <ExternalLink className="h-3.5 w-3.5 text-emerald-500" />
                                    <span>Кнопки</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        addBlock({
                                            blockType: 'dataTable',
                                            title: '',
                                            headerColor: 'blue',
                                            splitMultilineCells: true,
                                            tableData: {
                                                headers: ['№', 'Назва', 'Опис'],
                                                colWidths: ['10%', '35%', '55%'],
                                                rows: [['1', 'Пункт 1', 'Опис 1']],
                                            },
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                                >
                                    <Table className="h-3.5 w-3.5 text-cyan-500" />
                                    <span>Таблиця</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <PdfPickerModal
                open={pdfTarget !== null}
                onClose={() => setPdfTarget(null)}
                onSelect={(doc) => {
                    if (pdfTarget) pdfTarget(doc)
                }}
            />
        </div>
    )
}
