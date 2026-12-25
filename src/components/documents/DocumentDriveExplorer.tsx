'use client'

import { useEffect, useMemo, useState } from 'react'
import {
    ArrowLeft,
    ArrowRight,
    ChevronRight,
    Download,
    ExternalLink,
    Eye,
    FilePlus2,
    FileSpreadsheet,
    FileText,
    Folder,
    FolderOpen,
    FolderPlus,
    Loader2,
    Maximize2,
    Minimize2,
    Pencil,
    Plus,
    Presentation,
    Search,
    Trash2,
    X,
} from 'lucide-react'

import { OfficeDocumentViewer } from '@/components/documents/OfficeDocumentViewer'
import { PdfCanvasViewer } from '@/components/documents/PdfCanvasViewer'
import {
    PdfPickerModal,
    type PickedDocument,
} from '@/components/cms/visual-builder/PdfPickerModal'
import {
    addFileAtPath,
    addFolderAtPath,
    deleteNodeById,
    moveNodeById,
    renameNodeById,
    type DriveNode,
} from '@/lib/document-hub-tree'
import type { OfficePreviewData } from '@/lib/office-preview'

export type { DriveNode }

type PreviewPayload = {
    preview: OfficePreviewData
    inlineFileUrl: string | null
    downloadUrl: string | null
}

