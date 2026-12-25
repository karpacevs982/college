'use client'

import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, FilePlus2, FileText, FolderOpen, FolderPlus, Link2, Newspaper, Plus, Trash2, Unlink2, Upload, X } from 'lucide-react'
import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from '@/blocks/shared-options'
import {
    formatCardBullet,
    isCardAccordion,
    parseCardBullet,
    parseMergedCardLinks,
    remapAccordionOnDelete,
    remapAccordionOnMove,
    remapMergedLinksOnDelete,
    toggleCardAccordion,
    toggleCardMergeLink,
} from '@/lib/card-grid-merge'
import {
    parseHeroButtons,
    serializeHeroButtons,
    type HeroButtonColor,
    type HeroButtonItem,
    type HeroButtonSize,
    type HeroButtonStyle,
} from '@/lib/hero-buttons'
import {
    parseParagraphSideConfig,
    serializeParagraphSideConfig,
    type ParagraphSideAction,
    type ParagraphSideActionColor,
    type ParagraphSideActionStyle,
    type ParagraphSideConfig,
} from '@/lib/paragraph-side-actions'
import {
    addFileAtPath,
    addFolderAtPath,
    deleteNodeById,
    moveNodeById,
    renameNodeById,
    resolveHubNodes,
    type DocumentHubFolder,
    type DriveNode,
} from '@/lib/document-hub-tree'
import {
    getBlockLabel,
    lexicalToPlainText,
    plainTextToLexical,
    type VisualBlock,
} from './block-templates'
import { CreateSubpageModal } from './CreateSubpageModal'
import { NewsPickerModal, type PickedNews } from './NewsPickerModal'
import { PdfPickerModal, type PickedDocument } from './PdfPickerModal'
import { RichTextMiniEditor } from './RichTextMiniEditor'

const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500'
const labelCls = 'mb-1 block text-xs font-semibold text-slate-300'

function Field({
    label,
    children,
}: {
    label: string
    children: React.ReactNode
}) {
    return (
        <div>
            <label className={labelCls}>{label}</label>
            {children}
        </div>
    )
}

function ColorSelect({
    value,
    onChange,
}: {
    value: string
    onChange: (val: string) => void
}) {
    return (
        <select value={value || 'blue'} onChange={(e) => onChange(e.target.value)} className={inputCls}>
            {COLOR_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                    {c.label}
                </option>
            ))}
        </select>
    )
}

function IconSelect({
    value,
    onChange,
}: {
    value: string
    onChange: (val: string) => void
}) {
    return (
        <select value={value || ''} onChange={(e) => onChange(e.target.value)} className={inputCls}>
            <option value="">— Без іконки —</option>
            {ICON_OPTIONS.map((ic) => (
                <option key={ic.value} value={ic.value}>
                    {ic.label}
                </option>
            ))}
        </select>
    )
}

function BgSelect({
    value,
    onChange,
}: {
    value: string
    onChange: (val: string) => void
}) {
    return (
        <select value={value || 'default'} onChange={(e) => onChange(e.target.value)} className={inputCls}>
            {SECTION_BG_OPTIONS.map((bg) => (
                <option key={bg.value} value={bg.value}>
                    {bg.label}
                </option>
            ))}
        </select>
    )
}

function inferDocTag(doc: PickedDocument): string {
    const ext = (doc.filename || '').toLowerCase().split('.').pop() || ''
    if (ext === 'xlsx' || ext === 'xls' || doc.mimeType?.includes('excel') || doc.mimeType?.includes('spreadsheet')) {
        return 'Excel'
    }
    if (ext === 'pptx' || ext === 'ppt' || doc.mimeType?.includes('powerpoint') || doc.mimeType?.includes('presentation')) {
        return 'PPT'
    }
    if (ext === 'docx' || ext === 'doc' || doc.mimeType?.includes('word')) {
        return 'Word'
    }
    return 'PDF'
}

function canOpenForEdit(href?: string): boolean {
    const h = (href || '').trim()
    if (!h.startsWith('/')) return false
    if (
        h.startsWith('/documents') ||
        h.startsWith('/uploads') ||
        h.startsWith('/admin') ||
        h.startsWith('/api') ||
        h.startsWith('/courses') ||
        h.startsWith('/news')
    ) {
        return false
    }
    return h.length > 1
}

