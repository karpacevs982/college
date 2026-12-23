'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
    ArrowUpRight,
    ChevronDown,
    ChevronRight,
    ExternalLink,
    FileText,
    Folder,
    FolderOpen,
    Pencil,
    Plus,
    Search,
    Trash2,
    X,
    type LucideIcon,
} from 'lucide-react'
import { getIconByName } from '@/lib/icon-registry'
import { normalizeInternalHref } from '@/lib/normalize-internal-href'

export type SidebarSubLink = {
    label: string
    href: string
}

export type SidebarEntryItem = {
    title: string
    description?: string
    href?: string
    tag?: string
    subLinks?: SidebarSubLink[]
}

export type SidebarTabItem = {
    title: string
    icon?: string
    badge?: string
    description?: string
    href?: string
    items?: SidebarEntryItem[]
}

function getIcon(name?: string, fallback: LucideIcon = Folder): LucideIcon {
    return getIconByName(name, fallback) ?? fallback
}

function isExternalUrl(href: string): boolean {
    return /^https?:\/\//.test(href)
}

function SmartLink({
    href,
    className,
    children,
}: {
    href: string
    className?: string
    children: React.ReactNode
}) {
    const safeHref = normalizeInternalHref(href)
    if (/^(mailto:|tel:)/.test(safeHref)) {
        return (
            <a href={safeHref} className={className}>
                {children}
            </a>
        )
    }
    const ext = isExternalUrl(safeHref)
    return (
        <Link
            href={safeHref}
            target={ext ? '_blank' : undefined}
            rel={ext ? 'noopener noreferrer' : undefined}
            className={className}
        >
            {children}
        </Link>
    )
}