function extractDocumentId(href?: string | null): string | null {
    if (!href) return null
    const m = href.trim().match(/^\/documents\/(\d+)(?:[/?#].*)?$/)
    return m ? m[1] : null
}

function isPdfEmbedUrl(href?: string | null): boolean {
    if (!href) return false
    const clean = href.trim().toLowerCase()
    return (
        clean.endsWith('.pdf') ||
        clean.includes('.pdf?') ||
        clean.startsWith('/uploads/') ||
        clean.includes('/documents/file/')
    )
}

function pluralUkr(n: number, one: string, few: string, many: string): string {
    const abs = Math.abs(n) % 100
    const mod10 = abs % 10
    if (abs > 10 && abs < 20) return `${n} ${many}`
    if (mod10 === 1) return `${n} ${one}`
    if (mod10 >= 2 && mod10 <= 4) return `${n} ${few}`
    return `${n} ${many}`
}

function countSubtree(nodes: DriveNode[]): { folders: number; files: number } {
    let folders = 0
    let files = 0
    for (const n of nodes) {
        if (n.isFolder) {
            folders += 1
            const sub = countSubtree(n.children ?? [])
            folders += sub.folders
            files += sub.files
        } else if (n.href) {
            files += 1
        }
    }
    return { folders, files }
}

function formatFolderSummary(nodes: DriveNode[]): string {
    const { folders, files } = countSubtree(nodes)
    const parts: string[] = []
    if (folders > 0) parts.push(pluralUkr(folders, 'папка', 'папки', 'папок'))
    if (files > 0) parts.push(pluralUkr(files, 'документ', 'документи', 'документів'))
    return parts.length > 0 ? parts.join(' · ') : 'Порожня папка'
}

function inferTagFromPicked(doc: PickedDocument): string {
    const ext = (doc.filename || '').toLowerCase().split('.').pop() || ''
    if (
        ext === 'xlsx' ||
        ext === 'xls' ||
        doc.mimeType?.includes('excel') ||
        doc.mimeType?.includes('spreadsheet')
    ) {
        return 'Excel'
    }
    if (
        ext === 'pptx' ||
        ext === 'ppt' ||
        doc.mimeType?.includes('powerpoint') ||
        doc.mimeType?.includes('presentation')
    ) {
        return 'PPT'
    }
    if (ext === 'docx' || ext === 'doc' || doc.mimeType?.includes('word')) {
        return 'Word'
    }
    return 'PDF'
}

function inferFormat(href?: string | null, explicitTag?: string) {
    const tag = (explicitTag || '').trim()
    const clean = (href || '').toLowerCase()

    if (tag.toLowerCase() === 'excel' || clean.endsWith('.xlsx') || clean.endsWith('.xls')) {
        return {
            label: tag || 'Excel',
            badgeCls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
            iconCls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
            Icon: FileSpreadsheet,
        }
    }
    if (tag.toLowerCase() === 'ppt' || clean.endsWith('.pptx') || clean.endsWith('.ppt')) {
        return {
            label: tag || 'PPT',
            badgeCls: 'bg-orange-500/12 text-orange-700 dark:text-orange-300',
            iconCls: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
            Icon: Presentation,
        }
    }
    if (tag.toLowerCase() === 'word' || clean.endsWith('.docx') || clean.endsWith('.doc')) {
        return {
            label: tag || 'Word',
            badgeCls: 'bg-blue-500/12 text-blue-700 dark:text-blue-300',
            iconCls: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
            Icon: FileText,
        }
    }
    if (tag.toLowerCase() === 'pdf' || isPdfEmbedUrl(href) || extractDocumentId(href)) {
        return {
            label: tag || 'PDF',
            badgeCls: 'bg-red-500/12 text-red-700 dark:text-red-300',
            iconCls: 'bg-red-500/15 text-red-600 dark:text-red-400',
            Icon: FileText,
        }
    }
    return {
        label: tag || 'Посилання',
        badgeCls: 'bg-slate-500/12 text-slate-700 dark:text-slate-300',
        iconCls: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
        Icon: ExternalLink,
    }
}

type SearchFolderHit = {
    node: DriveNode
    trail: Array<{ id: string; title: string }>
}

type SearchFileHit = {
    node: DriveNode
    trail: string[]
}

function flattenSearch(
    nodes: DriveNode[],
    query: string,
    trailNodes: Array<{ id: string; title: string }> = [],
): { folders: SearchFolderHit[]; files: SearchFileHit[] } {
    const q = query.trim().toLowerCase()
    const folders: SearchFolderHit[] = []
    const files: SearchFileHit[] = []

    for (const node of nodes) {
        if (node.isFolder) {
            if (node.title.toLowerCase().includes(q)) {
                folders.push({ node, trail: [...trailNodes, { id: node.id, title: node.title }] })
            }
            if (node.children && node.children.length > 0) {
                const sub = flattenSearch(node.children, query, [
                    ...trailNodes,
                    { id: node.id, title: node.title },
                ])
                folders.push(...sub.folders)
                files.push(...sub.files)
            }
        } else if (
            node.href &&
            (node.title.toLowerCase().includes(q) || (node.tag || '').toLowerCase().includes(q))
        ) {
            files.push({ node, trail: trailNodes.map((t) => t.title) })
        }
    }

    return { folders, files }
}

const elevatedHeaderCls =
    'rounded-2xl border border-border/80 bg-card/95 p-6 shadow-md shadow-black/5 backdrop-blur-sm dark:border-slate-800/90 dark:bg-slate-900/85 dark:shadow-xl dark:shadow-black/30 sm:p-7'

const elevatedCardCls =
    'rounded-2xl border border-border/80 bg-card/95 shadow-sm shadow-black/5 transition-all duration-200 hover:-translate-y-1 hover:border-blue-500/60 hover:shadow-xl hover:shadow-blue-500/10 dark:border-slate-800/90 dark:bg-slate-900/75 dark:shadow-lg dark:shadow-black/25'

export function DocumentDriveExplorer({
    title,
    description,
    rootLabel = 'Усі документи',
    nodes,
    showSearch = true,
    editMode = false,
    onNodesChange,
}: {
    title?: string
    description?: string
    rootLabel?: string
    nodes: DriveNode[]
    showSearch?: boolean
    editMode?: boolean
    onNodesChange?: (nextNodes: DriveNode[]) => void
}) {
    const [pathIds, setPathIds] = useState<string[]>([])
    const [search, setSearch] = useState('')
    const [activeFile, setActiveFile] = useState<{
        title: string
        href: string
        trail?: string[]
        tag?: string
    } | null>(null)
    const [previewCache, setPreviewCache] = useState<Record<string, PreviewPayload>>({})
    const [loadingDocId, setLoadingDocId] = useState<string | null>(null)
    const [previewError, setPreviewError] = useState<string | null>(null)
    const [isExpanded, setIsExpanded] = useState(false)

    // Стан для багаторівневого редагування у режимі конструктора
    const [newFolderOpen, setNewFolderOpen] = useState(false)
    const [newFolderName, setNewFolderName] = useState('')
    const [pickerOpen, setPickerOpen] = useState(false)
    const [renameTarget, setRenameTarget] = useState<{ id: string; title: string } | null>(null)

    const canEdit = editMode && Boolean(onNodesChange)

    const { breadcrumbs, currentNodes, activePathIds } = useMemo(() => {
        const crumbs: DriveNode[] = []
        const validIds: string[] = []
        let cursor = nodes
        for (const id of pathIds) {
            const match = cursor.find((n) => n.id === id && n.isFolder)
            if (!match) break
            crumbs.push(match)
            validIds.push(id)
            cursor = match.children ?? []
        }
        return { breadcrumbs: crumbs, currentNodes: cursor, activePathIds: validIds }
    }, [nodes, pathIds])

    const totalStats = useMemo(() => countSubtree(nodes), [nodes])

    const q = search.trim()
    const searchResults = useMemo(() => {
        if (!q) return null
        return flattenSearch(nodes, q)
    }, [nodes, q])

    const currentFolders = useMemo(() => currentNodes.filter((n) => n.isFolder), [currentNodes])
    const currentFiles = useMemo(
        () => currentNodes.filter((n) => !n.isFolder && Boolean(n.href)),
        [currentNodes],
    )

    const activeDocId = activeFile ? extractDocumentId(activeFile.href) : null

    useEffect(() => {
        if (!activeFile) {
            setIsExpanded(false)
            return
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setActiveFile(null)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [activeFile])

    useEffect(() => {
        if (!activeDocId) {
            setPreviewError(null)
            return
        }
        if (previewCache[activeDocId]) {
            setPreviewError(null)
            return
        }

        let cancelled = false
        setLoadingDocId(activeDocId)
        setPreviewError(null)

        fetch(`/api/documents/${activeDocId}/preview`, { cache: 'no-store' })
            .then(async (res) => {
                const json = (await res.json()) as PreviewPayload & { error?: string }
                if (!res.ok) {
                    throw new Error(json.error || 'Не вдалося завантажити документ')
                }
                if (!cancelled) {
                    setPreviewCache((prev) => ({ ...prev, [activeDocId]: json }))
                }
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setPreviewError(err instanceof Error ? err.message : 'Помилка завантаження документа')
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingDocId(null)
            })

        return () => {
            cancelled = true
        }
    }, [activeDocId, previewCache])

    const currentTrailTitles = useMemo(() => breadcrumbs.map((b) => b.title), [breadcrumbs])
    const activePreview = activeDocId ? previewCache[activeDocId] : undefined

    const handleCreateFolderHere = () => {
        if (!onNodesChange) return
        const clean = newFolderName.trim()
        if (!clean) return
        onNodesChange(addFolderAtPath(nodes, activePathIds, clean))
        setNewFolderName('')
        setNewFolderOpen(false)
    }

    const handleAddPickedDoc = (doc: PickedDocument) => {
        if (!onNodesChange) return
        onNodesChange(
            addFileAtPath(nodes, activePathIds, {
                title: doc.title,
                href: doc.href,
                tag: inferTagFromPicked(doc),
            }),
        )
    }

    const handleConfirmRename = () => {
        if (!onNodesChange || !renameTarget) return
        const clean = renameTarget.title.trim()
        if (!clean) return
        onNodesChange(renameNodeById(nodes, renameTarget.id, clean))
        setRenameTarget(null)
    }

    return (
        <div className="space-y-8">
            {/* Шапка, пошук та хлібні крихти */}
            <div className={elevatedHeaderCls}>
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                {title || rootLabel}
                            </h1>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:ring-blue-800/60">
                                <Folder className="h-3.5 w-3.5" />
                                {pluralUkr(totalStats.folders, 'папка', 'папки', 'папок')} ·{' '}
                                {pluralUkr(totalStats.files, 'документ', 'документи', 'документів')}
                            </span>
                        </div>
                        {description && (
                            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>

                    {showSearch && (
                        <div className="relative w-full lg:max-w-sm">
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                placeholder="Швидкий пошук по всіх документах..."
                                className="w-full rounded-xl border border-border/80 bg-background py-2.5 pr-9 pl-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        setSearch('')
                                    }}
                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    title="Очистити пошук"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Хлібні крихти + кнопки керування структурою у поточній папці */}
                {!searchResults && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                            {breadcrumbs.length > 0 && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        setPathIds(activePathIds.slice(0, -1))
                                    }}
                                    className="mr-1 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm transition hover:bg-muted"
                                >
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                    <span>Назад</span>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setPathIds([])
                                }}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                                    breadcrumbs.length === 0
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                            >
                                <Folder className="h-3.5 w-3.5" />
                                <span>{rootLabel}</span>
                            </button>

                            {breadcrumbs.map((crumb, idx) => {
                                const isLast = idx === breadcrumbs.length - 1
                                return (
                                    <div key={crumb.id} className="inline-flex items-center gap-2">
                                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                setPathIds(activePathIds.slice(0, idx + 1))
                                            }}
                                            className={`max-w-[260px] cursor-pointer truncate rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                                                isLast
                                                    ? 'bg-blue-600 text-white shadow-sm'
                                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                            }`}
                                            title={crumb.title}
                                        >
                                            {crumb.title}
                                        </button>
                                    </div>
                                )
                            })}
                        </div>

                        {canEdit && (
                            <div
                                className="flex flex-wrap items-center gap-2"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <button
                                    type="button"
                                    onClick={() => setNewFolderOpen((v) => !v)}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-600/15 px-3 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-600 hover:text-white dark:text-sky-300"
                                >
                                    <FolderPlus className="h-3.5 w-3.5" />
                                    <span>+ Нова папка</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPickerOpen(true)}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500"
                                >
                                    <FilePlus2 className="h-3.5 w-3.5" />
                                    <span>+ Додати документ</span>
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Форма швидкого створення папки на поточному рівні */}
                {canEdit && newFolderOpen && !searchResults && (
                    <div
                        className="mt-4 flex flex-col gap-2 rounded-xl border border-blue-500/40 bg-blue-500/5 p-3.5 sm:flex-row sm:items-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <input
                            type="text"
                            value={newFolderName}
                            onChange={(e) => setNewFolderName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCreateFolderHere()
                                if (e.key === 'Escape') setNewFolderOpen(false)
                            }}
                            placeholder="Назва нової папки (напр. На базі 9 класів)..."
                            autoFocus
                            className="flex-1 rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                        />
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleCreateFolderHere}
                                className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                            >
                                Створити папку
                            </button>
                            <button
                                type="button"
                                onClick={() => setNewFolderOpen(false)}
                                className="cursor-pointer rounded-xl border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:bg-muted"
                            >
                                Скасувати
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Результати глобального пошуку */}
            {searchResults ? (
                <div className="space-y-8">
                    <div className="flex items-center justify-between px-1 text-sm text-muted-foreground">
                        <span>
                            Знайдено: {pluralUkr(searchResults.folders.length, 'папку', 'папки', 'папок')} та{' '}
                            {pluralUkr(searchResults.files.length, 'документ', 'документи', 'документів')}
                        </span>
                    </div>

                    {searchResults.folders.length === 0 && searchResults.files.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-border bg-card/80 p-12 text-center shadow-sm">
                            <Search className="mx-auto mb-3 h-10 w-10 text-muted-foreground/60" />
                            <h3 className="text-base font-semibold">Нічого не знайдено</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Спробуйте змінити запит або очистіть рядок пошуку.
                            </p>
                        </div>
                    ) : (
                        <>
                            {searchResults.folders.length > 0 && (
                                <div className="space-y-4">
                                    <h2 className="px-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        Папки ({searchResults.folders.length})
                                    </h2>
                                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                        {searchResults.folders.map((hit) => (
                                            <button
                                                key={hit.node.id}
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    setPathIds(hit.trail.map((t) => t.id))
                                                    setSearch('')
                                                }}
                                                className={`${elevatedCardCls} group flex cursor-pointer items-start gap-4 p-5 text-left`}
                                            >
                                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 transition group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/70 dark:text-blue-400 dark:ring-blue-800/60">
                                                    <FolderOpen className="h-6 w-6" />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-semibold text-foreground line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                                                        {hit.node.title}
                                                    </div>
                                                    <div className="mt-1.5 truncate text-xs text-muted-foreground">
                                                        {hit.trail.slice(0, -1).map((t) => t.title).join(' / ') ||
                                                            rootLabel}
                                                    </div>
                                                </div>
                                                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {searchResults.files.length > 0 && (
                                <div className="space-y-4">
                                    <h2 className="px-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        Документи ({searchResults.files.length})
                                    </h2>
                                    <div className="grid gap-4 md:grid-cols-2">
                                        {searchResults.files.map((hit) => {
                                            const fmt = inferFormat(hit.node.href, hit.node.tag)
                                            const Icon = fmt.Icon
                                            return (
                                                <button
                                                    key={hit.node.id}
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        setActiveFile({
                                                            title: hit.node.title,
                                                            href: hit.node.href!,
                                                            trail: hit.trail,
                                                            tag: fmt.label,
                                                        })
                                                    }}
                                                    className={`${elevatedCardCls} group flex cursor-pointer items-center gap-4 p-4.5 text-left`}
                                                >
                                                    <div
                                                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${fmt.iconCls}`}
                                                    >
                                                        <Icon className="h-5 w-5" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-semibold text-foreground line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                                                            {hit.node.title}
                                                        </div>
                                                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                                            <span
                                                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${fmt.badgeCls}`}
                                                            >
                                                                {fmt.label}
                                                            </span>
                                                            {hit.trail.length > 0 && (
                                                                <span className="truncate">
                                                                    {hit.trail.join(' → ')}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-muted px-3 py-1.5 text-xs font-semibold text-foreground transition group-hover:bg-blue-600 group-hover:text-white">
                                                        <Eye className="h-3.5 w-3.5" />
                                                        <span className="hidden sm:inline">Переглянути</span>
                                                    </span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            ) : (
                /* Звичайний режим провідника (поточна папка) */
                <div className="space-y-8">
                    {(currentFolders.length > 0 || canEdit) && (
                        <div className="space-y-4">
                            <h2 className="px-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                Розділи та папки ({currentFolders.length})
                            </h2>
                            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {currentFolders.map((folder, fIdx) => {
                                    const summary = formatFolderSummary(folder.children ?? [])
                                    return (
                                        <div key={folder.id} className="group relative h-full">
                                            {canEdit && onNodesChange && (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 p-1 text-white shadow-lg"
                                                >
                                                    <button
                                                        type="button"
                                                        disabled={fIdx === 0}
                                                        onClick={() =>
                                                            onNodesChange(moveNodeById(nodes, folder.id, -1))
                                                        }
                                                        className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                                                        title="Посунути назад"
                                                    >
                                                        <ArrowLeft className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={fIdx === currentFolders.length - 1}
                                                        onClick={() =>
                                                            onNodesChange(moveNodeById(nodes, folder.id, 1))
                                                        }
                                                        className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                                                        title="Посунути вперед"
                                                    >
                                                        <ArrowRight className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setRenameTarget({
                                                                id: folder.id,
                                                                title: folder.title,
                                                            })
                                                        }
                                                        className="cursor-pointer rounded-lg p-1 text-sky-300 hover:bg-blue-600 hover:text-white"
                                                        title="Перейменувати папку"
                                                    >
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (
                                                                window.confirm(
                                                                    `Видалити папку «${folder.title}» разом з усім її вмістом?`,
                                                                )
                                                            ) {
                                                                onNodesChange(deleteNodeById(nodes, folder.id))
                                                            }
                                                        }}
                                                        className="cursor-pointer rounded-lg p-1 text-red-400 hover:bg-red-600 hover:text-white"
                                                        title="Видалити папку"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            )}

                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    setPathIds([...activePathIds, folder.id])
                                                }}
                                                className={`${elevatedCardCls} flex h-full w-full cursor-pointer items-start gap-4 p-5 text-left`}
                                            >
                                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 transition group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/70 dark:text-blue-400 dark:ring-blue-800/60">
                                                    <FolderOpen className="h-6 w-6" />
                                                </div>
                                                <div className={`min-w-0 flex-1 ${canEdit ? 'pt-7 sm:pt-6' : ''}`}>
                                                    <div className="text-base font-semibold leading-snug text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400">
                                                        {folder.title}
                                                    </div>
                                                    <div className="mt-1.5 text-xs text-muted-foreground">
                                                        {summary}
                                                    </div>
                                                </div>
                                                {!canEdit && (
                                                    <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                                                )}
                                            </button>
                                        </div>
                                    )
                                })}

                                {canEdit && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                setNewFolderOpen(true)
                                            }}
                                            className="flex min-h-[112px] cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-blue-500/45 bg-blue-50/40 p-5 text-sm font-semibold text-blue-600 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-500 hover:bg-blue-50 dark:bg-blue-950/20 dark:text-blue-400"
                                        >
                                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                                                <Plus className="h-5 w-5" />
                                            </span>
                                            <span>Створити папку тут</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                setPickerOpen(true)
                                            }}
                                            className="flex min-h-[112px] cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-emerald-500/45 bg-emerald-50/40 p-5 text-sm font-semibold text-emerald-700 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-500 hover:bg-emerald-50 dark:bg-emerald-950/20 dark:text-emerald-300"
                                        >
                                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                                                <FilePlus2 className="h-5 w-5" />
                                            </span>
                                            <span>Додати файл сюди</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {currentFiles.length > 0 && (
                        <div className="space-y-4">
                            <h2 className="px-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                Документи ({currentFiles.length})
                            </h2>
                            <div className="grid gap-4 md:grid-cols-2">
                                {currentFiles.map((file) => {
                                    const fmt = inferFormat(file.href, file.tag)
                                    const Icon = fmt.Icon
                                    return (
                                        <div key={file.id} className="group relative">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    setActiveFile({
                                                        title: file.title,
                                                        href: file.href!,
                                                        trail: currentTrailTitles,
                                                        tag: fmt.label,
                                                    })
                                                }}
                                                className={`${elevatedCardCls} flex w-full cursor-pointer items-center gap-4 p-4.5 text-left`}
                                            >
                                                <div
                                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${fmt.iconCls}`}
                                                >
                                                    <Icon className="h-5 w-5" />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-semibold leading-snug text-foreground line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                                                        {file.title}
                                                    </div>
                                                    <div className="mt-1.5 flex items-center gap-2">
                                                        <span
                                                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${fmt.badgeCls}`}
                                                        >
                                                            {fmt.label}
                                                        </span>
                                                    </div>
                                                </div>
                                                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/60 dark:text-blue-300">
                                                    <Eye className="h-3.5 w-3.5" />
                                                    <span className="hidden sm:inline">Переглянути</span>
                                                </span>
                                            </button>

                                            {canEdit && onNodesChange && (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="absolute -top-2.5 right-3 z-10 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/95 p-1 text-white shadow-lg"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setRenameTarget({ id: file.id, title: file.title })
                                                        }
                                                        className="cursor-pointer rounded p-1 text-sky-300 hover:bg-blue-600 hover:text-white"
                                                        title="Перейменувати файл"
                                                    >
                                                        <Pencil className="h-3 w-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onNodesChange(deleteNodeById(nodes, file.id))
                                                        }
                                                        className="cursor-pointer rounded p-1 text-red-400 hover:bg-red-600 hover:text-white"
                                                        title="Видалити файл"
                                                    >
                                                        <Trash2 className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {currentFolders.length === 0 && currentFiles.length === 0 && (
                        <div className="rounded-2xl border border-dashed border-border bg-card/80 p-12 text-center shadow-sm">
                            <FolderOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground/60" />
                            <h3 className="text-base font-semibold">У цій папці ще немає файлів</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {canEdit
                                    ? 'Натисніть «+ Нова папка» або «+ Додати документ» вище, щоб наповнити цей рівень.'
                                    : 'Поверніться назад або оберіть інший розділ.'}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* Модалка перейменування папки чи файлу */}
            {renameTarget && (
                <div
                    data-admin-bar="true"
                    className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                    onClick={(e) => {
                        e.stopPropagation()
                        if (e.target === e.currentTarget) setRenameTarget(null)
                    }}
                >
                    <div
                        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-sm font-bold">Перейменувати</h3>
                        <input
                            type="text"
                            value={renameTarget.title}
                            onChange={(e) =>
                                setRenameTarget((prev) =>
                                    prev ? { ...prev, title: e.target.value } : null,
                                )
                            }
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleConfirmRename()
                                if (e.key === 'Escape') setRenameTarget(null)
                            }}
                            autoFocus
                            className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                        />
                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setRenameTarget(null)}
                                className="cursor-pointer rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                            >
                                Скасувати
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmRename}
                                className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                                Зберегти
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Модалка вибору чи завантаження документа для поточної папки */}
            {canEdit && (
                <PdfPickerModal
                    open={pickerOpen}
                    onClose={() => setPickerOpen(false)}
                    onSelect={handleAddPickedDoc}
                />
            )}

            {/* Модальне вікно перегляду документа (акуратний розмір із можливістю розгорнути) */}
            {activeFile && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-6"
                    onClick={(e) => {
                        e.stopPropagation()
                        if (e.target === e.currentTarget) setActiveFile(null)
                    }}
                >
                    <div
                        className={`flex w-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-background shadow-2xl transition-all duration-200 ${
                            isExpanded
                                ? 'h-[94vh] max-w-6xl'
                                : 'h-[82vh] max-h-[860px] max-w-4xl'
                        }`}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3 text-white sm:px-5">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sky-300">
                                    <FileText className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="truncate text-sm font-semibold text-white">
                                        {activeFile.title}
                                    </h3>
                                    {activeFile.tag && (
                                        <span className="inline-block rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-300 uppercase">
                                            {activeFile.tag}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                                {(activePreview?.inlineFileUrl || activeFile.href) && (
                                    <a
                                        href={activePreview?.inlineFileUrl || activeFile.href}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="hidden items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 sm:inline-flex"
                                        title="Відкрити у новій вкладці"
                                    >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                        <span>Відкрити</span>
                                    </a>
                                )}
                                {(activePreview?.downloadUrl || activeDocId || activeFile.href) && (
                                    <a
                                        href={
                                            activePreview?.downloadUrl ||
                                            (activeDocId
                                                ? `/api/documents/${activeDocId}/download`
                                                : activeFile.href)
                                        }
                                        download
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 sm:px-3.5 sm:py-2"
                                    >
                                        <Download className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">Завантажити</span>
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setIsExpanded((v) => !v)}
                                    className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                                    title={isExpanded ? 'Згорнути вікно' : 'Розгорнути ширше'}
                                >
                                    {isExpanded ? (
                                        <Minimize2 className="h-4 w-4" />
                                    ) : (
                                        <Maximize2 className="h-4 w-4" />
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveFile(null)}
                                    className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                                    title="Закрити (Esc)"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-100/80 dark:bg-slate-900/70">
                            {activeDocId ? (
                                <div className="p-4 sm:p-6">
                                    {loadingDocId === activeDocId ? (
                                        <div className="flex min-h-[45vh] items-center justify-center gap-2 text-sm text-muted-foreground">
                                            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                                            <span>Завантаження документа...</span>
                                        </div>
                                    ) : previewError ? (
                                        <div className="rounded-xl border border-red-300 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                                            {previewError}
                                        </div>
                                    ) : activePreview ? (
                                        <OfficeDocumentViewer
                                            preview={activePreview.preview}
                                            inlineFileUrl={activePreview.inlineFileUrl}
                                            downloadUrl={activePreview.downloadUrl}
                                        />
                                    ) : null}
                                </div>
                            ) : isPdfEmbedUrl(activeFile.href) ? (
                                <div className="p-3 sm:p-5">
                                    <PdfCanvasViewer url={activeFile.href} downloadUrl={activeFile.href} />
                                </div>
                            ) : (
                                <div className="flex h-full min-h-[45vh] flex-col items-center justify-center p-8 text-center">
                                    <a
                                        href={activeFile.href}
                                        target={activeFile.href.startsWith('http') ? '_blank' : undefined}
                                        rel={activeFile.href.startsWith('http') ? 'noreferrer' : undefined}
                                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                                    >
                                        <span>Відкрити</span>
                                        <ExternalLink className="h-4 w-4" />
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