export function BlockEditorDrawer({
    block,
    blockIndex,
    focusedCardIndex,
    currentSlug,
    onSaveAndNavigate,
    onChange,
    onClose,
    onDelete,
}: {
    block: VisualBlock | null
    blockIndex: number | null
    focusedCardIndex?: number | null
    currentSlug?: string
    onSaveAndNavigate?: (updatedBlock: VisualBlock, targetUrl: string) => Promise<void>
    onChange: (updated: VisualBlock) => void
    onClose: () => void
    onDelete: () => void
}) {
    const [pdfTarget, setPdfTarget] = useState<((doc: PickedDocument) => void) | null>(null)
    const [newsTarget, setNewsTarget] = useState<((item: PickedNews) => void) | null>(null)
    const [subpageTarget, setSubpageTarget] = useState<{
        initialTitle?: string
        onApply: (res: { title: string; href: string; openNow: boolean }) => void
    } | null>(null)
    const [sidebarTabIdx, setSidebarTabIdx] = useState(0)
    const [uploadingIdx, setUploadingIdx] = useState<number | null>(null)
    const [uploadError, setUploadError] = useState<string | null>(null)

    useEffect(() => {
        if (typeof focusedCardIndex === 'number' && focusedCardIndex >= 0) {
            setSidebarTabIdx(focusedCardIndex)
        }
    }, [focusedCardIndex, blockIndex])

    if (!block || blockIndex === null) return null

    const set = (patch: Record<string, unknown>) => {
        onChange({ ...block, ...patch })
    }

    const openSubpageForEdit = (href: string, updatedBlock?: VisualBlock) => {
        const cleanHref = href.split('#')[0].split('?')[0]
        const targetUrl = `${cleanHref}?edit=true`
        if (onSaveAndNavigate) {
            void onSaveAndNavigate(updatedBlock ?? block, targetUrl)
        } else {
            window.location.href = targetUrl
        }
    }

    const str = (key: string) => (typeof block[key] === 'string' ? (block[key] as string) : '')
    const arr = <T,>(key: string): T[] => (Array.isArray(block[key]) ? (block[key] as T[]) : [])

    const renderBody = () => {
        switch (block.blockType) {
            case 'documentHub': {
                const treeNodes = resolveHubNodes({
                    tree: block.tree,
                    folders: Array.isArray(block.folders)
                        ? (block.folders as DocumentHubFolder[])
                        : [],
                })
                const showSearch = block.showSearch !== false

                const renderTreeOutline = (
                    nodes: DriveNode[],
                    pathIds: string[] = [],
                    depth = 0,
                ): React.ReactNode =>
                    nodes.map((node, idx) => {
                        const nextPath = [...pathIds, node.id]
                        return (
                            <div key={node.id} className={depth > 0 ? 'mt-1.5 border-l border-slate-800 pl-3' : 'mt-2'}>
                                <div className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2">
                                    <div className="flex min-w-0 flex-1 items-center gap-2">
                                        {node.isFolder ? (
                                            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                                        ) : (
                                            <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                        )}
                                        <input
                                            type="text"
                                            value={node.title}
                                            onChange={(e) =>
                                                set({
                                                    tree: renameNodeById(
                                                        treeNodes,
                                                        node.id,
                                                        e.target.value,
                                                    ),
                                                })
                                            }
                                            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-white outline-none focus:underline"
                                        />
                                    </div>
                                    <div className="flex shrink-0 items-center gap-0.5">
                                        {node.isFolder && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const name = window.prompt('Назва вкладеної папки:')
                                                        if (name?.trim()) {
                                                            set({
                                                                tree: addFolderAtPath(
                                                                    treeNodes,
                                                                    nextPath,
                                                                    name.trim(),
                                                                ),
                                                            })
                                                        }
                                                    }}
                                                    title="Додати підпапку всередину"
                                                    className="cursor-pointer rounded p-1 text-sky-300 hover:bg-blue-600/30"
                                                >
                                                    <FolderPlus className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPdfTarget(() => (doc: PickedDocument) => {
                                                            set({
                                                                tree: addFileAtPath(treeNodes, nextPath, {
                                                                    title: doc.title,
                                                                    href: doc.href,
                                                                    tag: inferDocTag(doc),
                                                                }),
                                                            })
                                                        })
                                                    }
                                                    title="Додати файл у цю папку"
                                                    className="cursor-pointer rounded p-1 text-emerald-300 hover:bg-emerald-600/30"
                                                >
                                                    <FilePlus2 className="h-3.5 w-3.5" />
                                                </button>
                                            </>
                                        )}
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() =>
                                                set({ tree: moveNodeById(treeNodes, node.id, -1) })
                                            }
                                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                        >
                                            <ArrowUp className="h-3 w-3" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === nodes.length - 1}
                                            onClick={() =>
                                                set({ tree: moveNodeById(treeNodes, node.id, 1) })
                                            }
                                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                        >
                                            <ArrowDown className="h-3 w-3" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                set({ tree: deleteNodeById(treeNodes, node.id) })
                                            }
                                            className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                                {node.isFolder && node.children && node.children.length > 0 && (
                                    <div>{renderTreeOutline(node.children, nextPath, depth + 1)}</div>
                                )}
                            </div>
                        )
                    })

                return (
                    <div className="space-y-4">
                        <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs leading-relaxed text-sky-200">
                            Заходьте в будь-яку папку прямо на сторінці ліворуч — там є кнопки{' '}
                            <strong>«+ Нова папка»</strong> та <strong>«+ Додати документ»</strong> для
                            будь-якого рівня вкладеності.
                        </div>

                        <Field label="Заголовок сторінки">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                placeholder="Напр. Вступ 2026"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Короткий опис">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Кнопка «Назад» (посилання)">
                                <input
                                    type="text"
                                    value={str('backHref')}
                                    onChange={(e) => set({ backHref: e.target.value })}
                                    placeholder="/entrants"
                                    className={inputCls}
                                />
                            </Field>
                            <Field label="Текст кнопки">
                                <input
                                    type="text"
                                    value={str('backLabel') || 'Назад'}
                                    onChange={(e) => set({ backLabel: e.target.value })}
                                    className={inputCls}
                                />
                            </Field>
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                            <input
                                type="checkbox"
                                checked={showSearch}
                                onChange={(e) => set({ showSearch: e.target.checked })}
                                className="h-4 w-4 rounded accent-blue-600"
                            />
                            <span>Показувати рядок пошуку по документах</span>
                        </label>

                        <div className="space-y-2 border-t border-slate-800 pt-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Структура ({treeNodes.length})
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            set({
                                                tree: addFolderAtPath(
                                                    treeNodes,
                                                    [],
                                                    `Нова папка ${treeNodes.length + 1}`,
                                                ),
                                            })
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Папка
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setPdfTarget(() => (doc: PickedDocument) => {
                                                set({
                                                    tree: addFileAtPath(treeNodes, [], {
                                                        title: doc.title,
                                                        href: doc.href,
                                                        tag: inferDocTag(doc),
                                                    }),
                                                })
                                            })
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-600/20 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Файл
                                    </button>
                                </div>
                            </div>

                            {treeNodes.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                                    Ще немає папок або документів
                                </div>
                            ) : (
                                <div>{renderTreeOutline(treeNodes)}</div>
                            )}
                        </div>
                    </div>
                )
            }

            case 'hero': {
                type HeroBgImage = {
                    media?: { id?: number | string; url?: string; alt?: string } | number | string | null
                    externalUrl?: string
                }
                const variant = str('variant') || 'gradient'
                const highlights = arr<{ value: string; label: string }>('highlights')
                const badges = arr<{ text: string }>('badges')

                const rawBgList = Array.isArray(block.backgroundImages)
                    ? (block.backgroundImages as HeroBgImage[])
                    : null
                const legacyUrl = str('externalImageUrl')
                const legacyMedia = block.backgroundImage as HeroBgImage['media'] | undefined
                const bgImages: HeroBgImage[] =
                    rawBgList !== null
                        ? rawBgList
                        : legacyMedia || legacyUrl
                          ? [{ media: legacyMedia ?? null, externalUrl: legacyUrl }]
                          : []

                const setBgImages = (next: HeroBgImage[]) => {
                    set({
                        backgroundImages: next,
                        externalImageUrl: '',
                        backgroundImage: null,
                    })
                }

                const moveBgImage = (from: number, to: number) => {
                    if (to < 0 || to >= bgImages.length) return
                    const next = [...bgImages]
                    const [moved] = next.splice(from, 1)
                    next.splice(to, 0, moved)
                    setBgImages(next)
                }

                const moveHighlight = (from: number, to: number) => {
                    if (to < 0 || to >= highlights.length) return
                    const next = [...highlights]
                    const [moved] = next.splice(from, 1)
                    next.splice(to, 0, moved)
                    set({ highlights: next })
                }

                const handleUploadHeroPhoto = async (imgIdx: number, file: File) => {
                    setUploadError(null)
                    setUploadingIdx(imgIdx)
                    try {
                        const fd = new FormData()
                        fd.append('file', file)
                        const res = await fetch('/api/page-builder/news-import', {
                            method: 'POST',
                            body: fd,
                            credentials: 'include',
                        })
                        const data = (await res.json()) as {
                            error?: string
                            media?: { id: number | string; url: string; alt?: string }
                        }
                        if (!res.ok || !data.media) {
                            throw new Error(data.error || 'Не вдалося завантажити фото')
                        }
                        const next = [...bgImages]
                        next[imgIdx] = {
                            media: {
                                id: data.media.id,
                                url: data.media.url,
                                alt: data.media.alt || 'Hero',
                            },
                            externalUrl: '',
                        }
                        setBgImages(next)
                    } catch (err) {
                        setUploadError(err instanceof Error ? err.message : 'Помилка завантаження фото')
                    } finally {
                        setUploadingIdx(null)
                    }
                }

                return (
                    <div className="space-y-4">
                        <Field label="Стиль банера">
                            <select
                                value={variant}
                                onChange={(e) => set({ variant: e.target.value })}
                                className={inputCls}
                            >
                                <option value="fullscreen">Повноекранний (як на Головній)</option>
                                <option value="gradient">Градієнт на всю ширину</option>
                                <option value="image">Фонове зображення</option>
                                <option value="minimal">Мінімалістичний (у контейнері)</option>
                            </select>
                        </Field>
                        <Field label="Заголовок (H1)">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підзаголовок">
                            <textarea
                                rows={3}
                                value={str('subtitle')}
                                onChange={(e) => set({ subtitle: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Бейдж (надзаголовок)">
                                <input
                                    type="text"
                                    value={str('badgeText')}
                                    onChange={(e) => set({ badgeText: e.target.value })}
                                    className={inputCls}
                                />
                            </Field>
                            <Field label="Іконка">
                                <IconSelect value={str('badgeIcon')} onChange={(v) => set({ badgeIcon: v })} />
                            </Field>
                        </div>
                        {(variant === 'gradient' || variant === 'minimal') && (
                            <Field label="Колір-акцент">
                                <ColorSelect value={str('accentColor')} onChange={(v) => set({ accentColor: v })} />
                            </Field>
                        )}
                        {(variant === 'fullscreen' || variant === 'image') && (
                            <div className="space-y-2.5 border-t border-slate-800 pt-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-300">
                                        Фонові фото / слайдшоу ({bgImages.length})
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setBgImages([...bgImages, { externalUrl: '' }])}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs text-sky-300 hover:bg-slate-700"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Додати фото
                                    </button>
                                </div>

                                {bgImages.length > 1 && (
                                    <Field label="Інтервал зміни фото (секунд)">
                                        <input
                                            type="number"
                                            min={2}
                                            max={30}
                                            value={Number(block.slideInterval ?? 5)}
                                            onChange={(e) =>
                                                set({
                                                    slideInterval: Math.max(
                                                        2,
                                                        Math.min(30, Number(e.target.value) || 5),
                                                    ),
                                                })
                                            }
                                            className={inputCls}
                                        />
                                    </Field>
                                )}

                                {uploadError && (
                                    <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                                        {uploadError}
                                    </div>
                                )}

                                {bgImages.map((im, i) => {
                                    const mediaUrl =
                                        im.media && typeof im.media === 'object' && typeof im.media.url === 'string'
                                            ? im.media.url
                                            : ''
                                    const previewSrc = mediaUrl || (im.externalUrl || '').trim()

                                    return (
                                        <div
                                            key={i}
                                            className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-slate-400">
                                                    Фото #{i + 1}
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        disabled={i === 0}
                                                        onClick={() => moveBgImage(i, i - 1)}
                                                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                        title="Вгору"
                                                    >
                                                        <ArrowUp className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={i === bgImages.length - 1}
                                                        onClick={() => moveBgImage(i, i + 1)}
                                                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                        title="Вниз"
                                                    >
                                                        <ArrowDown className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setBgImages(bgImages.filter((_, idx) => idx !== i))
                                                        }
                                                        className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                                        title="Видалити фото"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2.5">
                                                {previewSrc && (
                                                    <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={previewSrc}
                                                            alt=""
                                                            className="h-full w-full object-cover"
                                                        />
                                                    </div>
                                                )}
                                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600/20 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-blue-600/30">
                                                    <Upload className="h-3.5 w-3.5" />
                                                    <span>
                                                        {uploadingIdx === i
                                                            ? 'Завантаження...'
                                                            : previewSrc
                                                              ? 'Змінити фото'
                                                              : 'Завантажити фото'}
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        disabled={uploadingIdx !== null}
                                                        onChange={(e) => {
                                                            const f = e.target.files?.[0]
                                                            e.target.value = ''
                                                            if (f) void handleUploadHeroPhoto(i, f)
                                                        }}
                                                    />
                                                </label>
                                            </div>

                                            <input
                                                type="text"
                                                value={im.externalUrl || ''}
                                                onChange={(e) => {
                                                    const val = e.target.value
                                                    const next = [...bgImages]
                                                    next[i] = {
                                                        ...next[i],
                                                        externalUrl: val,
                                                        ...(val.trim() ? { media: null } : {}),
                                                    }
                                                    setBgImages(next)
                                                }}
                                                placeholder="Або URL / шлях (напр. /hero-contact-us.webp)"
                                                className={`${inputCls} text-xs`}
                                            />
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                        {(() => {
                            const heroButtons = parseHeroButtons(
                                block as {
                                    buttonsData?: string | null
                                    ctaLabel?: string | null
                                    ctaHref?: string | null
                                    secondaryCtaLabel?: string | null
                                    secondaryCtaHref?: string | null
                                },
                            )
                            const setHeroButtons = (next: HeroButtonItem[]) => {
                                set({
                                    buttonsData: serializeHeroButtons(next),
                                    ctaLabel: next[0]?.label ?? '',
                                    ctaHref: next[0]?.href ?? '',
                                    secondaryCtaLabel: next[1]?.label ?? '',
                                    secondaryCtaHref: next[1]?.href ?? '',
                                })
                            }
                            const moveHeroButton = (from: number, to: number) => {
                                if (to < 0 || to >= heroButtons.length || from === to) return
                                const next = [...heroButtons]
                                const [moved] = next.splice(from, 1)
                                next.splice(to, 0, moved)
                                setHeroButtons(next)
                            }
                            const updateHeroButton = (idx: number, patch: Partial<HeroButtonItem>) => {
                                const next = [...heroButtons]
                                next[idx] = { ...next[idx], ...patch }
                                setHeroButtons(next)
                            }

                            return (
                                <div className="space-y-2.5 border-t border-slate-800 pt-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-slate-300">
                                            Кнопки банера ({heroButtons.length})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setHeroButtons([
                                                    ...heroButtons,
                                                    {
                                                        label: 'Нова кнопка',
                                                        href: '/',
                                                        style: heroButtons.length === 0 ? 'primary' : 'glass',
                                                        color: 'blue',
                                                        size: 'lg',
                                                        icon: heroButtons.length === 0 ? 'ArrowRight' : '',
                                                    },
                                                ])
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs text-sky-300 hover:bg-slate-700"
                                        >
                                            <Plus className="h-3.5 w-3.5" /> Додати кнопку
                                        </button>
                                    </div>

                                    {heroButtons.length === 0 && (
                                        <div className="rounded-xl border border-dashed border-slate-700 px-3 py-4 text-center text-xs text-slate-400">
                                            Немає кнопок — натисніть «Додати кнопку».
                                        </div>
                                    )}

                                    {heroButtons.map((btn, i) => (
                                        <div
                                            key={i}
                                            className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-slate-400">
                                                    Кнопка #{i + 1}
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        disabled={i === 0}
                                                        onClick={() => moveHeroButton(i, i - 1)}
                                                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                        title="Вгору"
                                                    >
                                                        <ArrowUp className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={i === heroButtons.length - 1}
                                                        onClick={() => moveHeroButton(i, i + 1)}
                                                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                        title="Вниз"
                                                    >
                                                        <ArrowDown className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setHeroButtons(heroButtons.filter((_, idx) => idx !== i))
                                                        }
                                                        className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                                        title="Видалити кнопку"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2.5">
                                                <Field label="Текст кнопки">
                                                    <input
                                                        type="text"
                                                        value={btn.label}
                                                        onChange={(e) => updateHeroButton(i, { label: e.target.value })}
                                                        placeholder="Дізнатися більше"
                                                        className={inputCls}
                                                    />
                                                </Field>
                                                <Field label="Посилання">
                                                    <input
                                                        type="text"
                                                        value={btn.href}
                                                        onChange={(e) => updateHeroButton(i, { href: e.target.value })}
                                                        placeholder="/contacts"
                                                        className={inputCls}
                                                    />
                                                </Field>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2.5">
                                                <Field label="Стиль">
                                                    <select
                                                        value={btn.style ?? 'primary'}
                                                        onChange={(e) =>
                                                            updateHeroButton(i, {
                                                                style: e.target.value as HeroButtonStyle,
                                                            })
                                                        }
                                                        className={inputCls}
                                                    >
                                                        <option value="primary">Заливка (основна)</option>
                                                        <option value="glass">Скляна (прозора)</option>
                                                        <option value="white">Біла</option>
                                                        <option value="outline">Контур</option>
                                                    </select>
                                                </Field>
                                                <Field label="Колір">
                                                    <select
                                                        value={btn.color ?? 'blue'}
                                                        onChange={(e) =>
                                                            updateHeroButton(i, {
                                                                color: e.target.value as HeroButtonColor,
                                                            })
                                                        }
                                                        className={inputCls}
                                                    >
                                                        <option value="blue">Синій</option>
                                                        <option value="emerald">Зелений</option>
                                                        <option value="amber">Бурштиновий</option>
                                                        <option value="rose">Червоний</option>
                                                        <option value="purple">Фіолетовий</option>
                                                        <option value="cyan">Блакитний</option>
                                                        <option value="slate">Сірий</option>
                                                    </select>
                                                </Field>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2.5">
                                                <Field label="Розмір">
                                                    <select
                                                        value={btn.size ?? 'lg'}
                                                        onChange={(e) =>
                                                            updateHeroButton(i, {
                                                                size: e.target.value as HeroButtonSize,
                                                            })
                                                        }
                                                        className={inputCls}
                                                    >
                                                        <option value="lg">Великий (L)</option>
                                                        <option value="md">Звичайний (M)</option>
                                                        <option value="sm">Компактний (S)</option>
                                                    </select>
                                                </Field>
                                                <Field label="Іконка">
                                                    <select
                                                        value={btn.icon ?? ''}
                                                        onChange={(e) => updateHeroButton(i, { icon: e.target.value })}
                                                        className={inputCls}
                                                    >
                                                        <option value="">Без іконки</option>
                                                        <option value="ArrowRight">Стрілка →</option>
                                                        {ICON_OPTIONS.map((opt) => (
                                                            <option key={opt.value} value={opt.value}>
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </Field>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )
                        })()}

                        {variant === 'fullscreen' && (
                            <div className="space-y-2.5 border-t border-slate-800 pt-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-300">
                                        Нижні плашки ({highlights.length})
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            set({
                                                highlights: [...highlights, { value: 'Нове', label: 'Короткий підпис' }],
                                            })
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs text-sky-300 hover:bg-slate-700"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Додати
                                    </button>
                                </div>
                                {highlights.map((h, i) => (
                                    <div
                                        key={i}
                                        className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-slate-400">
                                                Плашка #{i + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={i === 0}
                                                    onClick={() => moveHighlight(i, i - 1)}
                                                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    title="Вгору"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={i === highlights.length - 1}
                                                    onClick={() => moveHighlight(i, i + 1)}
                                                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    title="Вниз"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        set({ highlights: highlights.filter((_, idx) => idx !== i) })
                                                    }
                                                    className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                                    title="Видалити плашку"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                        <input
                                            type="text"
                                            value={h.value}
                                            onChange={(e) => {
                                                const next = [...highlights]
                                                next[i] = { ...next[i], value: e.target.value }
                                                set({ highlights: next })
                                            }}
                                            placeholder="Заголовок / значення (напр. з 1951)"
                                            className={inputCls}
                                        />
                                        <textarea
                                            rows={2}
                                            value={h.label}
                                            onChange={(e) => {
                                                const next = [...highlights]
                                                next[i] = { ...next[i], label: e.target.value }
                                                set({ highlights: next })
                                            }}
                                            placeholder="Підпис / текст плашки"
                                            className={inputCls}
                                        />
                                    </div>
                                ))}
                            </div>
                        )}

                        {badges.length > 0 && (
                            <div className="space-y-2 border-t border-slate-800 pt-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-300">Мітки під описом</span>
                                    <button
                                        type="button"
                                        onClick={() => set({ badges: [...badges, { text: 'Нова мітка' }] })}
                                        className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-xs text-sky-300 hover:bg-slate-700"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Додати
                                    </button>
                                </div>
                                {badges.map((b, i) => (
                                    <div key={i} className="flex gap-2">
                                        <input
                                            type="text"
                                            value={b.text}
                                            onChange={(e) => {
                                                const next = [...badges]
                                                next[i] = { text: e.target.value }
                                                set({ badges: next })
                                            }}
                                            className={`${inputCls} flex-1`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => set({ badges: badges.filter((_, idx) => idx !== i) })}
                                            className="rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )
            }

            case 'sidebarDirectory': {
                type SubLink = { label: string; href: string }
                type EntryItem = {
                    title: string
                    description?: string
                    href?: string
                    tag?: string
                    subLinks?: SubLink[]
                }
                type TabItem = {
                    title: string
                    icon?: string
                    badge?: string
                    description?: string
                    href?: string
                    items?: EntryItem[]
                }

                const tabs = arr<TabItem>('tabs')
                const activeIdx = tabs.length > 0 ? Math.min(sidebarTabIdx, tabs.length - 1) : 0
                const currentTab = tabs[activeIdx]
                const currentItems = Array.isArray(currentTab?.items) ? currentTab.items : []

                const updateTab = (idx: number, patch: Partial<TabItem>) => {
                    const next = [...tabs]
                    next[idx] = { ...next[idx], ...patch }
                    set({ tabs: next })
                }

                const moveTab = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= tabs.length) return
                    const next = [...tabs]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    set({ tabs: next })
                    if (activeIdx === idx) setSidebarTabIdx(target)
                    else if (activeIdx === target) setSidebarTabIdx(idx)
                }

                const deleteTab = (idx: number) => {
                    const next = tabs.filter((_, i) => i !== idx)
                    set({ tabs: next })
                    setSidebarTabIdx(Math.max(0, Math.min(activeIdx, next.length - 1)))
                }

                const updateItem = (itemIdx: number, patch: Partial<EntryItem>) => {
                    const nextItems = [...currentItems]
                    nextItems[itemIdx] = { ...nextItems[itemIdx], ...patch }
                    updateTab(activeIdx, { items: nextItems })
                }

                const moveItem = (itemIdx: number, dir: -1 | 1) => {
                    const target = itemIdx + dir
                    if (target < 0 || target >= currentItems.length) return
                    const nextItems = [...currentItems]
                    ;[nextItems[itemIdx], nextItems[target]] = [nextItems[target], nextItems[itemIdx]]
                    updateTab(activeIdx, { items: nextItems })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок секції (необов’язково)">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                placeholder="Напр. Коледж"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Опис секції (необов’язково)">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-1 gap-3">
                            <Field label="Фон секції">
                                <BgSelect value={str('background') || 'muted'} onChange={(v) => set({ background: v })} />
                            </Field>
                            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                                <input
                                    type="checkbox"
                                    checked={block.showSearch !== false}
                                    onChange={(e) => set({ showSearch: e.target.checked })}
                                    className="h-4 w-4 rounded accent-blue-600"
                                />
                                <span>Показувати рядок пошуку по вкладках</span>
                            </label>
                        </div>

                        {/* Перелік вкладок з додаванням, сортуванням і видаленням */}
                        <div className="space-y-2.5 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Вкладки ({tabs.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const next = [
                                            ...tabs,
                                            {
                                                title: `Нова вкладка ${tabs.length + 1}`,
                                                icon: 'Folder',
                                                badge: '',
                                                description: 'Опис нової вкладки',
                                                items: [{ title: 'Новий підрозділ', description: '', href: '' }],
                                            },
                                        ]
                                        set({ tabs: next })
                                        setSidebarTabIdx(next.length - 1)
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати вкладку
                                </button>
                            </div>

                            <div className="space-y-1.5">
                                {tabs.map((t, idx) => (
                                    <div
                                        key={idx}
                                        className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 transition ${
                                            idx === activeIdx
                                                ? 'border-blue-500 bg-blue-950/35'
                                                : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setSidebarTabIdx(idx)}
                                            className="min-w-0 flex-1 cursor-pointer text-left"
                                        >
                                            <div className="truncate text-xs font-semibold text-white">
                                                {idx + 1}. {t.title || 'Без назви'}
                                            </div>
                                            <div className="text-[11px] text-slate-400">
                                                {(t.items ?? []).length} підрозділів
                                            </div>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => moveTab(idx, -1)}
                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                            title="Вище"
                                        >
                                            <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === tabs.length - 1}
                                            onClick={() => moveTab(idx, 1)}
                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                            title="Нижче"
                                        >
                                            <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => deleteTab(idx)}
                                            className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                            title="Видалити вкладку"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Редактор вибраної вкладки */}
                        {currentTab && (
                            <div className="space-y-3 border-t border-slate-800 pt-4">
                                <div className="text-xs font-bold tracking-wider text-emerald-400 uppercase">
                                    Налаштування вкладки #{activeIdx + 1}
                                </div>

                                <Field label="Назва вкладки">
                                    <input
                                        type="text"
                                        value={currentTab.title}
                                        onChange={(e) => updateTab(activeIdx, { title: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>

                                <div className="grid grid-cols-2 gap-2">
                                    <Field label="Іконка">
                                        <IconSelect
                                            value={currentTab.icon || 'Folder'}
                                            onChange={(v) => updateTab(activeIdx, { icon: v })}
                                        />
                                    </Field>
                                    <Field label="Бейдж">
                                        <input
                                            type="text"
                                            value={currentTab.badge || ''}
                                            onChange={(e) => updateTab(activeIdx, { badge: e.target.value })}
                                            placeholder="Необов’язково"
                                            className={inputCls}
                                        />
                                    </Field>
                                </div>

                                <Field label="Опис вкладки">
                                    <textarea
                                        rows={2}
                                        value={currentTab.description || ''}
                                        onChange={(e) => updateTab(activeIdx, { description: e.target.value })}
                                        className={inputCls}
                                    />
                                </Field>

                                <Field label="Перехід на сторінку при натисканні (необов’язково)">
                                    <div className="space-y-1.5">
                                        <input
                                            type="text"
                                            value={currentTab.href || ''}
                                            onChange={(e) => updateTab(activeIdx, { href: e.target.value })}
                                            placeholder="/about-us/administration або https://... (порожньо = показати підрозділи)"
                                            className={inputCls}
                                        />
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSubpageTarget({
                                                        initialTitle: currentTab.title,
                                                        onApply: (res) => {
                                                            const nextTabs = [...tabs]
                                                            nextTabs[activeIdx] = {
                                                                ...currentTab,
                                                                href: res.href,
                                                            }
                                                            const nextBlock = { ...block, tabs: nextTabs }
                                                            onChange(nextBlock)
                                                            if (res.openNow) {
                                                                openSubpageForEdit(res.href, nextBlock)
                                                            }
                                                        },
                                                    })
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-500/50 bg-emerald-600/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                            >
                                                <FilePlus2 className="h-3 w-3" />
                                                <span>+ Нова сторінка</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPdfTarget(() => (doc: PickedDocument) => {
                                                        updateTab(activeIdx, { href: doc.href })
                                                    })
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-500/50 bg-blue-600/20 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-blue-600 hover:text-white"
                                            >
                                                <FileText className="h-3 w-3" />
                                                <span>Файл з бази</span>
                                            </button>
                                            {canOpenForEdit(currentTab.href) && (
                                                <button
                                                    type="button"
                                                    onClick={() => openSubpageForEdit(currentTab.href!)}
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                                                >
                                                    <ExternalLink className="h-3 w-3" />
                                                    <span>Редагувати сторінку</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </Field>

                                {/* Підрозділи / посилання / файли всередині вкладки */}
                                <div className="space-y-2.5 border-t border-slate-800 pt-3">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                        <span className="text-xs font-semibold text-slate-300">
                                            Підрозділи / файли ({currentItems.length})
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPdfTarget(() => (doc: PickedDocument) => {
                                                        updateTab(activeIdx, {
                                                            items: [
                                                                ...currentItems,
                                                                {
                                                                    title: doc.title,
                                                                    href: doc.href,
                                                                    tag: 'Документ',
                                                                    description: '',
                                                                },
                                                            ],
                                                        })
                                                    })
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-blue-600 hover:text-white"
                                            >
                                                <FileText className="h-3 w-3" />
                                                <span>+ Файл з бази</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateTab(activeIdx, {
                                                        items: [
                                                            ...currentItems,
                                                            {
                                                                title: `Новий підрозділ ${currentItems.length + 1}`,
                                                                description: '',
                                                                href: '',
                                                                tag: '',
                                                            },
                                                        ],
                                                    })
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-500"
                                            >
                                                <Plus className="h-3 w-3" /> Пункт
                                            </button>
                                        </div>
                                    </div>

                                    {currentItems.map((item, itemIdx) => {
                                        const subLinks = Array.isArray(item.subLinks) ? item.subLinks : []
                                        return (
                                            <div
                                                key={itemIdx}
                                                className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] font-semibold text-slate-400">
                                                        Пункт #{itemIdx + 1}
                                                    </span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            disabled={itemIdx === 0}
                                                            onClick={() => moveItem(itemIdx, -1)}
                                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                        >
                                                            <ArrowUp className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={itemIdx === currentItems.length - 1}
                                                            onClick={() => moveItem(itemIdx, 1)}
                                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                        >
                                                            <ArrowDown className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateTab(activeIdx, {
                                                                    items: currentItems.filter((_, i) => i !== itemIdx),
                                                                })
                                                            }
                                                            className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <input
                                                    type="text"
                                                    value={item.title}
                                                    onChange={(e) => updateItem(itemIdx, { title: e.target.value })}
                                                    placeholder="Назва підрозділу"
                                                    className={`${inputCls} py-1.5 text-xs`}
                                                />

                                                <textarea
                                                    rows={2}
                                                    value={item.description || ''}
                                                    onChange={(e) => updateItem(itemIdx, { description: e.target.value })}
                                                    placeholder="Короткий опис (необов’язково)"
                                                    className={`${inputCls} py-1.5 text-xs`}
                                                />

                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <input
                                                        type="text"
                                                        value={item.href || ''}
                                                        onChange={(e) => updateItem(itemIdx, { href: e.target.value })}
                                                        placeholder="Посилання /documents/ID або /courses"
                                                        className={`${inputCls} min-w-[140px] flex-1 py-1.5 text-xs`}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setPdfTarget(() => (doc: PickedDocument) => {
                                                                const shouldFill =
                                                                    !item.title?.trim() ||
                                                                    item.title.startsWith('Новий підрозділ')
                                                                updateItem(itemIdx, {
                                                                    href: doc.href,
                                                                    ...(shouldFill ? { title: doc.title } : {}),
                                                                })
                                                            })
                                                        }
                                                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-blue-500/50 bg-blue-600/20 px-2 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-blue-600 hover:text-white"
                                                    >
                                                        <Plus className="h-3 w-3" />
                                                        <span>Файл</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setSubpageTarget({
                                                                initialTitle: item.title,
                                                                onApply: (res) => {
                                                                    const shouldFill =
                                                                        !item.title?.trim() ||
                                                                        item.title.startsWith('Новий підрозділ')
                                                                    const nextItems = [...currentItems]
                                                                    nextItems[itemIdx] = {
                                                                        ...nextItems[itemIdx],
                                                                        href: res.href,
                                                                        ...(shouldFill ? { title: res.title } : {}),
                                                                    }
                                                                    const nextTabs = [...tabs]
                                                                    nextTabs[activeIdx] = {
                                                                        ...currentTab,
                                                                        items: nextItems,
                                                                    }
                                                                    const nextBlock = { ...block, tabs: nextTabs }
                                                                    onChange(nextBlock)
                                                                    if (res.openNow) {
                                                                        openSubpageForEdit(res.href, nextBlock)
                                                                    }
                                                                },
                                                            })
                                                        }
                                                        title="Створити нову сторінку (напр. з документами) і прив’язати сюди"
                                                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-emerald-500/50 bg-emerald-600/20 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                                    >
                                                        <FilePlus2 className="h-3 w-3" />
                                                        <span>Сторінка</span>
                                                    </button>
                                                    {canOpenForEdit(item.href) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openSubpageForEdit(item.href!)}
                                                            title="Відкрити цю сторінку у конструкторі, щоб наповнити її"
                                                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                                                        >
                                                            <ExternalLink className="h-3 w-3" />
                                                            <span>Наповнити</span>
                                                        </button>
                                                    )}
                                                </div>

                                                {/* Вкладені файли 3-го рівня */}
                                                <div className="space-y-1.5 border-t border-slate-800/80 pt-2">
                                                    <div className="flex flex-wrap items-center justify-between gap-1">
                                                        <span className="text-[11px] text-slate-400">
                                                            Вкладені файли ({subLinks.length})
                                                        </span>
                                                        <div className="flex gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setPdfTarget(() => (doc: PickedDocument) => {
                                                                        updateItem(itemIdx, {
                                                                            subLinks: [
                                                                                ...subLinks,
                                                                                { label: doc.title, href: doc.href },
                                                                            ],
                                                                        })
                                                                    })
                                                                }
                                                                className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-blue-600 hover:text-white"
                                                            >
                                                                + Файл
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    updateItem(itemIdx, {
                                                                        subLinks: [
                                                                            ...subLinks,
                                                                            { label: 'Документ', href: '/documents' },
                                                                        ],
                                                                    })
                                                                }
                                                                className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
                                                            >
                                                                + Посилання
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {subLinks.map((sub, sIdx) => (
                                                        <div key={sIdx} className="flex items-center gap-1">
                                                            <input
                                                                type="text"
                                                                value={sub.label}
                                                                onChange={(e) => {
                                                                    const nextSub = [...subLinks]
                                                                    nextSub[sIdx] = {
                                                                        ...nextSub[sIdx],
                                                                        label: e.target.value,
                                                                    }
                                                                    updateItem(itemIdx, { subLinks: nextSub })
                                                                }}
                                                                placeholder="Назва"
                                                                className={`${inputCls} w-1/2 py-1 text-[11px]`}
                                                            />
                                                            <input
                                                                type="text"
                                                                value={sub.href}
                                                                onChange={(e) => {
                                                                    const nextSub = [...subLinks]
                                                                    nextSub[sIdx] = {
                                                                        ...nextSub[sIdx],
                                                                        href: e.target.value,
                                                                    }
                                                                    updateItem(itemIdx, { subLinks: nextSub })
                                                                }}
                                                                placeholder="/documents/1"
                                                                className={`${inputCls} flex-1 py-1 text-[11px]`}
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    updateItem(itemIdx, {
                                                                        subLinks: subLinks.filter((_, j) => j !== sIdx),
                                                                    })
                                                                }
                                                                className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                            >
                                                                <Trash2 className="h-3 w-3" />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )
            }

            case 'expandableCards': {
                const categories = arr<{
                    title: string
                    description?: string
                    icon?: string
                    defaultExpanded?: boolean
                    links?: Array<{ title: string; href: string }>
                }>('categories')

                const updateCat = (idx: number, patch: Record<string, unknown>) => {
                    const next = [...categories]
                    next[idx] = { ...next[idx], ...patch }
                    set({ categories: next })
                }

                const moveCat = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= categories.length) return
                    const next = [...categories]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    set({ categories: next })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок секції (необов’язково)">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                placeholder="Напр. Здобувачам освіти"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підзаголовок секції (необов’язково)">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Фон секції">
                            <BgSelect value={str('background') || 'muted'} onChange={(v) => set({ background: v })} />
                        </Field>

                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Розкладні картки ({categories.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            categories: [
                                                ...categories,
                                                {
                                                    title: `Новий розділ ${categories.length + 1}`,
                                                    description: 'Короткий опис розділу',
                                                    icon: 'Calendar',
                                                    defaultExpanded: true,
                                                    links: [{ title: 'Перший підрозділ', href: '/documents' }],
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати картку
                                </button>
                            </div>

                            {categories.map((cat, idx) => {
                                const catLinks = Array.isArray(cat.links) ? cat.links : []
                                return (
                                    <div
                                        key={idx}
                                        className={`space-y-3 rounded-xl border p-3.5 ${
                                            focusedCardIndex === idx
                                                ? 'border-blue-500 bg-blue-950/25'
                                                : 'border-slate-800 bg-slate-900/60'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-slate-300">
                                                Картка #{idx + 1} ({catLinks.length} підрозділів)
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={idx === 0}
                                                    onClick={() => moveCat(idx, -1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={idx === categories.length - 1}
                                                    onClick={() => moveCat(idx, 1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        set({ categories: categories.filter((_, i) => i !== idx) })
                                                    }
                                                    className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <input
                                            type="text"
                                            value={cat.title}
                                            onChange={(e) => updateCat(idx, { title: e.target.value })}
                                            placeholder="Назва картки (напр. Розклад та графіки)"
                                            className={inputCls}
                                        />
                                        <textarea
                                            rows={2}
                                            value={cat.description || ''}
                                            onChange={(e) => updateCat(idx, { description: e.target.value })}
                                            placeholder="Опис усередині розгорнутої картки"
                                            className={inputCls}
                                        />
                                        <div className="grid grid-cols-1 gap-2">
                                            <IconSelect
                                                value={cat.icon || 'Calendar'}
                                                onChange={(v) => updateCat(idx, { icon: v })}
                                            />
                                        </div>
                                        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(cat.defaultExpanded)}
                                                onChange={(e) =>
                                                    updateCat(idx, { defaultExpanded: e.target.checked })
                                                }
                                                className="h-4 w-4 rounded accent-blue-600"
                                            />
                                            <span>Розгорнута за замовчуванням</span>
                                        </label>

                                        {/* Підрозділи всередині картки */}
                                        <div className="space-y-2 border-t border-slate-800 pt-2.5">
                                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                <span className="text-[11px] font-semibold text-slate-400">
                                                    Підрозділи / посилання
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setPdfTarget(() => (doc: PickedDocument) => {
                                                                updateCat(idx, {
                                                                    links: [
                                                                        ...catLinks,
                                                                        { title: doc.title, href: doc.href },
                                                                    ],
                                                                })
                                                            })
                                                        }
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-500/50 bg-blue-600/20 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-blue-600 hover:text-white"
                                                    >
                                                        <FileText className="h-3 w-3" />
                                                        <span>+ Файл</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateCat(idx, {
                                                                links: [
                                                                    ...catLinks,
                                                                    { title: 'Новий підрозділ', href: '' },
                                                                ],
                                                            })
                                                        }
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                                                    >
                                                        <Plus className="h-3 w-3" />
                                                        <span>Пункт</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {catLinks.map((lnk, lIdx) => (
                                                <div
                                                    key={lIdx}
                                                    className="space-y-1.5 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <input
                                                            type="text"
                                                            value={lnk.title}
                                                            onChange={(e) => {
                                                                const nextLinks = [...catLinks]
                                                                nextLinks[lIdx] = {
                                                                    ...nextLinks[lIdx],
                                                                    title: e.target.value,
                                                                }
                                                                updateCat(idx, { links: nextLinks })
                                                            }}
                                                            placeholder="Назва підрозділу"
                                                            className={`${inputCls} flex-1 py-1.5 text-xs`}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateCat(idx, {
                                                                    links: catLinks.filter((_, j) => j !== lIdx),
                                                                })
                                                            }
                                                            className="rounded p-1.5 text-red-400 hover:bg-red-950/50"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <input
                                                            type="text"
                                                            value={lnk.href}
                                                            onChange={(e) => {
                                                                const nextLinks = [...catLinks]
                                                                nextLinks[lIdx] = {
                                                                    ...nextLinks[lIdx],
                                                                    href: e.target.value,
                                                                }
                                                                updateCat(idx, { links: nextLinks })
                                                            }}
                                                            placeholder="/students/schedule або /documents/12"
                                                            className={`${inputCls} min-w-[140px] flex-1 py-1.5 text-xs`}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setPdfTarget(() => (doc: PickedDocument) => {
                                                                    const nextLinks = [...catLinks]
                                                                    const shouldFill =
                                                                        !nextLinks[lIdx].title?.trim() ||
                                                                        nextLinks[lIdx].title === 'Новий підрозділ'
                                                                    nextLinks[lIdx] = {
                                                                        ...nextLinks[lIdx],
                                                                        href: doc.href,
                                                                        ...(shouldFill ? { title: doc.title } : {}),
                                                                    }
                                                                    updateCat(idx, { links: nextLinks })
                                                                })
                                                            }
                                                            title="Обрати PDF / Word / Excel / PowerPoint із бази"
                                                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-blue-500/50 bg-blue-600/20 px-2 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-blue-600 hover:text-white"
                                                        >
                                                            <Plus className="h-3 w-3" />
                                                            <span>Файл</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setSubpageTarget({
                                                                    initialTitle: lnk.title,
                                                                    onApply: (res) => {
                                                                        const nextLinks = [...catLinks]
                                                                        const shouldFill =
                                                                            !nextLinks[lIdx].title?.trim() ||
                                                                            nextLinks[lIdx].title === 'Новий підрозділ'
                                                                        nextLinks[lIdx] = {
                                                                            ...nextLinks[lIdx],
                                                                            href: res.href,
                                                                            ...(shouldFill ? { title: res.title } : {}),
                                                                        }
                                                                        const nextCats = [...categories]
                                                                        nextCats[idx] = {
                                                                            ...nextCats[idx],
                                                                            links: nextLinks,
                                                                        }
                                                                        const nextBlock = { ...block, categories: nextCats }
                                                                        onChange(nextBlock)
                                                                        if (res.openNow) {
                                                                            openSubpageForEdit(res.href, nextBlock)
                                                                        }
                                                                    },
                                                                })
                                                            }
                                                            title="Створити нову сторінку (напр. з документами) і прив’язати сюди"
                                                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-emerald-500/50 bg-emerald-600/20 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                                        >
                                                            <FilePlus2 className="h-3 w-3" />
                                                            <span>Сторінка</span>
                                                        </button>
                                                        {canOpenForEdit(lnk.href) && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openSubpageForEdit(lnk.href)}
                                                                title="Відкрити цю сторінку у конструкторі, щоб наповнити її"
                                                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                                                            >
                                                                <ExternalLink className="h-3 w-3" />
                                                                <span>Наповнити</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            }

            case 'cardGrid': {
                const cards = arr<{
                    title: string
                    description?: string
                    icon?: string
                    color?: string
                    href?: string
                    bullets?: Array<{ text: string }>
                }>('cards')
                const blockName = str('blockName')
                const mergedLinks = parseMergedCardLinks(blockName)

                const updateCard = (idx: number, patch: Record<string, unknown>) => {
                    const next = [...cards]
                    next[idx] = { ...next[idx], ...patch }
                    set({ cards: next })
                }

                const moveCard = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= cards.length) return
                    const next = [...cards]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    set({
                        cards: next,
                        blockName: remapAccordionOnMove(blockName, idx, target, cards.length),
                    })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок секції">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Опис секції">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Колонок">
                                <select
                                    value={str('columns') || '3'}
                                    onChange={(e) => set({ columns: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="1">1 колонка</option>
                                    <option value="2">2 колонки</option>
                                    <option value="3">3 колонки</option>
                                    <option value="4">4 колонки</option>
                                </select>
                            </Field>
                            <Field label="Фон секції">
                                <BgSelect value={str('background') || 'transparent'} onChange={(v) => set({ background: v })} />
                            </Field>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Іконка заголовка">
                                <IconSelect
                                    value={str('sectionIcon')}
                                    onChange={(v) => set({ sectionIcon: v })}
                                />
                            </Field>
                            <Field label="Колір іконки заголовка">
                                <ColorSelect
                                    value={str('sectionColor') || 'blue'}
                                    onChange={(v) => set({ sectionColor: v })}
                                />
                            </Field>
                        </div>

                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Картки ({cards.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            cards: [
                                                ...cards,
                                                {
                                                    title: `Нова картка ${cards.length + 1}`,
                                                    description: 'Опис картки',
                                                    icon: 'FileText',
                                                    color: 'blue',
                                                    href: '',
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати картку
                                </button>
                            </div>

                            {cards.map((card, idx) => {
                                const isMergedCard = mergedLinks.has(idx) || mergedLinks.has(idx + 1)
                                const isLinkedToNext = mergedLinks.has(idx + 1)
                                return (
                                    <div key={idx} className="space-y-2.5">
                                        <div
                                            className={`space-y-2.5 rounded-xl border p-3.5 ${
                                                focusedCardIndex === idx
                                                    ? 'border-blue-500 bg-blue-950/25'
                                                    : isMergedCard
                                                      ? 'border-blue-500/45 bg-slate-900/75'
                                                      : 'border-slate-800 bg-slate-900/60'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-semibold text-slate-300">
                                                        Картка #{idx + 1}
                                                    </span>
                                                    {isMergedCard && (
                                                        <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] font-medium text-blue-300">
                                                            Об’єднано
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        disabled={idx === 0}
                                                        onClick={() => moveCard(idx, -1)}
                                                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    >
                                                        <ArrowUp className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={idx === cards.length - 1}
                                                        onClick={() => moveCard(idx, 1)}
                                                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    >
                                                        <ArrowDown className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const afterMerge = remapMergedLinksOnDelete(
                                                                blockName,
                                                                idx,
                                                                cards.length,
                                                            )
                                                            set({
                                                                cards: cards.filter((_, i) => i !== idx),
                                                                blockName: remapAccordionOnDelete(
                                                                    afterMerge,
                                                                    idx,
                                                                    cards.length,
                                                                ),
                                                            })
                                                        }}
                                                        className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                            <input
                                                type="text"
                                                value={card.title}
                                                onChange={(e) => updateCard(idx, { title: e.target.value })}
                                                placeholder="Заголовок картки"
                                                className={inputCls}
                                            />
                                            <textarea
                                                rows={2}
                                                value={card.description || ''}
                                                onChange={(e) => updateCard(idx, { description: e.target.value })}
                                                placeholder="Опис картки"
                                                className={inputCls}
                                            />
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <input
                                                    type="text"
                                                    value={card.href || ''}
                                                    onChange={(e) => updateCard(idx, { href: e.target.value })}
                                                    placeholder="Посилання (напр. /documents/12 або /entrants/...)"
                                                    className={`${inputCls} min-w-[150px] flex-1`}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPdfTarget(() => (doc: PickedDocument) => {
                                                            const shouldFillTitle =
                                                                !card.title?.trim() || card.title.startsWith('Нова картка')
                                                            updateCard(idx, {
                                                                href: doc.href,
                                                                ...(shouldFillTitle ? { title: doc.title } : {}),
                                                            })
                                                        })
                                                    }
                                                    title="Обрати файл із бази (PDF, Word, Excel, PowerPoint)"
                                                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-blue-600 hover:text-white"
                                                >
                                                    <Plus className="h-3.5 w-3.5" />
                                                    <span>Файл</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setSubpageTarget({
                                                            initialTitle: card.title,
                                                            onApply: (res) => {
                                                                const shouldFillTitle =
                                                                    !card.title?.trim() ||
                                                                    card.title.startsWith('Нова картка')
                                                                const nextCards = [...cards]
                                                                nextCards[idx] = {
                                                                    ...nextCards[idx],
                                                                    href: res.href,
                                                                    ...(shouldFillTitle ? { title: res.title } : {}),
                                                                }
                                                                const nextBlock = { ...block, cards: nextCards }
                                                                onChange(nextBlock)
                                                                if (res.openNow) {
                                                                    openSubpageForEdit(res.href, nextBlock)
                                                                }
                                                            },
                                                        })
                                                    }
                                                    title="Створити нову сторінку (напр. як «Вступ 2025» з документами) і прив’язати до цієї картки"
                                                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-600/20 px-2.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-600 hover:text-white"
                                                >
                                                    <FilePlus2 className="h-3.5 w-3.5" />
                                                    <span>Сторінка</span>
                                                </button>
                                                {canOpenForEdit(card.href) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openSubpageForEdit(card.href!)}
                                                        title="Відкрити цю сторінку у конструкторі, щоб наповнити її"
                                                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                                                    >
                                                        <ExternalLink className="h-3.5 w-3.5" />
                                                        <span>Наповнити</span>
                                                    </button>
                                                )}
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <IconSelect
                                                    value={card.icon || ''}
                                                    onChange={(v) => updateCard(idx, { icon: v })}
                                                />
                                                <ColorSelect
                                                    value={card.color || 'blue'}
                                                    onChange={(v) => updateCard(idx, { color: v })}
                                                />
                                            </div>
                                            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-xs text-slate-300">
                                                <input
                                                    type="checkbox"
                                                    checked={isCardAccordion(blockName, idx)}
                                                    onChange={() =>
                                                        set({
                                                            blockName: toggleCardAccordion(
                                                                blockName,
                                                                idx,
                                                                cards.length,
                                                            ),
                                                        })
                                                    }
                                                    className="h-3.5 w-3.5 rounded accent-blue-600"
                                                />
                                                <span>Акордеон (розкривається по кліку)</span>
                                            </label>

                                            {(isCardAccordion(blockName, idx) ||
                                                (Array.isArray(card.bullets) && card.bullets.length > 0)) && (() => {
                                                const bullets = Array.isArray(card.bullets) ? card.bullets : []
                                                const updateBullets = (nextBullets: Array<{ text: string }>) =>
                                                    updateCard(idx, { bullets: nextBullets })
                                                const moveBullet = (bIdx: number, dir: -1 | 1) => {
                                                    const target = bIdx + dir
                                                    if (target < 0 || target >= bullets.length) return
                                                    const nextBullets = [...bullets]
                                                    ;[nextBullets[bIdx], nextBullets[target]] = [
                                                        nextBullets[target],
                                                        nextBullets[bIdx],
                                                    ]
                                                    updateBullets(nextBullets)
                                                }

                                                return (
                                                    <div className="space-y-2 border-t border-slate-800 pt-2.5">
                                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                            <span className="text-[11px] font-semibold text-slate-400">
                                                                Записи всередині ({bullets.length})
                                                            </span>
                                                            <div className="flex flex-wrap items-center gap-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPdfTarget(() => (doc: PickedDocument) => {
                                                                            updateBullets([
                                                                                ...bullets,
                                                                                {
                                                                                    text: formatCardBullet(
                                                                                        doc.title,
                                                                                        doc.href,
                                                                                    ),
                                                                                },
                                                                            ])
                                                                        })
                                                                    }
                                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-500/50 bg-blue-600/20 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-blue-600 hover:text-white"
                                                                >
                                                                    <FileText className="h-3 w-3" />
                                                                    <span>+ Файл</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setNewsTarget(() => (news: PickedNews) => {
                                                                            updateBullets([
                                                                                ...bullets,
                                                                                {
                                                                                    text: formatCardBullet(
                                                                                        news.title,
                                                                                        news.href,
                                                                                    ),
                                                                                },
                                                                            ])
                                                                        })
                                                                    }
                                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-600 hover:text-white"
                                                                >
                                                                    <Newspaper className="h-3 w-3" />
                                                                    <span>+ Новина</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        updateBullets([
                                                                            ...bullets,
                                                                            { text: 'Новий запис' },
                                                                        ])
                                                                    }
                                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                                                                >
                                                                    <Plus className="h-3 w-3" />
                                                                    <span>+ Запис</span>
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {bullets.map((b, bIdx) => {
                                                            const parsed = parseCardBullet(b.text)
                                                            return (
                                                                <div
                                                                    key={bIdx}
                                                                    className="space-y-1.5 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5"
                                                                >
                                                                    <div className="flex items-center gap-1">
                                                                        <input
                                                                            type="text"
                                                                            value={parsed.label}
                                                                            onChange={(e) => {
                                                                                const nextBullets = [...bullets]
                                                                                nextBullets[bIdx] = {
                                                                                    text: formatCardBullet(
                                                                                        e.target.value,
                                                                                        parsed.href,
                                                                                    ),
                                                                                }
                                                                                updateBullets(nextBullets)
                                                                            }}
                                                                            placeholder="Текст запису"
                                                                            className={`${inputCls} flex-1 py-1.5 text-xs`}
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            disabled={bIdx === 0}
                                                                            onClick={() => moveBullet(bIdx, -1)}
                                                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                                        >
                                                                            <ArrowUp className="h-3 w-3" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            disabled={bIdx === bullets.length - 1}
                                                                            onClick={() => moveBullet(bIdx, 1)}
                                                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                                        >
                                                                            <ArrowDown className="h-3 w-3" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                updateBullets(
                                                                                    bullets.filter(
                                                                                        (_, j) => j !== bIdx,
                                                                                    ),
                                                                                )
                                                                            }
                                                                            className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                                        >
                                                                            <Trash2 className="h-3.5 w-3.5" />
                                                                        </button>
                                                                    </div>

                                                                    <div className="flex flex-wrap items-center gap-1">
                                                                        <input
                                                                            type="text"
                                                                            value={parsed.href}
                                                                            onChange={(e) => {
                                                                                const nextBullets = [...bullets]
                                                                                nextBullets[bIdx] = {
                                                                                    text: formatCardBullet(
                                                                                        parsed.label,
                                                                                        e.target.value,
                                                                                    ),
                                                                                }
                                                                                updateBullets(nextBullets)
                                                                            }}
                                                                            placeholder="Посилання (необов’язково — залиште порожнім без вкладення)"
                                                                            className={`${inputCls} min-w-[130px] flex-1 py-1.5 text-xs`}
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setPdfTarget(() => (doc: PickedDocument) => {
                                                                                    const nextBullets = [...bullets]
                                                                                    const shouldFill =
                                                                                        !parsed.label.trim() ||
                                                                                        parsed.label === 'Новий запис'
                                                                                    nextBullets[bIdx] = {
                                                                                        text: formatCardBullet(
                                                                                            shouldFill
                                                                                                ? doc.title
                                                                                                : parsed.label,
                                                                                            doc.href,
                                                                                        ),
                                                                                    }
                                                                                    updateBullets(nextBullets)
                                                                                })
                                                                            }
                                                                            className="cursor-pointer rounded bg-blue-600/25 px-2 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-blue-600 hover:text-white"
                                                                        >
                                                                            Файл
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setSubpageTarget({
                                                                                    initialTitle: parsed.label,
                                                                                    onApply: (res) => {
                                                                                        const nextBullets = [...bullets]
                                                                                        const shouldFill =
                                                                                            !parsed.label.trim() ||
                                                                                            parsed.label ===
                                                                                                'Новий запис'
                                                                                        nextBullets[bIdx] = {
                                                                                            text: formatCardBullet(
                                                                                                shouldFill
                                                                                                    ? res.title
                                                                                                    : parsed.label,
                                                                                                res.href,
                                                                                            ),
                                                                                        }
                                                                                        const nextCards = [...cards]
                                                                                        nextCards[idx] = {
                                                                                            ...nextCards[idx],
                                                                                            bullets: nextBullets,
                                                                                        }
                                                                                        const nextBlock = {
                                                                                            ...block,
                                                                                            cards: nextCards,
                                                                                        }
                                                                                        onChange(nextBlock)
                                                                                        if (res.openNow) {
                                                                                            openSubpageForEdit(
                                                                                                res.href,
                                                                                                nextBlock,
                                                                                            )
                                                                                        }
                                                                                    },
                                                                                })
                                                                            }
                                                                            className="cursor-pointer rounded bg-emerald-600/25 px-2 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-600 hover:text-white"
                                                                        >
                                                                            Сторінка
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            )
                                                        })}
                                                    </div>
                                                )
                                            })()}
                                        </div>

                                        {idx < cards.length - 1 && (
                                            <div className="relative flex items-center justify-center py-0.5">
                                                <div
                                                    className={`absolute inset-x-4 top-1/2 h-px -translate-y-1/2 ${
                                                        isLinkedToNext ? 'bg-blue-500/45' : 'bg-slate-800'
                                                    }`}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        set({
                                                            blockName: toggleCardMergeLink(blockName, idx + 1, cards.length),
                                                        })
                                                    }
                                                    title={
                                                        isLinkedToNext
                                                            ? 'Натисніть, щоб роз’єднати картки'
                                                            : 'Об’єднати сусідні картки в одну велику'
                                                    }
                                                    className={
                                                        isLinkedToNext
                                                            ? 'relative z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-500 bg-blue-600/25 px-3 py-1 text-[11px] font-semibold text-blue-300 shadow-sm shadow-blue-500/20 transition hover:bg-blue-600/35'
                                                            : 'relative z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-medium text-slate-400 transition hover:border-blue-500/60 hover:text-blue-300'
                                                    }
                                                >
                                                    {isLinkedToNext ? (
                                                        <>
                                                            <Link2 className="h-3.5 w-3.5" />
                                                            <span>Об’єднано</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Unlink2 className="h-3.5 w-3.5" />
                                                            <span>Об’єднати</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            }

            case 'statsCounter': {
                const items = arr<{ prefix?: string; value: number; suffix?: string; label: string }>('items')
                return (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Стиль">
                                <select
                                    value={str('variant') || 'strip'}
                                    onChange={(e) => set({ variant: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="strip">Стрічка</option>
                                    <option value="cards">Картки</option>
                                </select>
                            </Field>
                            <Field label="Колір цифр">
                                <ColorSelect value={str('accentColor')} onChange={(v) => set({ accentColor: v })} />
                            </Field>
                        </div>
                        <Field label="Заголовок (необов’язково)">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="space-y-2.5 border-t border-slate-800 pt-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">Показники</span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({ items: [...items, { value: 100, suffix: '+', label: 'Новий показник' }] })
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати
                                </button>
                            </div>
                            {items.map((it, i) => (
                                <div key={i} className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            value={it.value}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], value: Number(e.target.value) || 0 }
                                                set({ items: next })
                                            }}
                                            className={`${inputCls} w-1/2`}
                                            placeholder="Число"
                                        />
                                        <input
                                            type="text"
                                            value={it.suffix || ''}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], suffix: e.target.value }
                                                set({ items: next })
                                            }}
                                            className={`${inputCls} w-1/3`}
                                            placeholder="+"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => set({ items: items.filter((_, idx) => idx !== i) })}
                                            className="rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <input
                                        type="text"
                                        value={it.label}
                                        onChange={(e) => {
                                            const next = [...items]
                                            next[i] = { ...next[i], label: e.target.value }
                                            set({ items: next })
                                        }}
                                        placeholder="Підпис"
                                        className={inputCls}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }

            case 'featureSplit': {
                type SplitImage = {
                    media?: { id?: number | string; url?: string; alt?: string } | number | string | null
                    externalUrl?: string
                    alt?: string
                }
                const bullets = arr<{ text: string }>('bullets')
                const images = arr<SplitImage>('images')

                const handleUploadSplitPhoto = async (imgIndex: number, file: File) => {
                    setUploadError(null)
                    setUploadingIdx(imgIndex)
                    try {
                        const fd = new FormData()
                        fd.append('file', file)
                        const res = await fetch('/api/page-builder/news-import', {
                            method: 'POST',
                            body: fd,
                            credentials: 'include',
                        })
                        const data = (await res.json()) as {
                            error?: string
                            media?: { id: number | string; url: string; alt?: string }
                        }
                        if (!res.ok || !data.media) {
                            throw new Error(data.error || 'Не вдалося завантажити фото')
                        }
                        const next = [...images]
                        next[imgIndex] = {
                            ...next[imgIndex],
                            media: {
                                id: data.media.id,
                                url: data.media.url,
                                alt: data.media.alt || next[imgIndex]?.alt || '',
                            },
                            externalUrl: '',
                        }
                        set({ images: next })
                    } catch (err) {
                        setUploadError(err instanceof Error ? err.message : 'Помилка завантаження фото')
                    } finally {
                        setUploadingIdx(null)
                    }
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Опис">
                            <textarea
                                rows={3}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Бейдж">
                                <input
                                    type="text"
                                    value={str('badgeText')}
                                    onChange={(e) => set({ badgeText: e.target.value })}
                                    className={inputCls}
                                />
                            </Field>
                            <Field label="Позиція фото">
                                <select
                                    value={str('imagePosition') || 'right'}
                                    onChange={(e) => set({ imagePosition: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="right">Праворуч</option>
                                    <option value="left">Ліворуч</option>
                                </select>
                            </Field>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Кнопка — текст">
                                <input
                                    type="text"
                                    value={str('ctaLabel')}
                                    onChange={(e) => set({ ctaLabel: e.target.value })}
                                    className={inputCls}
                                />
                            </Field>
                            <Field label="Кнопка — посилання">
                                <input
                                    type="text"
                                    value={str('ctaHref')}
                                    onChange={(e) => set({ ctaHref: e.target.value })}
                                    className={inputCls}
                                />
                            </Field>
                        </div>
                        <div className="space-y-2 border-t border-slate-800 pt-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">Список переваг</span>
                                <button
                                    type="button"
                                    onClick={() => set({ bullets: [...bullets, { text: 'Новий пункт' }] })}
                                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-xs text-sky-300"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати
                                </button>
                            </div>
                            {bullets.map((b, i) => (
                                <div key={i} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={b.text}
                                        onChange={(e) => {
                                            const next = [...bullets]
                                            next[i] = { text: e.target.value }
                                            set({ bullets: next })
                                        }}
                                        className={`${inputCls} flex-1`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => set({ bullets: bullets.filter((_, idx) => idx !== i) })}
                                        className="rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="space-y-2.5 border-t border-slate-800 pt-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">
                                    Фотографії (з ПК або URL з інтернету)
                                </span>
                                {images.length < 4 && (
                                    <button
                                        type="button"
                                        onClick={() => set({ images: [...images, { externalUrl: '', alt: '' }] })}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-1 text-xs text-sky-300 hover:bg-slate-700"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Додати фото
                                    </button>
                                )}
                            </div>

                            {uploadError && (
                                <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                                    {uploadError}
                                </div>
                            )}

                            {images.map((im, i) => {
                                const mediaUrl =
                                    im.media && typeof im.media === 'object' && typeof im.media.url === 'string'
                                        ? im.media.url
                                        : ''
                                const previewSrc = mediaUrl || (im.externalUrl || '').trim()

                                return (
                                    <div
                                        key={i}
                                        className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                {previewSrc && (
                                                    <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={previewSrc}
                                                            alt=""
                                                            className="h-full w-full object-cover"
                                                        />
                                                    </div>
                                                )}
                                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600/20 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-blue-600/30">
                                                    <Upload className="h-3.5 w-3.5" />
                                                    <span>
                                                        {uploadingIdx === i
                                                            ? 'Завантаження...'
                                                            : previewSrc
                                                              ? 'Змінити фото'
                                                              : 'Завантажити фото'}
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        disabled={uploadingIdx !== null}
                                                        onChange={(e) => {
                                                            const f = e.target.files?.[0]
                                                            e.target.value = ''
                                                            if (f) void handleUploadSplitPhoto(i, f)
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => set({ images: images.filter((_, idx) => idx !== i) })}
                                                className="cursor-pointer rounded-lg p-1.5 text-red-400 hover:bg-red-950/50"
                                                title="Видалити фото"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>

                                        <input
                                            type="text"
                                            value={im.externalUrl || ''}
                                            onChange={(e) => {
                                                const val = e.target.value
                                                const next = [...images]
                                                next[i] = {
                                                    ...next[i],
                                                    externalUrl: val,
                                                    ...(val.trim() ? { media: null } : {}),
                                                }
                                                set({ images: next })
                                            }}
                                            placeholder="Або вставте посилання з інтернету (https://... або /шлях)"
                                            className={`${inputCls} text-xs`}
                                        />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            }

            case 'ctaBanner': {
                type CtaBtn = {
                    label: string
                    href: string
                    variant?: 'solid' | 'outline' | 'dark'
                }

                let currentButtons: CtaBtn[] = []
                if (Array.isArray(block.buttons)) {
                    currentButtons = block.buttons as CtaBtn[]
                } else {
                    if (str('primaryLabel') || str('primaryHref')) {
                        currentButtons.push({
                            label: str('primaryLabel'),
                            href: str('primaryHref'),
                            variant: 'solid',
                        })
                    }
                    if (str('secondaryLabel') || str('secondaryHref')) {
                        currentButtons.push({
                            label: str('secondaryLabel'),
                            href: str('secondaryHref'),
                            variant: 'outline',
                        })
                    }
                }

                const setButtons = (nextButtons: CtaBtn[]) => {
                    set({
                        buttons: nextButtons,
                        primaryLabel: '',
                        primaryHref: '',
                        secondaryLabel: '',
                        secondaryHref: '',
                    })
                }

                const updateButton = (idx: number, patch: Partial<CtaBtn>) => {
                    const next = [...currentButtons]
                    next[idx] = { ...next[idx], ...patch }
                    setButtons(next)
                }

                const moveButton = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= currentButtons.length) return
                    const next = [...currentButtons]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    setButtons(next)
                }

                return (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Оформлення">
                                <select
                                    value={str('style') || 'gradient'}
                                    onChange={(e) => set({ style: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="gradient">Градієнт на всю ширину</option>
                                    <option value="card">Скруглена картка</option>
                                    <option value="dark">Темний банер</option>
                                </select>
                            </Field>
                            <Field label="Колір фону">
                                <ColorSelect
                                    value={str('accentColor')}
                                    onChange={(v) => set({ accentColor: v })}
                                />
                            </Field>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Вирівнювання">
                                <select
                                    value={str('align') || 'center'}
                                    onChange={(e) => set({ align: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="center">По центру</option>
                                    <option value="left">Ліворуч</option>
                                </select>
                            </Field>
                            <Field label="Висота банера">
                                <select
                                    value={str('size') || 'normal'}
                                    onChange={(e) => set({ size: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="compact">Компактний</option>
                                    <option value="normal">Звичайний</option>
                                    <option value="large">Великий</option>
                                </select>
                            </Field>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Іконка (необов’язково)">
                                <IconSelect value={str('icon')} onChange={(v) => set({ icon: v })} />
                            </Field>
                            <Field label="Бейдж (необов’язково)">
                                <input
                                    type="text"
                                    value={str('badgeText')}
                                    onChange={(e) => set({ badgeText: e.target.value })}
                                    placeholder="Напр. Важливо"
                                    className={inputCls}
                                />
                            </Field>
                        </div>

                        <Field label="Заголовок">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підзаголовок">
                            <textarea
                                rows={3}
                                value={str('subtitle')}
                                onChange={(e) => set({ subtitle: e.target.value })}
                                className={inputCls}
                            />
                        </Field>

                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Кнопки ({currentButtons.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setButtons([
                                            ...currentButtons,
                                            {
                                                label: 'Дізнатися більше',
                                                href: '/contacts',
                                                variant: currentButtons.length === 0 ? 'solid' : 'outline',
                                            },
                                        ])
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати кнопку
                                </button>
                            </div>

                            {currentButtons.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                                    Зараз банер без кнопок. Натисніть «+ Додати кнопку», якщо вони потрібні.
                                </div>
                            ) : (
                                currentButtons.map((btn, idx) => (
                                    <div
                                        key={idx}
                                        className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-slate-300">
                                                Кнопка #{idx + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={idx === 0}
                                                    onClick={() => moveButton(idx, -1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={idx === currentButtons.length - 1}
                                                    onClick={() => moveButton(idx, 1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setButtons(
                                                            currentButtons.filter((_, i) => i !== idx),
                                                        )
                                                    }
                                                    className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2">
                                            <input
                                                type="text"
                                                value={btn.label}
                                                onChange={(e) =>
                                                    updateButton(idx, { label: e.target.value })
                                                }
                                                placeholder="Текст кнопки"
                                                className={`${inputCls} py-1.5 text-xs`}
                                            />
                                            <select
                                                value={btn.variant || 'solid'}
                                                onChange={(e) =>
                                                    updateButton(idx, {
                                                        variant: e.target.value as
                                                            | 'solid'
                                                            | 'outline'
                                                            | 'dark',
                                                    })
                                                }
                                                className={`${inputCls} py-1.5 text-xs`}
                                            >
                                                <option value="solid">Біла (основна)</option>
                                                <option value="outline">Прозора з рамкою</option>
                                                <option value="dark">Темна</option>
                                            </select>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1">
                                            <input
                                                type="text"
                                                value={btn.href}
                                                onChange={(e) =>
                                                    updateButton(idx, { href: e.target.value })
                                                }
                                                placeholder="/contacts, mailto:... або /documents/12"
                                                className={`${inputCls} min-w-[130px] flex-1 py-1.5 text-xs`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPdfTarget(() => (doc: PickedDocument) => {
                                                        const shouldFill =
                                                            !btn.label?.trim() ||
                                                            btn.label === 'Дізнатися більше'
                                                        updateButton(idx, {
                                                            href: doc.href,
                                                            ...(shouldFill ? { label: doc.title } : {}),
                                                        })
                                                    })
                                                }
                                                className="cursor-pointer rounded-md border border-blue-500/40 bg-blue-600/20 px-2 py-1.5 text-[10px] font-semibold text-sky-300 hover:bg-blue-600 hover:text-white"
                                            >
                                                Файл
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setNewsTarget(() => (news: PickedNews) => {
                                                        const shouldFill =
                                                            !btn.label?.trim() ||
                                                            btn.label === 'Дізнатися більше'
                                                        updateButton(idx, {
                                                            href: news.href,
                                                            ...(shouldFill ? { label: news.title } : {}),
                                                        })
                                                    })
                                                }
                                                className="cursor-pointer rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-600 hover:text-white"
                                            >
                                                Новина
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSubpageTarget({
                                                        initialTitle: btn.label,
                                                        onApply: (res) => {
                                                            const next = [...currentButtons]
                                                            const shouldFill =
                                                                !next[idx].label?.trim() ||
                                                                next[idx].label === 'Дізнатися більше'
                                                            next[idx] = {
                                                                ...next[idx],
                                                                href: res.href,
                                                                ...(shouldFill
                                                                    ? { label: res.title }
                                                                    : {}),
                                                            }
                                                            const nextBlock = {
                                                                ...block,
                                                                buttons: next,
                                                                primaryLabel: '',
                                                                primaryHref: '',
                                                                secondaryLabel: '',
                                                                secondaryHref: '',
                                                            }
                                                            onChange(nextBlock)
                                                            if (res.openNow) {
                                                                openSubpageForEdit(
                                                                    res.href,
                                                                    nextBlock,
                                                                )
                                                            }
                                                        },
                                                    })
                                                }
                                                className="cursor-pointer rounded-md border border-emerald-500/40 bg-emerald-600/20 px-2 py-1.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                            >
                                                Сторінка
                                            </button>
                                            {canOpenForEdit(btn.href) && (
                                                <button
                                                    type="button"
                                                    onClick={() => openSubpageForEdit(btn.href)}
                                                    title="Наповнити сторінку"
                                                    className="cursor-pointer rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
                                                >
                                                    <ExternalLink className="h-3 w-3" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )
            }

            case 'heading':
                return (
                    <div className="space-y-4">
                        <Field label="Текст заголовка">
                            <input
                                type="text"
                                value={str('text')}
                                onChange={(e) => set({ text: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Рівень">
                            <select
                                value={str('level') || 'h2'}
                                onChange={(e) => set({ level: e.target.value })}
                                className={inputCls}
                            >
                                <option value="h2">H2 — Великий заголовок</option>
                                <option value="h3">H3 — Середній підзаголовок</option>
                                <option value="h4">H4 — Малий підзаголовок</option>
                            </select>
                        </Field>
                    </div>
                )

            case 'paragraph': {
                const sideCfg = parseParagraphSideConfig(str('sideActionsData'))
                const updateSide = (next: ParagraphSideConfig) => {
                    set({ sideActionsData: serializeParagraphSideConfig(next) })
                }
                const updateSideItem = (idx: number, patch: Partial<ParagraphSideAction>) => {
                    const nextItems = [...sideCfg.items]
                    nextItems[idx] = { ...nextItems[idx], ...patch }
                    updateSide({ ...sideCfg, items: nextItems })
                }
                const moveSideItem = (from: number, to: number) => {
                    if (to < 0 || to >= sideCfg.items.length || from === to) return
                    const nextItems = [...sideCfg.items]
                    const [moved] = nextItems.splice(from, 1)
                    nextItems.splice(to, 0, moved)
                    updateSide({ ...sideCfg, items: nextItems })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Текст і форматування">
                            <RichTextMiniEditor
                                value={block.content}
                                onChange={(content) => set({ content })}
                                rows={16}
                                theme="dark"
                            />
                        </Field>

                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-300">
                                    Бічні кнопки / документи (обтікання тексту)
                                </span>
                                <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => updateSide({ ...sideCfg, position: 'left' })}
                                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                                            sideCfg.position === 'left'
                                                ? 'bg-blue-600 text-white'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        Ліворуч
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateSide({ ...sideCfg, position: 'right' })}
                                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                                            sideCfg.position === 'right'
                                                ? 'bg-blue-600 text-white'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        Праворуч
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateSide({
                                            ...sideCfg,
                                            items: [
                                                ...sideCfg.items,
                                                {
                                                    label: 'Детальніше',
                                                    href: '/',
                                                    kind: 'button',
                                                    style: 'solid',
                                                    color: 'blue',
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-700"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Кнопка / Посилання
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPdfTarget(() => (doc: PickedDocument) => {
                                            updateSide({
                                                ...sideCfg,
                                                items: [
                                                    ...sideCfg.items,
                                                    {
                                                        label: doc.title,
                                                        href: doc.href,
                                                        kind: 'document',
                                                        style: 'soft',
                                                        color: 'blue',
                                                    },
                                                ],
                                            })
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/15 px-2.5 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/25"
                                >
                                    <FileText className="h-3.5 w-3.5" /> + Документ
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setNewsTarget(() => (item: PickedNews) => {
                                            updateSide({
                                                ...sideCfg,
                                                items: [
                                                    ...sideCfg.items,
                                                    {
                                                        label: item.title,
                                                        href: item.href,
                                                        kind: 'news',
                                                        style: 'soft',
                                                        color: 'amber',
                                                    },
                                                ],
                                            })
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                                >
                                    <Newspaper className="h-3.5 w-3.5" /> + Новина
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setSubpageTarget({
                                            onApply: (res) => {
                                                updateSide({
                                                    ...sideCfg,
                                                    items: [
                                                        ...sideCfg.items,
                                                        {
                                                            label: res.title,
                                                            href: res.href,
                                                            kind: 'page',
                                                            style: 'outline',
                                                            color: 'emerald',
                                                        },
                                                    ],
                                                })
                                            },
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                                >
                                    <FilePlus2 className="h-3.5 w-3.5" /> + Сторінка
                                </button>
                            </div>

                            {sideCfg.items.length > 0 && (
                                <>
                                    <Field label="Заголовок бічного блоку (необов’язково)">
                                        <input
                                            type="text"
                                            value={sideCfg.title ?? ''}
                                            onChange={(e) =>
                                                updateSide({ ...sideCfg, title: e.target.value })
                                            }
                                            placeholder="Корисні посилання"
                                            className={inputCls}
                                        />
                                    </Field>

                                    <div className="space-y-2.5">
                                        {sideCfg.items.map((item, i) => (
                                            <div
                                                key={i}
                                                className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-semibold text-slate-400">
                                                        Елемент #{i + 1}
                                                    </span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            disabled={i === 0}
                                                            onClick={() => moveSideItem(i, i - 1)}
                                                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                            title="Вгору"
                                                        >
                                                            <ArrowUp className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={i === sideCfg.items.length - 1}
                                                            onClick={() => moveSideItem(i, i + 1)}
                                                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                            title="Вниз"
                                                        >
                                                            <ArrowDown className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateSide({
                                                                    ...sideCfg,
                                                                    items: sideCfg.items.filter((_, idx) => idx !== i),
                                                                })
                                                            }
                                                            className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                                            title="Видалити"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <input
                                                    type="text"
                                                    value={item.label}
                                                    onChange={(e) => updateSideItem(i, { label: e.target.value })}
                                                    placeholder="Назва кнопки / посилання"
                                                    className={inputCls}
                                                />

                                                <div className="flex flex-wrap gap-1.5">
                                                    <input
                                                        type="text"
                                                        value={item.href}
                                                        onChange={(e) => updateSideItem(i, { href: e.target.value })}
                                                        placeholder="/documents/... або https://..."
                                                        className={`${inputCls} min-w-[160px] flex-1 font-mono text-xs`}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setPdfTarget(() => (doc: PickedDocument) =>
                                                                updateSideItem(i, {
                                                                    label: item.label || doc.title,
                                                                    href: doc.href,
                                                                    kind: 'document',
                                                                }),
                                                            )
                                                        }
                                                        className="cursor-pointer rounded-lg border border-blue-500/40 bg-blue-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/25"
                                                    >
                                                        Файл
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setNewsTarget(() => (n: PickedNews) =>
                                                                updateSideItem(i, {
                                                                    label: item.label || n.title,
                                                                    href: n.href,
                                                                    kind: 'news',
                                                                }),
                                                            )
                                                        }
                                                        className="cursor-pointer rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                                                    >
                                                        Новина
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setSubpageTarget({
                                                                initialTitle: item.label,
                                                                onApply: (res) =>
                                                                    updateSideItem(i, {
                                                                        label: res.title,
                                                                        href: res.href,
                                                                        kind: 'page',
                                                                    }),
                                                            })
                                                        }
                                                        className="cursor-pointer rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                                                    >
                                                        Сторінка
                                                    </button>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2.5">
                                                    <Field label="Стиль">
                                                        <select
                                                            value={item.style ?? 'solid'}
                                                            onChange={(e) =>
                                                                updateSideItem(i, {
                                                                    style: e.target.value as ParagraphSideActionStyle,
                                                                })
                                                            }
                                                            className={inputCls}
                                                        >
                                                            <option value="solid">Заливка</option>
                                                            <option value="soft">М’який</option>
                                                            <option value="outline">Контур</option>
                                                        </select>
                                                    </Field>
                                                    <Field label="Колір">
                                                        <select
                                                            value={item.color ?? 'blue'}
                                                            onChange={(e) =>
                                                                updateSideItem(i, {
                                                                    color: e.target.value as ParagraphSideActionColor,
                                                                })
                                                            }
                                                            className={inputCls}
                                                        >
                                                            <option value="blue">Синій</option>
                                                            <option value="emerald">Зелений</option>
                                                            <option value="amber">Бурштиновий</option>
                                                            <option value="rose">Червоний</option>
                                                            <option value="purple">Фіолетовий</option>
                                                            <option value="cyan">Блакитний</option>
                                                            <option value="slate">Сірий</option>
                                                        </select>
                                                    </Field>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )
            }

            case 'infoBanner':
                return (
                    <div className="space-y-4">
                        <Field label="Тип банера">
                            <select
                                value={str('variant') || 'info'}
                                onChange={(e) => set({ variant: e.target.value })}
                                className={inputCls}
                            >
                                <option value="info">Інформація (синій)</option>
                                <option value="warning">Увага (жовтий)</option>
                                <option value="success">Успіх (зелений)</option>
                            </select>
                        </Field>
                        <Field label="Заголовок">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Текст">
                            <RichTextMiniEditor
                                value={block.content}
                                onChange={(content) => set({ content })}
                                rows={8}
                                theme="dark"
                            />
                        </Field>
                    </div>
                )

            case 'infoCards': {
                type InfoCardLink = { label: string; href: string; fullWidth?: boolean }
                type InfoCardDraft = {
                    title?: string
                    icon?: string
                    color?: string
                    align?: 'left' | 'center' | 'right' | ''
                    primaryText?: string
                    mutedText?: string
                    phone?: string
                    phoneNote?: string
                    email?: string
                    bullets?: string[]
                    links?: InfoCardLink[]
                }

                const cards = arr<InfoCardDraft>('cardsData')
                const updateCard = (idx: number, patch: Partial<InfoCardDraft>) => {
                    const next = [...cards]
                    next[idx] = { ...next[idx], ...patch }
                    set({ cardsData: next })
                }
                const moveCard = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= cards.length) return
                    const next = [...cards]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    set({ cardsData: next })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок секції">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підзаголовок секції">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Колонок">
                                <select
                                    value={str('columns') || '1'}
                                    onChange={(e) => set({ columns: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="1">1 колонка</option>
                                    <option value="2">2 колонки</option>
                                    <option value="3">3 колонки</option>
                                </select>
                            </Field>
                            <Field label="Вирівнювання">
                                <select
                                    value={str('align') || 'center'}
                                    onChange={(e) => set({ align: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="left">Ліворуч</option>
                                    <option value="center">По центру</option>
                                    <option value="right">Праворуч</option>
                                </select>
                            </Field>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Іконка заголовка">
                                <IconSelect
                                    value={str('sectionIcon')}
                                    onChange={(v) => set({ sectionIcon: v })}
                                />
                            </Field>
                            <Field label="Колір іконки">
                                <ColorSelect
                                    value={str('sectionColor') || 'blue'}
                                    onChange={(v) => set({ sectionColor: v })}
                                />
                            </Field>
                        </div>
                        <Field label="Фон секції">
                            <BgSelect
                                value={str('background') || 'transparent'}
                                onChange={(v) => set({ background: v })}
                            />
                        </Field>

                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Картки ({cards.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            cardsData: [
                                                ...cards,
                                                {
                                                    title: `Нова картка ${cards.length + 1}`,
                                                    icon: '',
                                                    color: 'blue',
                                                    align: '',
                                                    primaryText: '',
                                                    mutedText: '',
                                                    phone: '',
                                                    phoneNote: '',
                                                    email: '',
                                                    bullets: [],
                                                    links: [],
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати картку
                                </button>
                            </div>

                            {cards.map((card, idx) => {
                                const links = Array.isArray(card.links) ? card.links : []
                                const bulletsText = Array.isArray(card.bullets)
                                    ? card.bullets.join('\n')
                                    : ''
                                return (
                                    <div
                                        key={idx}
                                        className={`space-y-2.5 rounded-xl border p-3.5 ${
                                            focusedCardIndex === idx
                                                ? 'border-blue-500 bg-blue-950/25'
                                                : 'border-slate-800 bg-slate-900/60'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-slate-300">
                                                Картка #{idx + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={idx === 0}
                                                    onClick={() => moveCard(idx, -1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={idx === cards.length - 1}
                                                    onClick={() => moveCard(idx, 1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        set({
                                                            cardsData: cards.filter((_, i) => i !== idx),
                                                        })
                                                    }
                                                    className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <input
                                            type="text"
                                            value={card.title || ''}
                                            onChange={(e) => updateCard(idx, { title: e.target.value })}
                                            placeholder="Заголовок картки"
                                            className={inputCls}
                                        />

                                        <div className="grid grid-cols-3 gap-2">
                                            <IconSelect
                                                value={card.icon || ''}
                                                onChange={(v) => updateCard(idx, { icon: v })}
                                            />
                                            <ColorSelect
                                                value={card.color || 'blue'}
                                                onChange={(v) => updateCard(idx, { color: v })}
                                            />
                                            <select
                                                value={card.align || ''}
                                                onChange={(e) =>
                                                    updateCard(idx, {
                                                        align: e.target.value as
                                                            | 'left'
                                                            | 'center'
                                                            | 'right'
                                                            | '',
                                                    })
                                                }
                                                className={inputCls}
                                                title="Вирівнювання картки"
                                            >
                                                <option value="">Як у секції</option>
                                                <option value="left">Ліворуч</option>
                                                <option value="center">По центру</option>
                                                <option value="right">Праворуч</option>
                                            </select>
                                        </div>

                                        <textarea
                                            rows={2}
                                            value={card.primaryText || ''}
                                            onChange={(e) => updateCard(idx, { primaryText: e.target.value })}
                                            placeholder="Основний текст (жирний шрифт, підтримує **слово**)"
                                            className={inputCls}
                                        />

                                        <textarea
                                            rows={2}
                                            value={card.mutedText || ''}
                                            onChange={(e) => updateCard(idx, { mutedText: e.target.value })}
                                            placeholder="Приглушений текст з затемненням (напр. адреса, кабінет)"
                                            className={inputCls}
                                        />

                                        <div className="grid grid-cols-2 gap-2">
                                            <input
                                                type="text"
                                                value={card.phone || ''}
                                                onChange={(e) => updateCard(idx, { phone: e.target.value })}
                                                placeholder="Телефон (напр. (067) 824-14-14)"
                                                className={inputCls}
                                            />
                                            <input
                                                type="text"
                                                value={card.phoneNote || ''}
                                                onChange={(e) => updateCard(idx, { phoneNote: e.target.value })}
                                                placeholder="Примітка до тел. (напр. з 09.00 до 16.00)"
                                                className={inputCls}
                                            />
                                        </div>

                                        <input
                                            type="text"
                                            value={card.email || ''}
                                            onChange={(e) => updateCard(idx, { email: e.target.value })}
                                            placeholder="Email (напр. vstup@example.com)"
                                            className={inputCls}
                                        />

                                        <div>
                                            <label className="mb-1 block text-[11px] font-medium text-slate-400">
                                                Пункти списку (кожен рядок — новий пункт, **жирний** працює)
                                            </label>
                                            <textarea
                                                rows={3}
                                                value={bulletsText}
                                                onChange={(e) =>
                                                    updateCard(idx, {
                                                        bullets: e.target.value.split(/\r?\n/),
                                                    })
                                                }
                                                placeholder="**Пн-Пт:** з 09.00 до 14.00"
                                                className={inputCls}
                                            />
                                        </div>

                                        {/* Кнопки/посилання всередині картки */}
                                        <div className="space-y-2 border-t border-slate-800 pt-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-semibold text-slate-400">
                                                    Кнопки / посилання ({links.length})
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        updateCard(idx, {
                                                            links: [
                                                                ...links,
                                                                {
                                                                    label: 'Детальніше / Документ',
                                                                    href: '',
                                                                    fullWidth: true,
                                                                },
                                                            ],
                                                        })
                                                    }
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-slate-700"
                                                >
                                                    <Plus className="h-3 w-3" /> Кнопка
                                                </button>
                                            </div>
                                            {links.map((lnk, lIdx) => (
                                                <div
                                                    key={lIdx}
                                                    className="space-y-1.5 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2"
                                                >
                                                    <div className="flex items-center gap-1">
                                                        <input
                                                            type="text"
                                                            value={lnk.label}
                                                            onChange={(e) => {
                                                                const next = [...links]
                                                                next[lIdx] = {
                                                                    ...next[lIdx],
                                                                    label: e.target.value,
                                                                }
                                                                updateCard(idx, { links: next })
                                                            }}
                                                            placeholder="Напис на кнопці"
                                                            className={`${inputCls} flex-1 py-1.5 text-xs`}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateCard(idx, {
                                                                    links: links.filter((_, j) => j !== lIdx),
                                                                })
                                                            }
                                                            className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        <input
                                                            type="text"
                                                            value={lnk.href || ''}
                                                            onChange={(e) => {
                                                                const next = [...links]
                                                                next[lIdx] = {
                                                                    ...next[lIdx],
                                                                    href: e.target.value,
                                                                }
                                                                updateCard(idx, { links: next })
                                                            }}
                                                            placeholder="/documents/... або https://..."
                                                            className={`${inputCls} min-w-[120px] flex-1 py-1.5 text-xs`}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setPdfTarget(() => (doc: PickedDocument) => {
                                                                    const next = [...links]
                                                                    next[lIdx] = {
                                                                        ...next[lIdx],
                                                                        href: doc.href,
                                                                        label:
                                                                            !next[lIdx].label?.trim() ||
                                                                            next[lIdx].label ===
                                                                                'Детальніше / Документ'
                                                                                ? doc.title
                                                                                : next[lIdx].label,
                                                                    }
                                                                    updateCard(idx, { links: next })
                                                                })
                                                            }
                                                            className="cursor-pointer rounded bg-blue-600/25 px-2 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-blue-600 hover:text-white"
                                                        >
                                                            Файл
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setSubpageTarget({
                                                                    initialTitle: lnk.label,
                                                                    onApply: (res) => {
                                                                        const next = [...links]
                                                                        next[lIdx] = {
                                                                            ...next[lIdx],
                                                                            href: res.href,
                                                                        }
                                                                        const nextCards = [...cards]
                                                                        nextCards[idx] = {
                                                                            ...nextCards[idx],
                                                                            links: next,
                                                                        }
                                                                        const nextBlock = {
                                                                            ...block,
                                                                            cardsData: nextCards,
                                                                        }
                                                                        onChange(nextBlock)
                                                                        if (res.openNow) {
                                                                            openSubpageForEdit(
                                                                                res.href,
                                                                                nextBlock,
                                                                            )
                                                                        }
                                                                    },
                                                                })
                                                            }
                                                            className="cursor-pointer rounded bg-emerald-600/25 px-2 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-600 hover:text-white"
                                                        >
                                                            Сторінка
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            }

            case 'linkList': {
                const links = arr<{ label: string; href: string }>('links')
                return (
                    <div className="space-y-4">
                        <Field label="Заголовок списку">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="space-y-2.5 border-t border-slate-800 pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-300">Посилання ({links.length})</span>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setPdfTarget(() => (doc: PickedDocument) => {
                                                set({ links: [...links, { label: doc.title, href: doc.href }] })
                                            })
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2.5 py-1 text-xs font-semibold text-sky-200 transition hover:bg-blue-600 hover:text-white"
                                        title="Додати файл із бази даних (PDF, Word, Excel, PowerPoint)"
                                    >
                                        <FileText className="h-3.5 w-3.5" />
                                        <span>+ Файл з бази</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => set({ links: [...links, { label: 'Новий документ', href: '' }] })}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-blue-500"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Додати
                                    </button>
                                </div>
                            </div>
                            {links.map((l, i) => (
                                <div key={i} className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={l.label}
                                            onChange={(e) => {
                                                const next = [...links]
                                                next[i] = { ...next[i], label: e.target.value }
                                                set({ links: next })
                                            }}
                                            placeholder="Назва посилання"
                                            className={`${inputCls} flex-1`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => set({ links: links.filter((_, idx) => idx !== i) })}
                                            className="rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <input
                                            type="text"
                                            value={l.href}
                                            onChange={(e) => {
                                                const next = [...links]
                                                next[i] = { ...next[i], href: e.target.value }
                                                set({ links: next })
                                            }}
                                            placeholder="/documents/12 або https://..."
                                            className={`${inputCls} min-w-[140px] flex-1`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setPdfTarget(() => (doc: PickedDocument) => {
                                                    const next = [...links]
                                                    const shouldFillLabel =
                                                        !next[i].label?.trim() || next[i].label === 'Новий документ'
                                                    next[i] = {
                                                        ...next[i],
                                                        href: doc.href,
                                                        ...(shouldFillLabel ? { label: doc.title } : {}),
                                                    }
                                                    set({ links: next })
                                                })
                                            }
                                            title="Обрати файл із бази (PDF, Word, Excel, PowerPoint)"
                                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-blue-600 hover:text-white"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                            <span>Файл</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSubpageTarget({
                                                    initialTitle: l.label,
                                                    onApply: (res) => {
                                                        const next = [...links]
                                                        const shouldFillLabel =
                                                            !next[i].label?.trim() ||
                                                            next[i].label === 'Новий документ'
                                                        next[i] = {
                                                            ...next[i],
                                                            href: res.href,
                                                            ...(shouldFillLabel ? { label: res.title } : {}),
                                                        }
                                                        const nextBlock = { ...block, links: next }
                                                        onChange(nextBlock)
                                                        if (res.openNow) {
                                                            openSubpageForEdit(res.href, nextBlock)
                                                        }
                                                    },
                                                })
                                            }
                                            title="Створити нову сторінку (напр. з документами) і прив’язати сюди"
                                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-600/20 px-2.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-600 hover:text-white"
                                        >
                                            <FilePlus2 className="h-3.5 w-3.5" />
                                            <span>Сторінка</span>
                                        </button>
                                        {canOpenForEdit(l.href) && (
                                            <button
                                                type="button"
                                                onClick={() => openSubpageForEdit(l.href)}
                                                title="Відкрити цю сторінку у конструкторі, щоб наповнити її"
                                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                                            >
                                                <ExternalLink className="h-3.5 w-3.5" />
                                                <span>Наповнити</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }

            case 'buttonGroup': {
                type BtnItem = {
                    label: string
                    href: string
                    color?: string
                    variant?: 'solid' | 'outline'
                }
                const buttons = arr<BtnItem>('buttons')

                const updateBtn = (idx: number, patch: Partial<BtnItem>) => {
                    const next = [...buttons]
                    next[idx] = { ...next[idx], ...patch }
                    set({ buttons: next })
                }

                const moveBtn = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= buttons.length) return
                    const next = [...buttons]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    set({ buttons: next })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Вирівнювання кнопок">
                            <select
                                value={str('align') || 'center'}
                                onChange={(e) => set({ align: e.target.value })}
                                className={inputCls}
                            >
                                <option value="left">Ліворуч</option>
                                <option value="center">По центру</option>
                                <option value="right">Праворуч</option>
                            </select>
                        </Field>

                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Кнопки ({buttons.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            buttons: [
                                                ...buttons,
                                                {
                                                    label: `Кнопка ${buttons.length + 1}`,
                                                    href: 'https://',
                                                    color: 'blue',
                                                    variant: 'solid',
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати кнопку
                                </button>
                            </div>

                            {buttons.map((btn, idx) => (
                                <div
                                    key={idx}
                                    className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-slate-300">
                                            Кнопка #{idx + 1}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() => moveBtn(idx, -1)}
                                                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                            >
                                                <ArrowUp className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={idx === buttons.length - 1}
                                                onClick={() => moveBtn(idx, 1)}
                                                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                            >
                                                <ArrowDown className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    set({ buttons: buttons.filter((_, i) => i !== idx) })
                                                }
                                                className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <input
                                        type="text"
                                        value={btn.label || ''}
                                        onChange={(e) => updateBtn(idx, { label: e.target.value })}
                                        placeholder="Напис на кнопці (напр. Подати заяву)"
                                        className={inputCls}
                                    />

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <input
                                            type="text"
                                            value={btn.href || ''}
                                            onChange={(e) => updateBtn(idx, { href: e.target.value })}
                                            placeholder="Посилання (https://... або /contacts)"
                                            className={`${inputCls} min-w-[150px] flex-1`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setPdfTarget(() => (doc: PickedDocument) => {
                                                    const shouldFillLabel =
                                                        !btn.label?.trim() ||
                                                        btn.label === 'Перейти' ||
                                                        btn.label.startsWith('Кнопка ')
                                                    updateBtn(idx, {
                                                        href: doc.href,
                                                        ...(shouldFillLabel ? { label: doc.title } : {}),
                                                    })
                                                })
                                            }
                                            title="Обрати файл із бази (PDF, Word, Excel, PowerPoint)"
                                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-blue-600 hover:text-white"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                            <span>Файл</span>
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <ColorSelect
                                            value={btn.color || 'blue'}
                                            onChange={(v) => updateBtn(idx, { color: v })}
                                        />
                                        <select
                                            value={btn.variant || 'solid'}
                                            onChange={(e) =>
                                                updateBtn(idx, {
                                                    variant: e.target.value === 'outline' ? 'outline' : 'solid',
                                                })
                                            }
                                            className={inputCls}
                                        >
                                            <option value="solid">Залита кнопка</option>
                                            <option value="outline">Контурна кнопка</option>
                                        </select>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }

            case 'accordionFaq': {
                type AccordionLinkItem = {
                    label: string
                    href: string
                    kind?: 'document' | 'news' | 'link'
                }
                type AccordionRow = {
                    question: string
                    defaultOpen?: boolean
                    links?: AccordionLinkItem[]
                    answer?: unknown
                }

                const items = arr<AccordionRow>('items')

                const updateRow = (idx: number, patch: Partial<AccordionRow>) => {
                    const next = [...items]
                    next[idx] = { ...next[idx], ...patch }
                    set({ items: next })
                }

                const moveRow = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= items.length) return
                    const next = [...items]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    set({ items: next })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок секції">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                placeholder="Напр. Віртуальні виставки"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підзаголовок">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Фон секції">
                            <BgSelect
                                value={str('background') || 'transparent'}
                                onChange={(v) => set({ background: v })}
                            />
                        </Field>

                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Пункти акордеона ({items.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            items: [
                                                ...items,
                                                {
                                                    question: `Новий розділ ${items.length + 1}`,
                                                    defaultOpen: false,
                                                    links: [],
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати пункт
                                </button>
                            </div>

                            {items.map((it, i) => {
                                const links = Array.isArray(it.links) ? it.links : []

                                const moveLink = (lIdx: number, dir: -1 | 1) => {
                                    const target = lIdx + dir
                                    if (target < 0 || target >= links.length) return
                                    const nextLinks = [...links]
                                    ;[nextLinks[lIdx], nextLinks[target]] = [nextLinks[target], nextLinks[lIdx]]
                                    updateRow(i, { links: nextLinks })
                                }

                                return (
                                    <div
                                        key={i}
                                        className={`space-y-3 rounded-xl border p-3.5 ${
                                            focusedCardIndex === i
                                                ? 'border-blue-500 bg-blue-950/25'
                                                : 'border-slate-800 bg-slate-900/60'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-slate-300">
                                                Пункт #{i + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={i === 0}
                                                    onClick={() => moveRow(i, -1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={i === items.length - 1}
                                                    onClick={() => moveRow(i, 1)}
                                                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        set({ items: items.filter((_, idx) => idx !== i) })
                                                    }
                                                    className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <input
                                            type="text"
                                            value={it.question}
                                            onChange={(e) => updateRow(i, { question: e.target.value })}
                                            placeholder="Назва пункту (напр. Віртуальні виставки 2025 рік)"
                                            className={inputCls}
                                        />

                                        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(it.defaultOpen)}
                                                onChange={(e) =>
                                                    updateRow(i, { defaultOpen: e.target.checked })
                                                }
                                                className="h-3.5 w-3.5 rounded accent-blue-600"
                                            />
                                            <span>Відкритий за замовчуванням</span>
                                        </label>

                                        {/* Записи всередині пункту: документи, новини або посилання */}
                                        <div className="space-y-2 border-t border-slate-800 pt-2.5">
                                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                <span className="text-[11px] font-semibold text-slate-400">
                                                    Записи всередині ({links.length})
                                                </span>
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setPdfTarget(() => (doc: PickedDocument) => {
                                                                updateRow(i, {
                                                                    links: [
                                                                        ...links,
                                                                        {
                                                                            label: doc.title,
                                                                            href: doc.href,
                                                                            kind: 'document',
                                                                        },
                                                                    ],
                                                                })
                                                            })
                                                        }
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-500/50 bg-blue-600/20 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-blue-600 hover:text-white"
                                                    >
                                                        <FileText className="h-3 w-3" />
                                                        <span>+ Документ</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setNewsTarget(() => (news: PickedNews) => {
                                                                updateRow(i, {
                                                                    links: [
                                                                        ...links,
                                                                        {
                                                                            label: news.title,
                                                                            href: news.href,
                                                                            kind: 'news',
                                                                        },
                                                                    ],
                                                                })
                                                            })
                                                        }
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-600 hover:text-white"
                                                    >
                                                        <Newspaper className="h-3 w-3" />
                                                        <span>+ Новина</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateRow(i, {
                                                                links: [
                                                                    ...links,
                                                                    {
                                                                        label: 'Новий запис',
                                                                        href: '',
                                                                        kind: 'link',
                                                                    },
                                                                ],
                                                            })
                                                        }
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                                                    >
                                                        <Plus className="h-3 w-3" />
                                                        <span>Запис</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {links.map((lnk, lIdx) => (
                                                <div
                                                    key={lIdx}
                                                    className="space-y-1.5 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5"
                                                >
                                                    <div className="flex items-center gap-1">
                                                        <input
                                                            type="text"
                                                            value={lnk.label}
                                                            onChange={(e) => {
                                                                const nextLinks = [...links]
                                                                nextLinks[lIdx] = {
                                                                    ...nextLinks[lIdx],
                                                                    label: e.target.value,
                                                                }
                                                                updateRow(i, { links: nextLinks })
                                                            }}
                                                            placeholder="Назва запису"
                                                            className={`${inputCls} flex-1 py-1.5 text-xs`}
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={lIdx === 0}
                                                            onClick={() => moveLink(lIdx, -1)}
                                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                        >
                                                            <ArrowUp className="h-3 w-3" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={lIdx === links.length - 1}
                                                            onClick={() => moveLink(lIdx, 1)}
                                                            className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                                                        >
                                                            <ArrowDown className="h-3 w-3" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateRow(i, {
                                                                    links: links.filter((_, j) => j !== lIdx),
                                                                })
                                                            }
                                                            className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-1">
                                                        <input
                                                            type="text"
                                                            value={lnk.href || ''}
                                                            onChange={(e) => {
                                                                const nextLinks = [...links]
                                                                nextLinks[lIdx] = {
                                                                    ...nextLinks[lIdx],
                                                                    href: e.target.value,
                                                                }
                                                                updateRow(i, { links: nextLinks })
                                                            }}
                                                            placeholder="Посилання (необов’язково — залиште порожнім без вкладення)"
                                                            className={`${inputCls} min-w-[130px] flex-1 py-1.5 text-xs`}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setPdfTarget(() => (doc: PickedDocument) => {
                                                                    const nextLinks = [...links]
                                                                    const shouldFill =
                                                                        !nextLinks[lIdx].label?.trim() ||
                                                                        nextLinks[lIdx].label === 'Новий запис'
                                                                    nextLinks[lIdx] = {
                                                                        ...nextLinks[lIdx],
                                                                        href: doc.href,
                                                                        kind: 'document',
                                                                        ...(shouldFill ? { label: doc.title } : {}),
                                                                    }
                                                                    updateRow(i, { links: nextLinks })
                                                                })
                                                            }
                                                            title="Обрати документ із бази"
                                                            className="cursor-pointer rounded-md border border-blue-500/40 bg-blue-600/20 px-2 py-1.5 text-[10px] font-semibold text-sky-300 hover:bg-blue-600 hover:text-white"
                                                        >
                                                            Файл
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setNewsTarget(() => (news: PickedNews) => {
                                                                    const nextLinks = [...links]
                                                                    const shouldFill =
                                                                        !nextLinks[lIdx].label?.trim() ||
                                                                        nextLinks[lIdx].label === 'Новий запис'
                                                                    nextLinks[lIdx] = {
                                                                        ...nextLinks[lIdx],
                                                                        href: news.href,
                                                                        kind: 'news',
                                                                        ...(shouldFill ? { label: news.title } : {}),
                                                                    }
                                                                    updateRow(i, { links: nextLinks })
                                                                })
                                                            }
                                                            title="Обрати новину із бази"
                                                            className="cursor-pointer rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-600 hover:text-white"
                                                        >
                                                            Новина
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setSubpageTarget({
                                                                    initialTitle: lnk.label,
                                                                    onApply: (res) => {
                                                                        const nextLinks = [...links]
                                                                        const shouldFill =
                                                                            !nextLinks[lIdx].label?.trim() ||
                                                                            nextLinks[lIdx].label === 'Новий запис'
                                                                        nextLinks[lIdx] = {
                                                                            ...nextLinks[lIdx],
                                                                            href: res.href,
                                                                            kind: 'link',
                                                                            ...(shouldFill ? { label: res.title } : {}),
                                                                        }
                                                                        const nextItems = [...items]
                                                                        nextItems[i] = {
                                                                            ...nextItems[i],
                                                                            links: nextLinks,
                                                                        }
                                                                        const nextBlock = { ...block, items: nextItems }
                                                                        onChange(nextBlock)
                                                                        if (res.openNow) {
                                                                            openSubpageForEdit(res.href, nextBlock)
                                                                        }
                                                                    },
                                                                })
                                                            }
                                                            title="Створити нову підсторінку"
                                                            className="cursor-pointer rounded-md border border-emerald-500/40 bg-emerald-600/20 px-2 py-1.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                                        >
                                                            Сторінка
                                                        </button>
                                                        {canOpenForEdit(lnk.href) && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openSubpageForEdit(lnk.href)}
                                                                title="Наповнити сторінку"
                                                                className="cursor-pointer rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
                                                            >
                                                                <ExternalLink className="h-3 w-3" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                                                Додатковий текст (необов’язково)
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={lexicalToPlainText(it.answer)}
                                                onChange={(e) =>
                                                    updateRow(i, {
                                                        answer: e.target.value.trim()
                                                            ? plainTextToLexical(e.target.value)
                                                            : undefined,
                                                    })
                                                }
                                                placeholder="Короткий опис або пояснення..."
                                                className={`${inputCls} py-1.5 text-xs`}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            }

            case 'contactsSection': {
                type ContactEntry = {
                    role?: string
                    person?: string
                    note?: string
                    phone?: string
                    email?: string
                }
                type Department = {
                    title: string
                    icon?: string
                    color?: string
                    entries?: ContactEntry[]
                    footerNote?: string
                    ctaLabel?: string
                    ctaHref?: string
                }

                const departments = arr<Department>('departments')

                const updateDept = (dIdx: number, patch: Partial<Department>) => {
                    const next = [...departments]
                    next[dIdx] = { ...next[dIdx], ...patch }
                    set({ departments: next })
                }

                const moveDept = (from: number, to: number) => {
                    if (to < 0 || to >= departments.length) return
                    const next = [...departments]
                    const [moved] = next.splice(from, 1)
                    next.splice(to, 0, moved)
                    set({ departments: next })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок секції">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                placeholder="Контакти"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Опис під заголовком">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Іконка заголовка">
                                <IconSelect
                                    value={str('sectionIcon') || 'Phone'}
                                    onChange={(v) => set({ sectionIcon: v })}
                                />
                            </Field>
                            <Field label="Фон секції">
                                <BgSelect
                                    value={str('background') || 'muted'}
                                    onChange={(v) => set({ background: v })}
                                />
                            </Field>
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                            <input
                                type="checkbox"
                                checked={block.showAddressBlock !== false}
                                onChange={(e) => set({ showAddressBlock: e.target.checked })}
                                className="h-4 w-4 rounded accent-blue-600"
                            />
                            <span>Показувати блок повної адреси та графіку внизу</span>
                        </label>

                        <div className="space-y-3 border-t border-slate-800 pt-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">
                                    Картки підрозділів ({departments.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            departments: [
                                                ...departments,
                                                {
                                                    title: 'Новий підрозділ',
                                                    icon: 'Users',
                                                    color: 'blue',
                                                    entries: [{ role: '', person: '', phone: '', email: '' }],
                                                    footerNote: '',
                                                    ctaLabel: '',
                                                    ctaHref: '',
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-slate-700"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати підрозділ
                                </button>
                            </div>

                            {departments.map((dept, dIdx) => {
                                const entries = Array.isArray(dept.entries) ? dept.entries : []

                                const updateEntry = (eIdx: number, patch: Partial<ContactEntry>) => {
                                    const nextEntries = [...entries]
                                    nextEntries[eIdx] = { ...nextEntries[eIdx], ...patch }
                                    updateDept(dIdx, { entries: nextEntries })
                                }

                                return (
                                    <div
                                        key={dIdx}
                                        className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-sky-300">
                                                Підрозділ #{dIdx + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={dIdx === 0}
                                                    onClick={() => moveDept(dIdx, dIdx - 1)}
                                                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    title="Вгору"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={dIdx === departments.length - 1}
                                                    onClick={() => moveDept(dIdx, dIdx + 1)}
                                                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    title="Вниз"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        set({
                                                            departments: departments.filter((_, idx) => idx !== dIdx),
                                                        })
                                                    }
                                                    className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                                    title="Видалити підрозділ"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <input
                                            type="text"
                                            value={dept.title || ''}
                                            onChange={(e) => updateDept(dIdx, { title: e.target.value })}
                                            placeholder="Назва підрозділу"
                                            className={inputCls}
                                        />

                                        <div className="grid grid-cols-2 gap-2">
                                            <Field label="Іконка">
                                                <IconSelect
                                                    value={dept.icon || 'Users'}
                                                    onChange={(v) => updateDept(dIdx, { icon: v })}
                                                />
                                            </Field>
                                            <Field label="Колір">
                                                <ColorSelect
                                                    value={dept.color || 'blue'}
                                                    onChange={(v) => updateDept(dIdx, { color: v })}
                                                />
                                            </Field>
                                        </div>

                                        <div className="space-y-2 border-t border-slate-800 pt-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-semibold text-slate-400">
                                                    Контактні особи / пункти ({entries.length})
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        updateDept(dIdx, {
                                                            entries: [
                                                                ...entries,
                                                                { role: '', person: '', note: '', phone: '', email: '' },
                                                            ],
                                                        })
                                                    }
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-sky-300 hover:bg-slate-700"
                                                >
                                                    <Plus className="h-3 w-3" /> Додати запис
                                                </button>
                                            </div>

                                            {entries.map((entry, eIdx) => (
                                                <div
                                                    key={eIdx}
                                                    className="space-y-1.5 rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[11px] text-slate-500">
                                                            Запис #{eIdx + 1}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateDept(dIdx, {
                                                                    entries: entries.filter((_, idx) => idx !== eIdx),
                                                                })
                                                            }
                                                            className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                                            title="Видалити запис"
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                    <input
                                                        type="text"
                                                        value={entry.role || ''}
                                                        onChange={(e) => updateEntry(eIdx, { role: e.target.value })}
                                                        placeholder="Посада / відділ"
                                                        className={`${inputCls} py-1.5 text-xs`}
                                                    />
                                                    <input
                                                        type="text"
                                                        value={entry.person || ''}
                                                        onChange={(e) => updateEntry(eIdx, { person: e.target.value })}
                                                        placeholder="П.І.Б."
                                                        className={`${inputCls} py-1.5 text-xs`}
                                                    />
                                                    <input
                                                        type="text"
                                                        value={entry.note || ''}
                                                        onChange={(e) => updateEntry(eIdx, { note: e.target.value })}
                                                        placeholder="Примітка (необовʼязково)"
                                                        className={`${inputCls} py-1.5 text-xs`}
                                                    />
                                                    <div className="grid grid-cols-2 gap-1.5">
                                                        <input
                                                            type="text"
                                                            value={entry.phone || ''}
                                                            onChange={(e) =>
                                                                updateEntry(eIdx, { phone: e.target.value })
                                                            }
                                                            placeholder="Телефон"
                                                            className={`${inputCls} py-1.5 text-xs`}
                                                        />
                                                        <input
                                                            type="text"
                                                            value={entry.email || ''}
                                                            onChange={(e) =>
                                                                updateEntry(eIdx, { email: e.target.value })
                                                            }
                                                            placeholder="Email"
                                                            className={`${inputCls} py-1.5 text-xs`}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <textarea
                                            rows={2}
                                            value={dept.footerNote || ''}
                                            onChange={(e) => updateDept(dIdx, { footerNote: e.target.value })}
                                            placeholder="Текст внизу картки (необовʼязково)"
                                            className={`${inputCls} py-1.5 text-xs`}
                                        />

                                        <div className="grid grid-cols-2 gap-1.5">
                                            <input
                                                type="text"
                                                value={dept.ctaLabel || ''}
                                                onChange={(e) => updateDept(dIdx, { ctaLabel: e.target.value })}
                                                placeholder="Кнопка — текст"
                                                className={`${inputCls} py-1.5 text-xs`}
                                            />
                                            <input
                                                type="text"
                                                value={dept.ctaHref || ''}
                                                onChange={(e) => updateDept(dIdx, { ctaHref: e.target.value })}
                                                placeholder="Кнопка — посилання"
                                                className={`${inputCls} py-1.5 text-xs`}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            }

            case 'mediaTextList': {
                type MediaTextItem = {
                    media?: { id?: number | string; url?: string; alt?: string } | number | string | null
                    externalUrl?: string
                    badge?: string
                    title?: string
                    subtitle?: string
                    description?: string
                }
                const items = arr<MediaTextItem>('items')

                const handleUploadPhoto = async (itemIndex: number, file: File) => {
                    setUploadError(null)
                    setUploadingIdx(itemIndex)
                    try {
                        const fd = new FormData()
                        fd.append('file', file)
                        const res = await fetch('/api/page-builder/news-import', {
                            method: 'POST',
                            body: fd,
                            credentials: 'include',
                        })
                        const data = (await res.json()) as {
                            error?: string
                            media?: { id: number | string; url: string; alt?: string }
                        }
                        if (!res.ok || !data.media) {
                            throw new Error(data.error || 'Не вдалося завантажити фото')
                        }
                        const next = [...items]
                        next[itemIndex] = {
                            ...next[itemIndex],
                            media: {
                                id: data.media.id,
                                url: data.media.url,
                                alt: data.media.alt || next[itemIndex]?.title || '',
                            },
                            externalUrl: '',
                        }
                        set({ items: next })
                    } catch (err) {
                        setUploadError(err instanceof Error ? err.message : 'Помилка завантаження фото')
                    } finally {
                        setUploadingIdx(null)
                    }
                }

                const moveItem = (from: number, to: number) => {
                    if (to < 0 || to >= items.length) return
                    const next = [...items]
                    const [moved] = next.splice(from, 1)
                    next.splice(to, 0, moved)
                    set({ items: next })
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок секції (необовʼязково)">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                placeholder="Напр.: Адміністрація коледжу"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підзаголовок (необовʼязково)">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Позиція фото">
                                <select
                                    value={str('imagePosition') || 'left'}
                                    onChange={(e) => set({ imagePosition: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="left">Ліворуч</option>
                                    <option value="right">Праворуч</option>
                                </select>
                            </Field>
                            <Field label="Формат фото">
                                <select
                                    value={str('imageFit') || 'cover'}
                                    onChange={(e) => set({ imageFit: e.target.value })}
                                    className={inputCls}
                                >
                                    <option value="cover">Портрет (3:4)</option>
                                    <option value="contain">Без обрізки</option>
                                </select>
                            </Field>
                        </div>
                        <Field label="Фон секції">
                            <BgSelect value={str('background') || 'transparent'} onChange={(v) => set({ background: v })} />
                        </Field>

                        {uploadError && (
                            <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                                {uploadError}
                            </div>
                        )}

                        <div className="space-y-3 border-t border-slate-800 pt-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">
                                    Записи ({items.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            items: [
                                                ...items,
                                                {
                                                    badge: '',
                                                    title: 'Новий запис',
                                                    subtitle: '',
                                                    description: '',
                                                    externalUrl: '',
                                                },
                                            ],
                                        })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-slate-700"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати запис
                                </button>
                            </div>

                            {items.map((it, i) => {
                                const mediaUrl =
                                    it.media && typeof it.media === 'object' && typeof it.media.url === 'string'
                                        ? it.media.url
                                        : ''
                                const previewSrc = mediaUrl || (it.externalUrl || '').trim()

                                return (
                                    <div
                                        key={i}
                                        className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-slate-400">
                                                Запис #{i + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={i === 0}
                                                    onClick={() => moveItem(i, i - 1)}
                                                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    title="Вгору"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={i === items.length - 1}
                                                    onClick={() => moveItem(i, i + 1)}
                                                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                                    title="Вниз"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        set({ items: items.filter((_, idx) => idx !== i) })
                                                    }
                                                    className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-950/50"
                                                    title="Видалити запис"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            {previewSrc && (
                                                <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img
                                                        src={previewSrc}
                                                        alt=""
                                                        className="h-full w-full object-cover object-top"
                                                    />
                                                </div>
                                            )}
                                            <div className="flex flex-wrap items-center gap-2">
                                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600/20 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-blue-600/30">
                                                    <Upload className="h-3.5 w-3.5" />
                                                    <span>
                                                        {uploadingIdx === i
                                                            ? 'Завантаження...'
                                                            : previewSrc
                                                              ? 'Змінити фото'
                                                              : 'Завантажити фото'}
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        disabled={uploadingIdx !== null}
                                                        onChange={(e) => {
                                                            const f = e.target.files?.[0]
                                                            e.target.value = ''
                                                            if (f) void handleUploadPhoto(i, f)
                                                        }}
                                                    />
                                                </label>
                                                {previewSrc && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const next = [...items]
                                                            next[i] = { ...next[i], media: null, externalUrl: '' }
                                                            set({ items: next })
                                                        }}
                                                        className="cursor-pointer rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-950/40"
                                                    >
                                                        Прибрати
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <input
                                            type="text"
                                            value={it.externalUrl || ''}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], externalUrl: e.target.value }
                                                set({ items: next })
                                            }}
                                            placeholder="Або URL / шлях до фото (напр. /images/photo.jpg)"
                                            className={inputCls}
                                        />

                                        <input
                                            type="text"
                                            value={it.badge || ''}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], badge: e.target.value }
                                                set({ items: next })
                                            }}
                                            placeholder="Посада / мітка (напр. Начальник коледжу)"
                                            className={inputCls}
                                        />

                                        <input
                                            type="text"
                                            value={it.title || ''}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], title: e.target.value }
                                                set({ items: next })
                                            }}
                                            placeholder="Заголовок / ПІБ"
                                            className={inputCls}
                                        />

                                        <input
                                            type="text"
                                            value={it.subtitle || ''}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], subtitle: e.target.value }
                                                set({ items: next })
                                            }}
                                            placeholder="Звання / підзаголовок"
                                            className={inputCls}
                                        />

                                        <textarea
                                            rows={2}
                                            value={it.description || ''}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], description: e.target.value }
                                                set({ items: next })
                                            }}
                                            placeholder="Додатковий текст / контакти / години прийому..."
                                            className={inputCls}
                                        />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            }

            case 'dataTable': {
                const rawTable =
                    (block.tableData as { headers?: unknown; colWidths?: unknown; rows?: unknown } | undefined) ?? {}
                const headers: string[] = Array.isArray(rawTable.headers)
                    ? rawTable.headers.map((h) => String(h ?? ''))
                    : ['№', 'Назва', 'Опис']
                const colCount = Math.max(headers.length, 1)
                const colWidths: string[] = Array.from({ length: colCount }, (_, ci) =>
                    Array.isArray(rawTable.colWidths) ? String(rawTable.colWidths[ci] ?? '') : '',
                )
                const rows: string[][] = Array.isArray(rawTable.rows)
                    ? rawTable.rows.map((r) =>
                          Array.from({ length: colCount }, (_, ci) =>
                              Array.isArray(r) ? String(r[ci] ?? '') : '',
                          ),
                      )
                    : []

                const updateTable = (
                    nextHeaders: string[],
                    nextRows: string[][],
                    nextWidths: string[] = colWidths,
                ) => {
                    set({
                        tableData: {
                            headers: nextHeaders,
                            colWidths: nextWidths,
                            rows: nextRows,
                        },
                    })
                }

                const moveRow = (idx: number, dir: -1 | 1) => {
                    const target = idx + dir
                    if (target < 0 || target >= rows.length) return
                    const next = [...rows]
                    ;[next[idx], next[target]] = [next[target], next[idx]]
                    updateTable(headers, next)
                }

                return (
                    <div className="space-y-4">
                        <Field label="Заголовок таблиці">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                placeholder="Напр. Інструктори та екзаменатори"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Опис / підзаголовок">
                            <textarea
                                rows={2}
                                value={str('description')}
                                onChange={(e) => set({ description: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Колір шапки таблиці">
                                <ColorSelect
                                    value={str('headerColor') || 'blue'}
                                    onChange={(v) => set({ headerColor: v })}
                                />
                            </Field>
                            <Field label="Фон секції">
                                <BgSelect
                                    value={str('background') || 'transparent'}
                                    onChange={(v) => set({ background: v })}
                                />
                            </Field>
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs text-slate-200">
                            <input
                                type="checkbox"
                                checked={block.splitMultilineCells !== false}
                                onChange={(e) => set({ splitMultilineCells: e.target.checked })}
                                className="h-4 w-4 rounded accent-blue-600"
                            />
                            <span>Розділяти рядки всередині клітинки лінією (Enter = новий підрядок)</span>
                        </label>

                        {/* Колонки / шапка */}
                        <div className="space-y-2.5 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Колонки ({headers.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const nextHeaders = [...headers, `Колонка ${headers.length + 1}`]
                                        const nextWidths = [...colWidths, '']
                                        const nextRows = rows.map((r) => [...r, ''])
                                        updateTable(nextHeaders, nextRows, nextWidths)
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-700"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Колонка
                                </button>
                            </div>
                            <p className="text-[11px] text-slate-400">
                                Ширину можна задати у % або px (напр. 15% або 120px). Якщо всі назви колонок порожні — шапка приховується.
                            </p>
                            <div className="space-y-1.5">
                                {headers.map((h, ci) => (
                                    <div key={ci} className="flex items-center gap-1.5">
                                        <span className="w-6 text-center text-xs text-slate-500">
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
                                            placeholder={`Назва колонки ${ci + 1}`}
                                            className={`${inputCls} min-w-0 flex-1`}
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
                                            title="Ширина колонки, напр. 15% або 120px (порожньо = авто)"
                                            className={`${inputCls} w-20 shrink-0 text-center text-xs`}
                                        />
                                        <button
                                            type="button"
                                            disabled={headers.length <= 1}
                                            onClick={() => {
                                                const nextHeaders = headers.filter((_, idx) => idx !== ci)
                                                const nextWidths = colWidths.filter((_, idx) => idx !== ci)
                                                const nextRows = rows.map((r) =>
                                                    r.filter((_, idx) => idx !== ci),
                                                )
                                                updateTable(nextHeaders, nextRows, nextWidths)
                                            }}
                                            title="Видалити колонку"
                                            className="rounded p-1.5 text-red-400 hover:bg-red-950/50 disabled:opacity-30"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Рядки */}
                        <div className="space-y-3 border-t border-slate-800 pt-4">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                                    Рядки ({rows.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const firstColDefault =
                                            headers[0]?.trim() === '№' ? String(rows.length + 1) : ''
                                        const newRow = Array.from({ length: colCount }, (_, ci) =>
                                            ci === 0 ? firstColDefault : '',
                                        )
                                        updateTable(headers, [...rows, newRow])
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати рядок
                                </button>
                            </div>
                            <p className="text-[11px] text-slate-400">
                                Підказка: натисніть Enter всередині клітинки, щоб розділити її на кілька підрядків лінією.
                            </p>

                            {rows.map((row, ri) => (
                                <div
                                    key={ri}
                                    className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-slate-300">
                                            Рядок #{ri + 1}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                disabled={ri === 0}
                                                onClick={() => moveRow(ri, -1)}
                                                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                            >
                                                <ArrowUp className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={ri === rows.length - 1}
                                                onClick={() => moveRow(ri, 1)}
                                                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                            >
                                                <ArrowDown className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const next = rows.filter((_, i) => i !== ri)
                                                    updateTable(headers, next)
                                                }}
                                                className="rounded p-1 text-red-400 hover:bg-red-950/50"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    {headers.map((h, ci) => {
                                        const val = row[ci] ?? ''
                                        const lineCount = val.split(/\r?\n/).length
                                        const textareaRows = Math.min(8, Math.max(lineCount > 1 ? lineCount : 1, val.length > 70 ? 2 : 1))
                                        return (
                                            <div key={ci}>
                                                <label className="mb-0.5 block text-[11px] font-medium text-slate-400">
                                                    {h.trim() || `Колонка ${ci + 1}`}
                                                </label>
                                                <textarea
                                                    rows={textareaRows}
                                                    value={val}
                                                    onChange={(e) => {
                                                        const nextRows = rows.map((r, rIdx) =>
                                                            rIdx === ri
                                                                ? r.map((cell, cIdx) =>
                                                                      cIdx === ci ? e.target.value : cell,
                                                                  )
                                                                : r,
                                                        )
                                                        updateTable(headers, nextRows)
                                                    }}
                                                    className={inputCls}
                                                />
                                            </div>
                                        )
                                    })}
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }

            case 'image':
                return (
                    <div className="space-y-4">
                        <Field label="Шлях або URL зображення">
                            <input
                                type="text"
                                value={str('externalUrl')}
                                onChange={(e) => set({ externalUrl: e.target.value })}
                                placeholder="/avia-park.jpg або https://..."
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підпис">
                            <input
                                type="text"
                                value={str('caption')}
                                onChange={(e) => set({ caption: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                    </div>
                )

            case 'youtube':
                return (
                    <div className="space-y-4">
                        <Field label="Посилання на YouTube">
                            <input
                                type="text"
                                value={str('url')}
                                onChange={(e) => set({ url: e.target.value })}
                                placeholder="https://www.youtube.com/watch?v=..."
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підпис">
                            <input
                                type="text"
                                value={str('caption')}
                                onChange={(e) => set({ caption: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                    </div>
                )

            case 'dynamicShowcase': {
                const w = str('widget') || 'courses'
                const isNewsWidget =
                    w === 'latestNews' || w === 'libraryNews' || w === 'untaggedNews'
                return (
                    <div className="space-y-4">
                        <Field label="Тип вітрини">
                            <select
                                value={w}
                                onChange={(e) => {
                                    const nextWidget = e.target.value
                                    const patch: Record<string, unknown> = { widget: nextWidget }
                                    const curTitle = str('title').trim()
                                    const curBadge = str('badgeText').trim()
                                    const curHref = str('ctaHref').trim()
                                    if (nextWidget === 'libraryNews') {
                                        if (
                                            !curTitle ||
                                            curTitle === 'Останні новини' ||
                                            curTitle === 'Новини без тегів'
                                        ) {
                                            patch.title = 'Новини бібліотеки'
                                        }
                                        if (!curBadge || curBadge === 'Події коледжу') {
                                            patch.badgeText = 'Бібліотека'
                                        }
                                        if (!curHref || curHref === '/news' || curHref === '/news?tag=untagged') {
                                            patch.ctaHref = '/news?tag=library'
                                        }
                                    } else if (nextWidget === 'untaggedNews') {
                                        if (
                                            !curTitle ||
                                            curTitle === 'Останні новини' ||
                                            curTitle === 'Новини бібліотеки'
                                        ) {
                                            patch.title = 'Новини без тегів'
                                        }
                                        if (!curBadge || curBadge === 'Бібліотека') {
                                            patch.badgeText = 'Події коледжу'
                                        }
                                        if (!curHref || curHref === '/news' || curHref === '/news?tag=library') {
                                            patch.ctaHref = '/news?tag=untagged'
                                        }
                                    } else if (nextWidget === 'latestNews') {
                                        if (curTitle === 'Новини бібліотеки' || curTitle === 'Новини без тегів') {
                                            patch.title = 'Останні новини'
                                        }
                                        if (curBadge === 'Бібліотека') {
                                            patch.badgeText = 'Події коледжу'
                                        }
                                        if (curHref === '/news?tag=library' || curHref === '/news?tag=untagged') {
                                            patch.ctaHref = '/news'
                                        }
                                    }
                                    set(patch)
                                }}
                                className={inputCls}
                            >
                                <option value="courses">Каталог спеціальностей та курсів</option>
                                <option value="latestNews">Останні новини коледжу</option>
                                <option value="libraryNews">Новини бібліотеки (тег «library»)</option>
                                <option value="untaggedNews">Новини без тегів</option>
                            </select>
                        </Field>
                        {isNewsWidget && (
                            <>
                                <Field label="Бейдж над заголовком">
                                    <input
                                        type="text"
                                        value={str('badgeText')}
                                        onChange={(e) => set({ badgeText: e.target.value })}
                                        placeholder={w === 'libraryNews' ? 'Бібліотека' : 'Події коледжу'}
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="Заголовок">
                                    <input
                                        type="text"
                                        value={str('title')}
                                        onChange={(e) => set({ title: e.target.value })}
                                        placeholder={
                                            w === 'libraryNews'
                                                ? 'Новини бібліотеки'
                                                : w === 'untaggedNews'
                                                  ? 'Новини без тегів'
                                                  : 'Останні новини'
                                        }
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="Кількість новин">
                                    <input
                                        type="number"
                                        min={1}
                                        max={12}
                                        value={
                                            typeof block.limit === 'number'
                                                ? block.limit
                                                : w === 'libraryNews' || w === 'untaggedNews'
                                                  ? 6
                                                  : 4
                                        }
                                        onChange={(e) => set({ limit: Number(e.target.value) || 4 })}
                                        className={inputCls}
                                    />
                                </Field>
                                <div className="grid grid-cols-2 gap-3">
                                    <Field label="Кнопка — текст">
                                        <input
                                            type="text"
                                            value={str('ctaLabel')}
                                            onChange={(e) => set({ ctaLabel: e.target.value })}
                                            placeholder="Всі новини"
                                            className={inputCls}
                                        />
                                    </Field>
                                    <Field label="Кнопка — посилання">
                                        <input
                                            type="text"
                                            value={str('ctaHref')}
                                            onChange={(e) => set({ ctaHref: e.target.value })}
                                            placeholder={
                                                w === 'libraryNews'
                                                    ? '/news?tag=library'
                                                    : w === 'untaggedNews'
                                                      ? '/news?tag=untagged'
                                                      : '/news'
                                            }
                                            className={inputCls}
                                        />
                                    </Field>
                                </div>
                            </>
                        )}
                    </div>
                )
            }

            case 'testimonials': {
                const items = arr<{ name: string; role?: string; quote: string; color?: string }>('items')
                return (
                    <div className="space-y-4">
                        <Field label="Заголовок">
                            <input
                                type="text"
                                value={str('title')}
                                onChange={(e) => set({ title: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Підзаголовок">
                            <textarea
                                rows={2}
                                value={str('subtitle')}
                                onChange={(e) => set({ subtitle: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="space-y-3 border-t border-slate-800 pt-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">Відгуки ({items.length})</span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        set({
                                            items: [
                                                ...items,
                                                { name: 'Новий випускник', role: 'Спеціальність', quote: 'Текст відгуку...', color: 'blue' },
                                            ],
                                        })
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати
                                </button>
                            </div>
                            {items.map((it, i) => (
                                <div key={i} className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={it.name}
                                            onChange={(e) => {
                                                const next = [...items]
                                                next[i] = { ...next[i], name: e.target.value }
                                                set({ items: next })
                                            }}
                                            placeholder="Ім’я"
                                            className={`${inputCls} flex-1`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => set({ items: items.filter((_, idx) => idx !== i) })}
                                            className="rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <input
                                        type="text"
                                        value={it.role || ''}
                                        onChange={(e) => {
                                            const next = [...items]
                                            next[i] = { ...next[i], role: e.target.value }
                                            set({ items: next })
                                        }}
                                        placeholder="Посада / спеціальність"
                                        className={inputCls}
                                    />
                                    <textarea
                                        rows={2}
                                        value={it.quote}
                                        onChange={(e) => {
                                            const next = [...items]
                                            next[i] = { ...next[i], quote: e.target.value }
                                            set({ items: next })
                                        }}
                                        placeholder="Цитата"
                                        className={inputCls}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }

            case 'partnersStrip': {
                const items = arr<{ label: string; href?: string }>('items')
                return (
                    <div className="space-y-4">
                        <Field label="Заголовок стрічки">
                            <input
                                type="text"
                                value={str('badgeText')}
                                onChange={(e) => set({ badgeText: e.target.value })}
                                className={inputCls}
                            />
                        </Field>
                        <div className="space-y-2 border-t border-slate-800 pt-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">Партнери ({items.length})</span>
                                <button
                                    type="button"
                                    onClick={() => set({ items: [...items, { label: 'Новий партнер', href: '' }] })}
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Додати
                                </button>
                            </div>
                            {items.map((it, i) => (
                                <div key={i} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={it.label}
                                        onChange={(e) => {
                                            const next = [...items]
                                            next[i] = { ...next[i], label: e.target.value }
                                            set({ items: next })
                                        }}
                                        placeholder="Назва"
                                        className={`${inputCls} flex-1`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => set({ items: items.filter((_, idx) => idx !== i) })}
                                        className="rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }

            default:
                return (
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-300">
                        Цей блок ({getBlockLabel(block.blockType)}) підтримує розширене редагування в адмін-панелі Payload.
                        Ви можете переміщувати його вгору/вниз або видалити прямо тут.
                    </div>
                )
        }
    }

    return (
        <aside
            data-admin-bar="true"
            className="fixed top-0 right-0 bottom-0 z-[65] flex w-full max-w-[430px] flex-col border-l border-slate-700/80 bg-slate-950 text-slate-100 shadow-2xl"
        >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                <div>
                    <div className="text-[11px] font-semibold tracking-wider text-sky-400 uppercase">
                        Блок #{blockIndex + 1}
                    </div>
                    <h3 className="text-base font-bold text-white">{getBlockLabel(block.blockType)}</h3>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                    title="Закрити панель"
                >
                    <X className="h-5 w-5" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">{renderBody()}</div>

            <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
                <button
                    type="button"
                    onClick={onDelete}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
                >
                    <Trash2 className="h-3.5 w-3.5" />
                    Видалити блок
                </button>
                <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                >
                    Готово
                </button>
            </div>

            <PdfPickerModal
                open={pdfTarget !== null}
                onClose={() => setPdfTarget(null)}
                onSelect={(doc) => {
                    if (pdfTarget) pdfTarget(doc)
                }}
            />
            <NewsPickerModal
                open={newsTarget !== null}
                onClose={() => setNewsTarget(null)}
                onSelect={(news) => {
                    if (newsTarget) newsTarget(news)
                }}
            />
            <CreateSubpageModal
                open={subpageTarget !== null}
                currentSlug={currentSlug}
                initialTitle={subpageTarget?.initialTitle}
                onClose={() => setSubpageTarget(null)}
                onCreated={(res) => {
                    if (subpageTarget) subpageTarget.onApply(res)
                }}
            />
        </aside>
    )
}
