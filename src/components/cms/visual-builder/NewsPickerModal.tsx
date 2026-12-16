'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Newspaper, Plus, Search, X } from 'lucide-react'

export type PickedNews = {
    id: number | string
    title: string
    slug: string
    href: string
    excerpt?: string
    publishedAt?: string | null
}

function formatShortDate(iso?: string | null): string {
    if (!iso) return ''
    try {
        return new Date(iso).toLocaleDateString('uk-UA', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        })
    } catch {
        return ''
    }
}

export function NewsPickerModal({
    open,
    onClose,
    onSelect,
}: {
    open: boolean
    onClose: () => void
    onSelect: (item: PickedNews) => void
}) {
    const [query, setQuery] = useState('')
    const [items, setItems] = useState<PickedNews[]>([])
    const [totalDocs, setTotalDocs] = useState(0)
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const loadNews = useCallback(async (q: string) => {
        setLoading(true)
        setErrorMsg(null)
        try {
            const res = await fetch(
                `/api/page-builder/news?q=${encodeURIComponent(q)}&limit=30`,
                { credentials: 'include', cache: 'no-store' },
            )
            const data = (await res.json()) as {
                items?: PickedNews[]
                totalDocs?: number
                error?: string
            }
            if (!res.ok) {
                setErrorMsg(data.error || 'Помилка завантаження новин')
                return
            }
            setItems(data.items ?? [])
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
            loadNews(query)
        }, 200)
        return () => clearTimeout(timer)
    }, [open, query, loadNews])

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
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
                    <div className="min-w-0">
                        <h3 className="text-base font-bold text-white">Обрати новину із сайту</h3>
                        <p className="text-xs text-slate-400">
                            Оберіть публікацію зі списку — посилання додасться автоматично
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

                <div className="border-b border-slate-800 px-5 py-3.5">
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Пошук новини за назвою..."
                            autoFocus
                            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                    {errorMsg && (
                        <div className="mb-3 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                            {errorMsg}
                        </div>
                    )}

                    {loading ? (
                        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                            <span>Пошук новин...</span>
                        </div>
                    ) : items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-800 px-6 py-12 text-center">
                            <Newspaper className="h-10 w-10 text-slate-600" />
                            <div className="text-sm font-medium text-slate-300">
                                {query ? 'Новин за вашим запитом не знайдено' : 'У базі ще немає опублікованих новин'}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="px-1 text-[11px] text-slate-400">
                                Знайдено новин: {totalDocs}
                            </div>
                            {items.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                        onSelect(item)
                                        onClose()
                                    }}
                                    className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left transition hover:border-blue-500/70 hover:bg-slate-900"
                                >
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 transition group-hover:bg-blue-600 group-hover:text-white">
                                        <Newspaper className="h-5 w-5" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="line-clamp-2 text-sm font-semibold text-white">
                                            {item.title}
                                        </div>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                            <span className="font-mono text-sky-400">{item.href}</span>
                                            {item.publishedAt && (
                                                <span>{formatShortDate(item.publishedAt)}</span>
                                            )}
                                        </div>
                                    </div>
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition group-hover:bg-blue-600 group-hover:text-white">
                                        <Plus className="h-4 w-4" />
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