export function SidebarDirectoryBlock({
    title,
    description,
    background = 'muted',
    showSearch = true,
    tabs = [],
    editMode = false,
    onAddTab,
    onSelectTab,
    onDeleteTab,
    onAddSubItem,
}: {
    title?: string
    description?: string
    background?: 'default' | 'muted' | 'transparent'
    showSearch?: boolean
    tabs?: SidebarTabItem[]
    editMode?: boolean
    onAddTab?: () => void
    onSelectTab?: (tabIdx: number) => void
    onDeleteTab?: (tabIdx: number) => void
    onAddSubItem?: (tabIdx: number) => void
}) {
    const [activeTabIdx, setActiveTabIdx] = useState(() => {
        const firstNonLink = tabs.findIndex((t) => !t.href?.trim())
        return firstNonLink >= 0 ? firstNonLink : 0
    })
    const [searchQuery, setSearchQuery] = useState('')
    const [expandedItems, setExpandedItems] = useState<Set<string>>(() => new Set())

    if (tabs.length === 0 && !editMode) return null

    const q = searchQuery.trim().toLowerCase()

    const matchesItem = (item: SidebarEntryItem): boolean => {
        if (!q) return true
        if (item.title?.toLowerCase().includes(q)) return true
        if (item.description?.toLowerCase().includes(q)) return true
        if (item.tag?.toLowerCase().includes(q)) return true
        return (item.subLinks ?? []).some((s) => s.label?.toLowerCase().includes(q))
    }

    const matchesTab = (tab: SidebarTabItem): boolean => {
        if (!q) return true
        if (tab.title?.toLowerCase().includes(q)) return true
        if (tab.description?.toLowerCase().includes(q)) return true
        if (tab.badge?.toLowerCase().includes(q)) return true
        return (tab.items ?? []).some(matchesItem)
    }

    const indexedTabs = tabs.map((tab, idx) => ({ tab, idx }))
    const filteredTabs = q ? indexedTabs.filter(({ tab }) => matchesTab(tab)) : indexedTabs

    const safeIdx =
        filteredTabs.length > 0
            ? filteredTabs.some((t) => t.idx === activeTabIdx)
                ? activeTabIdx
                : filteredTabs[0].idx
            : Math.min(activeTabIdx, Math.max(0, tabs.length - 1))

    const activeTab = tabs[safeIdx]
    const activeItems = activeTab?.items ?? []
    const tabHeaderMatches =
        !q ||
        Boolean(activeTab?.title?.toLowerCase().includes(q)) ||
        Boolean(activeTab?.description?.toLowerCase().includes(q))
    const visibleItems = q && !tabHeaderMatches ? activeItems.filter(matchesItem) : activeItems

    const toggleSubItem = (key: string) => {
        setExpandedItems((prev) => {
            const next = new Set(prev)
            if (next.has(key)) next.delete(key)
            else next.add(key)
            return next
        })
    }

    const isBand = background === 'default' || background === 'muted'
    const bgCls =
        background === 'muted'
            ? 'bg-gray-50 dark:bg-gray-900/60'
            : background === 'default'
              ? 'bg-background dark:bg-gray-950'
              : ''

    const ActiveIcon = activeTab ? getIcon(activeTab.icon, FolderOpen) : FolderOpen

    const inner = (
        <div className="space-y-8">
            {(title || description) && (
                <div className="space-y-2.5">
                    {title && (
                        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
                    )}
                    {description && (
                        <p className="max-w-3xl text-base text-muted-foreground">{description}</p>
                    )}
                </div>
            )}

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[310px_1fr] lg:gap-6">
                {/* Ліва бічна панель вкладок */}
                <aside
                    onClick={(e) => e.stopPropagation()}
                    className="min-w-0 w-full rounded-2xl border border-border/70 bg-card p-3 shadow-sm lg:sticky lg:top-24"
                >
                    {showSearch && (
                        <div className="relative mb-3">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Пошук розділів..."
                                className="w-full rounded-xl border border-border/80 bg-background py-2 pr-8 pl-9 text-sm outline-none transition focus:border-blue-500"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                                    aria-label="Очистити пошук"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    )}

                    {/* Мобільна горизонтальна стрічка вкладок */}
                    <div className="flex max-w-full gap-2 overflow-x-auto pb-1.5 lg:hidden">
                        {filteredTabs.map(({ tab, idx }) => {
                            const Icon = getIcon(tab.icon)
                            const tabHref = (tab.href || '').trim()
                            const isDirectLink = Boolean(tabHref) && !editMode
                            const isActive = !isDirectLink && idx === safeIdx
                            const pillCls = `inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                isActive
                                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                                    : 'border-border/70 bg-background text-foreground hover:bg-muted'
                            }`

                            if (isDirectLink) {
                                return (
                                    <SmartLink key={idx} href={tabHref} className={pillCls}>
                                        <Icon className="h-3.5 w-3.5 shrink-0" />
                                        <span>{tab.title}</span>
                                        {isExternalUrl(tabHref) ? (
                                            <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                                        ) : (
                                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                        )}
                                    </SmartLink>
                                )
                            }

                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setActiveTabIdx(idx)}
                                    className={pillCls}
                                >
                                    <Icon className="h-3.5 w-3.5 shrink-0" />
                                    <span>{tab.title}</span>
                                    {tabHref ? (
                                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                    ) : (
                                        <span
                                            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                                                isActive ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
                                            }`}
                                        >
                                            {tab.items?.length ?? 0}
                                        </span>
                                    )}
                                </button>
                            )
                        })}
                    </div>

                    {/* Десктопне вертикальне меню вкладок */}
                    <nav className="hidden flex-col gap-1 lg:flex" aria-label="Розділи">
                        {filteredTabs.map(({ tab, idx }) => {
                            const Icon = getIcon(tab.icon)
                            const tabHref = (tab.href || '').trim()
                            const isDirectLink = Boolean(tabHref) && !editMode
                            const isActive = !isDirectLink && idx === safeIdx
                            const count = tab.items?.length ?? 0

                            const tabContent = (
                                <>
                                    <span
                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                                            isActive
                                                ? 'bg-white/15 text-white'
                                                : 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                                        }`}
                                    >
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate text-sm font-semibold">{tab.title}</div>
                                        {tab.badge && (
                                            <div
                                                className={`truncate text-[11px] ${
                                                    isActive ? 'text-blue-100' : 'text-muted-foreground'
                                                }`}
                                            >
                                                {tab.badge}
                                            </div>
                                        )}
                                    </div>
                                    {!editMode && (
                                        isDirectLink ? (
                                            isExternalUrl(tabHref) ? (
                                                <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
                                            ) : (
                                                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                                            )
                                        ) : (
                                            <span
                                                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                    isActive
                                                        ? 'bg-white/20 text-white'
                                                        : 'bg-muted text-muted-foreground'
                                                }`}
                                            >
                                                {count}
                                            </span>
                                        )
                                    )}
                                    {editMode && tabHref && (
                                        <ArrowUpRight
                                            className={`h-3.5 w-3.5 shrink-0 ${
                                                isActive ? 'text-white/80' : 'text-muted-foreground'
                                            }`}
                                        />
                                    )}
                                    {isActive && !editMode && (
                                        <ChevronRight className="h-4 w-4 shrink-0 text-white/80" />
                                    )}
                                </>
                            )

                            return (
                                <div
                                    key={idx}
                                    className={`group/tab flex items-center gap-1.5 rounded-xl transition ${
                                        isActive
                                            ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                                            : 'text-foreground hover:bg-muted/80'
                                    }`}
                                >
                                    {isDirectLink ? (
                                        <SmartLink
                                            href={tabHref}
                                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left"
                                        >
                                            {tabContent}
                                        </SmartLink>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setActiveTabIdx(idx)}
                                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left"
                                        >
                                            {tabContent}
                                        </button>
                                    )}

                                    {editMode && (
                                        <div className="flex shrink-0 items-center gap-0.5 pr-1.5">
                                            {onSelectTab && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveTabIdx(idx)
                                                        onSelectTab(idx)
                                                    }}
                                                    title="Редагувати вкладку"
                                                    className={`cursor-pointer rounded-lg p-1.5 transition ${
                                                        isActive
                                                            ? 'text-white/90 hover:bg-white/20'
                                                            : 'text-muted-foreground hover:bg-background hover:text-foreground'
                                                    }`}
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                            {onDeleteTab && tabs.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => onDeleteTab(idx)}
                                                    title="Видалити вкладку"
                                                    className={`cursor-pointer rounded-lg p-1.5 transition ${
                                                        isActive
                                                            ? 'text-red-200 hover:bg-red-500/30'
                                                            : 'text-red-500 hover:bg-red-500/15'
                                                    }`}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )
                        })}

                        {filteredTabs.length === 0 && (
                            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                                Нічого не знайдено за запитом «{searchQuery}»
                            </div>
                        )}
                    </nav>

                    {editMode && onAddTab && (
                        <button
                            type="button"
                            onClick={onAddTab}
                            className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-blue-500/50 bg-blue-500/5 px-3 py-2.5 text-xs font-semibold text-blue-600 transition hover:border-blue-500 hover:bg-blue-500/15 dark:text-sky-400"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Додати вкладку</span>
                        </button>
                    )}
                </aside>

                {/* Права панель контенту активної вкладки */}
                <div
                    onClick={(e) => e.stopPropagation()}
                    className="min-h-[220px] min-w-0 w-full rounded-2xl border border-border/70 bg-card p-4 shadow-sm sm:min-h-[340px] sm:p-6 lg:p-8"
                >
                    {activeTab ? (
                        <div className="space-y-6">
                            {/* Шапка активної вкладки */}
                            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-5">
                                <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                                        <ActiveIcon className="h-6 w-6" />
                                    </div>
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="break-words text-xl font-bold tracking-tight sm:text-2xl">
                                                {activeTab.title}
                                            </h3>
                                            {activeTab.badge && (
                                                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                                    {activeTab.badge}
                                                </span>
                                            )}
                                        </div>
                                        {activeTab.description && (
                                            <p className="break-words text-sm leading-relaxed text-muted-foreground">
                                                {activeTab.description}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {editMode && (
                                    <div className="flex flex-wrap items-center gap-2">
                                        {onSelectTab && (
                                            <button
                                                type="button"
                                                onClick={() => onSelectTab(safeIdx)}
                                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
                                            >
                                                <Pencil className="h-3.5 w-3.5" />
                                                <span>Редагувати вкладку</span>
                                            </button>
                                        )}
                                        {onAddSubItem && (
                                            <button
                                                type="button"
                                                onClick={() => onAddSubItem(safeIdx)}
                                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-500/50 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-600 hover:text-white dark:text-sky-300"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                <span>Додати підрозділ</span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Список матеріалів / підрозділів */}
                            {visibleItems.length > 0 ? (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {visibleItems.map((item, itemIdx) => {
                                        const subLinks = item.subLinks ?? []
                                        const hasSub = subLinks.length > 0
                                        const itemKey = `${safeIdx}-${itemIdx}`
                                        const isExpanded = expandedItems.has(itemKey) || Boolean(q && hasSub)

                                        if (hasSub) {
                                            return (
                                                <div
                                                    key={itemIdx}
                                                    className="sm:col-span-2 rounded-xl border border-border/70 bg-background/60 transition hover:border-blue-400/60"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSubItem(itemKey)}
                                                        className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left"
                                                    >
                                                        <div className="min-w-0 flex-1 space-y-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="font-semibold text-foreground">
                                                                    {item.title}
                                                                </span>
                                                                {item.tag && (
                                                                    <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                                                        {item.tag}
                                                                    </span>
                                                                )}
                                                                <span className="text-xs text-muted-foreground">
                                                                    ({subLinks.length})
                                                                </span>
                                                            </div>
                                                            {item.description && (
                                                                <p className="text-sm text-muted-foreground">
                                                                    {item.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <ChevronDown
                                                            className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                                                                isExpanded ? 'rotate-180' : ''
                                                            }`}
                                                        />
                                                    </button>
                                                    {isExpanded && (
                                                        <div className="space-y-1 border-t border-border/50 px-3 py-2.5">
                                                            {subLinks.map((sub, sIdx) => {
                                                                const safeSubHref = normalizeInternalHref(sub.href || '#')
                                                                const ext = isExternalUrl(safeSubHref)
                                                                return (
                                                                    <SmartLink
                                                                        key={sIdx}
                                                                        href={safeSubHref}
                                                                        className="group/sub flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition hover:bg-muted/70"
                                                                    >
                                                                        <FileText className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                                                        <span className="min-w-0 flex-1 font-medium text-foreground">
                                                                            {sub.label}
                                                                        </span>
                                                                        {ext ? (
                                                                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-60 group-hover/sub:opacity-100" />
                                                                        ) : (
                                                                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-60 group-hover/sub:opacity-100" />
                                                                        )}
                                                                    </SmartLink>
                                                                )
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        }

                                        const cardBody = (
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1 space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-semibold text-foreground group-hover/entry:text-blue-600 dark:group-hover/entry:text-blue-400">
                                                            {item.title}
                                                        </span>
                                                        {item.tag && (
                                                            <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                                                {item.tag}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {item.description && (
                                                        <p className="text-sm leading-relaxed text-muted-foreground">
                                                            {item.description}
                                                        </p>
                                                    )}
                                                </div>
                                                {item.href && (
                                                    <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition group-hover/entry:translate-x-0.5 group-hover/entry:-translate-y-0.5 group-hover/entry:text-blue-600" />
                                                )}
                                            </div>
                                        )

                                        const cardCls =
                                            'group/entry block rounded-xl border border-border/70 bg-background/60 p-4 transition hover:border-blue-500/60 hover:bg-background hover:shadow-sm'

                                        if (item.href) {
                                            return (
                                                <SmartLink key={itemIdx} href={item.href} className={cardCls}>
                                                    {cardBody}
                                                </SmartLink>
                                            )
                                        }

                                        return (
                                            <div key={itemIdx} className={cardCls}>
                                                {cardBody}
                                            </div>
                                        )
                                    })}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-dashed border-border/70 px-6 py-10 text-center text-sm text-muted-foreground">
                                    {q
                                        ? 'У цьому розділі немає збігів за пошуком.'
                                        : 'У цій вкладці ще немає підрозділів або файлів.'}
                                </div>
                            )}

                            {editMode && onAddSubItem && (
                                <button
                                    type="button"
                                    onClick={() => onAddSubItem(safeIdx)}
                                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-500/40 bg-blue-500/5 py-3 text-xs font-semibold text-blue-600 transition hover:border-blue-500 hover:bg-blue-500/12 dark:text-sky-400"
                                >
                                    <Plus className="h-4 w-4" />
                                    <span>Додати підрозділ або документ у «{activeTab.title}»</span>
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center">
                            <p className="text-sm text-muted-foreground">Вкладок ще немає.</p>
                            {editMode && onAddTab && (
                                <button
                                    type="button"
                                    onClick={onAddTab}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                                >
                                    <Plus className="h-4 w-4" />
                                    <span>Додати першу вкладку</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )

    if (isBand) {
        return (
            <section className={`${bgCls} overflow-x-hidden px-0 py-10 sm:py-12 md:py-16`}>
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">{inner}</div>
            </section>
        )
    }

    return <section className="my-6 overflow-x-hidden p-0 md:my-8">{inner}</section>
}
