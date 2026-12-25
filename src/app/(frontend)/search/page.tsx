import Link from 'next/link'
import {
    ArrowRight,
    FileDown,
    FileText,
    GraduationCap,
    Newspaper,
    Search,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
    parseSearchFilterType,
    searchSite,
    type SearchFilterType,
    type SearchItemType,
} from '@/lib/site-search'

export const dynamic = 'force-dynamic'

interface Props {
    searchParams: Promise<{ q?: string; type?: string }>
}

function TypeIcon({ type }: { type: SearchItemType }) {
    switch (type) {
        case 'news':
            return <Newspaper className="h-5 w-5 text-blue-600 dark:text-blue-400" />
        case 'course':
            return <GraduationCap className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
        case 'document':
            return <FileDown className="h-5 w-5 text-amber-600 dark:text-amber-400" />
        default:
            return <FileText className="h-5 w-5 text-slate-600 dark:text-slate-300" />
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

export default async function SearchPage({ searchParams }: Props) {
    const sp = await searchParams
    const q = (sp.q ?? '').trim()
    const activeType = parseSearchFilterType(sp.type)
    const result = await searchSite(q, { type: activeType, limit: 50 })

    const totalAll =
        result.counts.pages +
        result.counts.news +
        result.counts.courses +
        result.counts.documents

    const tabs: Array<{ key: SearchFilterType; label: string; count: number }> = [
        { key: 'all', label: 'Усі', count: totalAll },
        { key: 'pages', label: 'Сторінки', count: result.counts.pages },
        { key: 'news', label: 'Новини', count: result.counts.news },
        { key: 'courses', label: 'Спеціальності', count: result.counts.courses },
        { key: 'documents', label: 'Документи', count: result.counts.documents },
    ]

    return (
        <div className="container mx-auto max-w-4xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
            <div className="space-y-2 mb-6 md:mb-8">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
                    Пошук по сайту
                </h1>
                <p className="text-sm text-muted-foreground">
                    Знаходьте сторінки, новини, спеціальності та документи коледжу.
                </p>
            </div>

            <form action="/search" method="GET" className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="search"
                        name="q"
                        defaultValue={q}
                        placeholder="Введіть запит (напр. вступ, бібліотека, авіація)..."
                        className="h-12 w-full rounded-xl border border-input bg-background pr-4 pl-11 text-sm text-foreground placeholder:text-muted-foreground outline-none transition focus:border-blue-500 sm:text-base"
                    />
                </div>
                {activeType !== 'all' && (
                    <input type="hidden" name="type" value={activeType} />
                )}
                <Button type="submit" size="lg" className="h-12 rounded-xl px-6">
                    Знайти
                </Button>
            </form>

            {q.length >= 2 && (
                <div className="mt-6 flex flex-wrap gap-2">
                    {tabs.map((tab) => {
                        const isActive = activeType === tab.key
                        const href =
                            tab.key === 'all'
                                ? `/search?q=${encodeURIComponent(q)}`
                                : `/search?q=${encodeURIComponent(q)}&type=${tab.key}`
                        return (
                            <Link
                                key={tab.key}
                                href={href}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                                    isActive
                                        ? 'border-blue-600 bg-blue-600 text-white'
                                        : 'border-border bg-background text-foreground hover:bg-accent'
                                }`}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={`rounded-full px-1.5 py-0.5 text-xs ${
                                        isActive
                                            ? 'bg-white/20 text-white'
                                            : 'bg-muted text-muted-foreground'
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            </Link>
                        )
                    })}
                </div>
            )}

            <div className="mt-8 space-y-3">
                {q.length < 2 ? (
                    <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        Введіть щонайменше 2 символи у поле пошуку вище.
                    </div>
                ) : result.items.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        За запитом «{q}» у цій категорії нічого не знайдено.
                    </div>
                ) : (
                    <>
                        <p className="text-xs text-muted-foreground">
                            Показано {result.items.length} із {result.total} результатів
                        </p>
                        {result.items.map((item) => {
                            const cardBody = (
                                <div className="group flex items-start gap-4 rounded-2xl border border-border/70 bg-card p-4 transition-all hover:border-blue-400 hover:shadow-md sm:p-5">
                                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                                        <TypeIcon type={item.type} />
                                    </div>
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {item.badge && (
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${typeBadgeClass(item.type)}`}
                                                >
                                                    {item.badge}
                                                </span>
                                            )}
                                            {item.date && (
                                                <span className="text-xs text-muted-foreground">
                                                    {item.date}
                                                </span>
                                            )}
                                        </div>
                                        <h2 className="text-base font-semibold text-foreground transition-colors group-hover:text-blue-600 sm:text-lg">
                                            {item.title}
                                        </h2>
                                        {item.subtitle && (
                                            <p className="line-clamp-2 text-sm text-muted-foreground">
                                                {item.subtitle}
                                            </p>
                                        )}
                                    </div>
                                    <ArrowRight className="mt-2 h-5 w-5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                                </div>
                            )

                            return item.external ? (
                                <a
                                    key={item.id}
                                    href={item.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block"
                                >
                                    {cardBody}
                                </a>
                            ) : (
                                <Link key={item.id} href={item.href} className="block">
                                    {cardBody}
                                </Link>
                            )
                        })}
                    </>
                )}
            </div>
        </div>
    )
}
