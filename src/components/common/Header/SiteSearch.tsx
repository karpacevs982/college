'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    ArrowRight,
    FileDown,
    FileText,
    GraduationCap,
    Loader2,
    Newspaper,
    Search,
    X,
} from 'lucide-react'

import type { SearchItemType, SearchResponse, SearchResultItem } from '@/lib/site-search'

function TypeIcon({ type }: { type: SearchItemType }) {
    switch (type) {
        case 'news':
            return <Newspaper className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        case 'course':
            return <GraduationCap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        case 'document':
            return <FileDown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
        default:
            return <FileText className="h-4 w-4 text-slate-600 dark:text-slate-300" />
    }
}

function typeBadgeClass(type: SearchItemType): string {
    switch (type) {
        case 'news':
            return 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
        case 'course':
            return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
        case 'document':
            return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
        default:
            return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
    }
}

export function SiteSearch() {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState('')
    const [data, setData] = useState<SearchResponse | null>(null)
    const [loading, setLoading] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)

    const closeModal = useCallback(() => {
        setOpen(false)
    }, [])

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault()
                setOpen((prev) => !prev)
            } else if (e.key === 'Escape') {
                setOpen(false)
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [])

    useEffect(() => {
        if (!open) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        const timer = setTimeout(() => {
            inputRef.current?.focus()
        }, 20)
        return () => {
            document.body.style.overflow = prevOverflow
            clearTimeout(timer)
        }
    }, [open])

    useEffect(() => {
        if (!open) return
        const trimmed = query.trim()
        if (trimmed.length < 2) {
            setData(null)
            setLoading(false)
            return
        }

        const controller = new AbortController()
        setLoading(true)
        const timer = setTimeout(async () => {
            try {
                const res = await fetch(
                    `/api/search?q=${encodeURIComponent(trimmed)}&limit=10`,
                    { signal: controller.signal },
                )
                if (!res.ok) return
                const json = (await res.json()) as SearchResponse
                setData(json)
            } catch (err) {
                if ((err as { name?: string })?.name !== 'AbortError') {
                    setData(null)
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false)
                }
            }
        }, 200)

        return () => {
            clearTimeout(timer)
            controller.abort()
        }
    }, [query, open])

    const goToFullSearch = () => {
        const trimmed = query.trim()
        if (!trimmed) return
        closeModal()
        router.push(`/search?q=${encodeURIComponent(trimmed)}`)
    }

    const handleSelect = (item: SearchResultItem) => {
        closeModal()
        if (item.external) {
            window.open(item.href, '_blank', 'noopener,noreferrer')
        } else {
            router.push(item.href)
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Пошук по сайту"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-input bg-background/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground xl:w-44 xl:justify-between xl:px-3"
            >
                <span className="inline-flex items-center gap-2">
                    <Search className="h-4 w-4 shrink-0" />
                    <span className="hidden text-sm xl:inline">Пошук...</span>
                </span>
                <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground xl:inline">
                    Ctrl K
                </kbd>
            </button>

            {open && (
                <div
                    className="fixed inset-0 z-[90] flex items-start justify-center bg-black/55 p-4 pt-16 backdrop-blur-sm sm:pt-24"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) closeModal()
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Пошук по сайту"
                        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
                    >
                        <form
                            onSubmit={(e) => {
                                e.preventDefault()
                                goToFullSearch()
                            }}
                            className="flex items-center gap-2.5 border-b border-border px-4 py-3"
                        >
                            {loading ? (
                                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-blue-600" />
                            ) : (
                                <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
                            )}
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Пошук сторінок, новин, спеціальностей, документів..."
                                className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none sm:text-base"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setQuery('')
                                        setData(null)
                                        inputRef.current?.focus()
                                    }}
                                    aria-label="Очистити"
                                    className="cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={closeModal}
                                className="cursor-pointer rounded-md border border-border px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                                Esc
                            </button>
                        </form>

                        <div className="max-h-[60vh] overflow-y-auto p-2">
                            {query.trim().length < 2 ? (
                                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                                    Введіть щонайменше 2 символи для пошуку по сайту.
                                </div>
                            ) : loading && !data ? (
                                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                                    Пошук...
                                </div>
                            ) : data && data.items.length > 0 ? (
                                <ul className="space-y-1">
                                    {data.items.map((item) => (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                onClick={() => handleSelect(item)}
                                                className="flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-accent"
                                            >
                                                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                                                    <TypeIcon type={item.type} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="truncate text-sm font-medium text-foreground">
                                                            {item.title}
                                                        </span>
                                                        {item.badge && (
                                                            <span
                                                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${typeBadgeClass(item.type)}`}
                                                            >
                                                                {item.badge}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {(item.subtitle || item.date) && (
                                                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                                                            {[item.date, item.subtitle]
                                                                .filter(Boolean)
                                                                .join(' · ')}
                                                        </div>
                                                    )}
                                                </div>
                                                <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground/60" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                                    Нічого не знайдено за запитом «{query.trim()}».
                                </div>
                            )}
                        </div>

                        {data && data.total > 0 && (
                            <div className="border-t border-border bg-muted/30 px-4 py-2.5">
                                <button
                                    type="button"
                                    onClick={goToFullSearch}
                                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 sm:text-sm"
                                >
                                    <span>Показати всі результати ({data.total})</span>
                                    <ArrowRight className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    )
}
