'use client'

import { useState } from 'react'
import { Folder, Pencil, Plus } from 'lucide-react'

import { getIconByName } from '@/lib/icon-registry'
import { normalizeInternalHref } from '@/lib/normalize-internal-href'

import { ExpandableCard } from '@/components/common/ExpandableNavigation/ExpandableCard'
import { SingleLinkCard } from '@/components/common/ExpandableNavigation/SingleLinkCard'
import type { NavigationCategory } from '@/components/common/ExpandableNavigation/types'

export type ExpandableCategoryItem = {
    title: string
    description?: string
    icon?: string
    defaultExpanded?: boolean
    links?: Array<{ title: string; href: string }>
}

function resolveIcon(name?: string) {
    const Icon = getIconByName(name, Folder) ?? Folder
    return <Icon className="h-5 w-5" />
}

function isExternalUrl(href: string): boolean {
    return /^https?:\/\//.test(href)
}

export function ExpandableCardsBlock({
    title,
    description,
    background = 'muted',
    categories = [],
    editMode = false,
    onAddCard,
    onSelectCard,
}: {
    title?: string
    description?: string
    background?: 'default' | 'muted' | 'transparent'
    categories?: ExpandableCategoryItem[]
    editMode?: boolean
    onAddCard?: () => void
    onSelectCard?: (cardIdx: number) => void
}) {
    const [expandedIndices, setExpandedIndices] = useState<Set<number>>(() => {
        const initial = new Set<number>()
        categories.forEach((cat, idx) => {
            if (cat.defaultExpanded) initial.add(idx)
        })
        return initial
    })

    const toggleIndex = (idx: number) => {
        setExpandedIndices((prev) => {
            const next = new Set(prev)
            if (next.has(idx)) {
                next.delete(idx)
            } else {
                next.add(idx)
            }
            return next
        })
    }

    if (categories.length === 0 && !editMode) return null

    const isBand = background === 'default' || background === 'muted'
    const bgCls =
        background === 'muted'
            ? 'bg-gray-50 dark:bg-gray-900'
            : background === 'default'
              ? 'bg-background dark:bg-gray-950'
              : ''

    const inner = (
        <div className="space-y-10">
            {(title || description) && (
                <div className="space-y-3 text-center">
                    {title && (
                        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
                    )}
                    {description && (
                        <p className="mx-auto max-w-2xl text-base text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
            )}

            <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((cat, idx) => {
                    const safeLinks = (cat.links ?? []).map((l) => {
                        const href = normalizeInternalHref(l.href || '#')
                        return {
                            title: l.title,
                            href,
                            isExternal: isExternalUrl(href),
                        }
                    })

                    const navCategory: NavigationCategory = {
                        title: cat.title || `Картка ${idx + 1}`,
                        description: cat.description || '',
                        icon: resolveIcon(cat.icon),
                        links: safeLinks,
                        defaultExpanded: cat.defaultExpanded,
                    }

                    const isSingleLink =
                        !editMode &&
                        safeLinks.length === 1 &&
                        safeLinks[0].href !== '#'

                    const cardEl = isSingleLink ? (
                        <SingleLinkCard
                            category={navCategory}
                            href={safeLinks[0].href}
                            isExternal={safeLinks[0].isExternal}
                        />
                    ) : (
                        <ExpandableCard
                            category={navCategory}
                            isExpanded={expandedIndices.has(idx)}
                            onToggle={() => toggleIndex(idx)}
                        />
                    )

                    if (!editMode) {
                        return <div key={idx}>{cardEl}</div>
                    }

                    return (
                        <div key={idx} className="group/ec relative">
                            {cardEl}
                            {onSelectCard && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onSelectCard(idx)
                                    }}
                                    className="absolute -top-2.5 right-3 z-20 inline-flex cursor-pointer items-center gap-1 rounded-full border border-blue-500/70 bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md transition hover:bg-blue-500"
                                >
                                    <Pencil className="h-3 w-3" />
                                    <span>Редагувати</span>
                                </button>
                            )}
                        </div>
                    )
                })}

                {editMode && onAddCard && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation()
                            onAddCard()
                        }}
                        className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-500/50 bg-blue-500/5 p-6 text-blue-500 transition hover:border-blue-500 hover:bg-blue-500/15"
                    >
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                            <Plus className="h-5 w-5" />
                        </span>
                        <span className="text-sm font-semibold">Додати розкладну картку</span>
                    </button>
                )}
            </div>
        </div>
    )

    if (isBand) {
        return (
            <section className={`${bgCls} px-0 py-12 md:py-16`}>
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">{inner}</div>
            </section>
        )
    }

    return <section className="my-6 p-0 md:my-8">{inner}</section>
}
