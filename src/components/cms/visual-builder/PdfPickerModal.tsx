'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { FileSpreadsheet, FileText, Loader2, Plus, Presentation, Search, Upload, X } from 'lucide-react'

export type PickedDocument = {
    id: number | string
    title: string
    filename: string
    href: string
    url: string
    mimeType?: string
    filesize?: number | null
}

function getFileBadge(doc: PickedDocument) {
    const ext = (doc.filename || '').toLowerCase().split('.').pop() || ''
    if (ext === 'xlsx' || ext === 'xls' || doc.mimeType?.includes('excel') || doc.mimeType?.includes('spreadsheet')) {
        return { label: 'Excel', color: 'bg-emerald-500/15 text-emerald-400', icon: FileSpreadsheet }
    }
    if (ext === 'pptx' || ext === 'ppt' || doc.mimeType?.includes('powerpoint') || doc.mimeType?.includes('presentation')) {
        return { label: 'PPT', color: 'bg-orange-500/15 text-orange-400', icon: Presentation }
    }
    if (ext === 'docx' || ext === 'doc' || doc.mimeType?.includes('word')) {
        return { label: 'Word', color: 'bg-blue-500/15 text-blue-400', icon: FileText }
    }
    return { label: 'PDF', color: 'bg-red-500/15 text-red-400', icon: FileText }
}

function formatSize(bytes?: number | null): string {
    if (!bytes) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function PdfPickerModal({
    open,
    onClose,
    onSelect,
}: {
    open: boolean
    onClose: () => void
    onSelect: (doc: PickedDocument) => void
}) {
    const [query, setQuery] = useState('')
    const [docs, setDocs] = useState<PickedDocument[]>([])
    const [totalDocs, setTotalDocs] = useState(0)
    const [loading, setLoading] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const loadDocs = useCallback(async (q: string) => {
        setLoading(true)
        setErrorMsg(null)
        try {
            const res = await fetch(
                `/api/page-builder/documents?q=${encodeURIComponent(q)}&limit=30`,
                { credentials: 'include', cache: 'no-store' },
            )
            const data = (await res.json()) as {
                docs?: PickedDocument[]
                totalDocs?: number
                error?: string
            }
            if (!res.ok) {
                setErrorMsg(data.error || 'Помилка завантаження документів')
                return
            }
            setDocs(data.docs ?? [])
            setTotalDocs(data.totalDocs ?? 0)
        } catch {
            setErrorMsg('Не вдалося з’єднатися із сервером')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        if (!open) return
        const timer = setTimeout(() => {
            loadDocs(query)
        }, 200)
        return () => clearTimeout(timer)
    }, [open, query, loadDocs])

    const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        setUploading(true)
        setErrorMsg(null)
        try {
            const fd = new FormData()
            fd.append('file', file)
            const res = await fetch('/api/page-builder/documents', {
                method: 'POST',
                credentials: 'include',
                body: fd,
            })
            const data = (await res.json()) as { doc?: PickedDocument; error?: string }
            if (!res.ok || !data.doc) {
                setErrorMsg(data.error || 'Не вдалося завантажити PDF')
                return
            }
            onSelect(data.doc)
            onClose()
        } catch {
            setErrorMsg('Помилка завантаження файлу')
        } finally {
            setUploading(false)
            if (fileInputRef.current) fileInputRef.current.value = ''
        }
    }

    if (!open) return null

    return (
        <div
            data-admin-bar="true"
            className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-4"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose()
            }}
        >
            <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 text-slate-100 shadow-2xl">
                {/* Шапка */}
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
                    <div className="min-w-0">
                        <h3 className="text-base font-bold text-white">Обрати документ із бази</h3>
                        <p className="text-xs text-slate-400">
                            PDF, Word (.docx), Excel (.xlsx) та PowerPoint (.pptx) — тільки перегляд
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Пошук + кнопка швидкого завантаження */}
                <div className="flex flex-col gap-2.5 border-b border-slate-800 px-5 py-3.5 sm:flex-row">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Пошук за назвою, файлом або ID..."
                            autoFocus
                            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                        />
                    </div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                        onChange={handleUploadFile}
                        className="hidden"
                    />
                    <button
                        type="button"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
                    >
                        {uploading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Upload className="h-4 w-4" />
                        )}
                        <span>{uploading ? 'Завантаження...' : 'Завантажити файл'}</span>
                    </button>
                </div>

                {/* Список документів */}
                <div className="flex-1 overflow-y-auto p-4">
                    {errorMsg && (
                        <div className="mb-3 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                            {errorMsg}
                        </div>
                    )}

                    {loading ? (
                        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                            <span>Пошук документів...</span>
                        </div>
                    ) : docs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-800 px-6 py-12 text-center">
                            <FileText className="h-10 w-10 text-slate-600" />
                            <div className="text-sm font-medium text-slate-300">
                                {query
                                    ? 'За вашим запитом документів не знайдено'
                                    : 'У локальній базі ще немає завантажених PDF-документів'}
                            </div>
                            <p className="max-w-xs text-xs text-slate-400">
                                Натисніть «Завантажити PDF» вище — файл одразу збережеться в базу та підключиться до посилання.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="px-1 text-[11px] text-slate-400">
                                Знайдено в базі: {totalDocs}
                            </div>
                            {docs.map((doc) => {
                                const badge = getFileBadge(doc)
                                const Icon = badge.icon
                                return (
                                    <button
                                        key={doc.id}
                                        type="button"
                                        onClick={() => {
                                            onSelect(doc)
                                            onClose()
                                        }}
                                        className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left transition hover:border-blue-500/70 hover:bg-slate-900"
                                    >
                                        <span
                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition group-hover:bg-blue-600 group-hover:text-white ${badge.color}`}
                                        >
                                            <Icon className="h-5 w-5" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className="truncate text-sm font-semibold text-white">
                                                    {doc.title}
                                                </span>
                                                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                                                    {badge.label}
                                                </span>
                                            </div>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                                <span className="font-mono text-sky-400">{doc.href}</span>
                                                {doc.filename && (
                                                    <span className="max-w-[200px] truncate">{doc.filename}</span>
                                                )}
                                                {doc.filesize ? <span>{formatSize(doc.filesize)}</span> : null}
                                            </div>
                                        </div>
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition group-hover:bg-blue-600 group-hover:text-white">
                                            <Plus className="h-4 w-4" />
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
