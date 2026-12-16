'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Eye, FileText, Search } from 'lucide-react'
import type { DocumentItem } from '@/lib/documents'

interface Props {
    documents: DocumentItem[]
}

export function DocumentsList({ documents }: Props) {
    const [query, setQuery] = useState('')

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        if (!q) return documents
        return documents.filter(
            (d) =>
                d.title.toLowerCase().includes(q) ||
                d.description.toLowerCase().includes(q) ||
                d.category.toLowerCase().includes(q),
        )
    }, [documents, query])

    return (
        <div className="space-y-6">
            <div className="relative max-w-md">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                    type="search"
                    placeholder="Пошук документів..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full rounded-md border border-input bg-background py-2 pr-3 pl-10 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
            </div>

            <p className="text-sm text-muted-foreground">
                Знайдено: <span className="font-medium text-foreground">{filtered.length}</span>
                {filtered.length !== documents.length && <> з {documents.length}</>}
            </p>

            {filtered.length === 0 ? (
                <p className="py-16 text-center text-muted-foreground">Нічого не знайдено</p>
            ) : (
                <div className="grid gap-3 md:grid-cols-2">
                    {filtered.map((doc) => (
                        <Link
                            key={doc.id}
                            href={`/documents/${doc.id}`}
                            className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-blue-500 hover:shadow-sm"
                        >
                            <div className="shrink-0 rounded-lg bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-900/30">
                                <FileText className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <h3 className="font-medium leading-snug line-clamp-2 group-hover:text-blue-600">
                                    {doc.title}
                                </h3>
                            </div>
                            <Eye className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-blue-600" />
                        </Link>
                    ))}
                </div>
            )}
        </div>
    )
}
