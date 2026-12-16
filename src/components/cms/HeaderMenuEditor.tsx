'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, GripVertical, Loader2, Plus, Save, Trash2, X } from 'lucide-react'

type MenuItem = {
    label: string
    href: string
    pageId?: number | string | null
}

type PageOption = { id: number | string; title: string; href: string }

const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500'

export function HeaderMenuEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
    const router = useRouter()
    const [items, setItems] = useState<MenuItem[]>([])
    const [pages, setPages] = useState<PageOption[]>([])
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [dragIdx, setDragIdx] = useState<number | null>(null)
    const [overIdx, setOverIdx] = useState<number | null>(null)

    useEffect(() => {
        if (!open) return
        setLoading(true)
        setErrorMsg(null)
        fetch('/api/page-builder/navigation', { credentials: 'include', cache: 'no-store' })
            .then((r) => r.json())
            .then((data: { items?: MenuItem[]; pages?: PageOption[]; error?: string }) => {
                if (data.error) setErrorMsg(data.error)
                setItems(data.items ?? [])
                setPages(data.pages ?? [])
            })
            .catch(() => setErrorMsg('Не вдалося завантажити меню'))
            .finally(() => setLoading(false))
    }, [open])

    if (!open) return null

    const update = (idx: number, patch: Partial<MenuItem>) => {
        setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
    }

    const move = (from: number, to: number) => {
        if (to < 0 || to >= items.length || from === to) return
        setItems((prev) => {
            const next = [...prev]
            const [moved] = next.splice(from, 1)
            next.splice(to, 0, moved)
            return next
        })
    }

    const handleSave = async () => {
        setSaving(true)
        setErrorMsg(null)
        try {
            const res = await fetch('/api/page-builder/navigation', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ items }),
            })
            const data = (await res.json()) as { ok?: boolean; error?: string }
            if (!res.ok || !data.ok) {
                setErrorMsg(data.error || 'Помилка збереження')
                return
            }
            onClose()
            router.refresh()
        } catch {
            setErrorMsg('Помилка з’єднання із сервером')
        } finally {
            setSaving(false)
        }
    }

    return (
        <div
            data-admin-bar="true"
            className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-4"
            onClick={(e) => {
                if (e.target === e.currentTarget && !saving) onClose()
            }}
        >
            <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 text-slate-100 shadow-2xl">
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
                    <div>
                        <h3 className="text-base font-bold text-white">Меню в хедері</h3>
                        <p className="text-xs text-slate-400">
                            Перетягуйте пункти за <GripVertical className="inline h-3 w-3" /> або стрілками, щоб змінити порядок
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

                {/* Живий попередній перегляд порядку */}
                <div className="flex flex-wrap gap-1.5 border-b border-slate-800 bg-slate-900/50 px-5 py-3">
                    {items.map((it, i) => (
                        <span
                            key={i}
                            className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200"
                        >
                            {it.label || '—'}
                        </span>
                    ))}
                </div>

                <div className="flex-1 space-y-2 overflow-y-auto p-4">
                    {loading ? (
                        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                            Завантаження меню...
                        </div>
                    ) : (
                        items.map((it, idx) => (
                            <div
                                key={idx}
                                draggable
                                onDragStart={() => setDragIdx(idx)}
                                onDragOver={(e) => {
                                    e.preventDefault()
                                    setOverIdx(idx)
                                }}
                                onDragEnd={() => {
                                    setDragIdx(null)
                                    setOverIdx(null)
                                }}
                                onDrop={(e) => {
                                    e.preventDefault()
                                    if (dragIdx !== null) move(dragIdx, idx)
                                    setDragIdx(null)
                                    setOverIdx(null)
                                }}
                                className={`flex flex-col gap-2 rounded-xl border p-3 transition sm:flex-row sm:items-center ${
                                    overIdx === idx && dragIdx !== idx
                                        ? 'border-blue-500 bg-blue-950/30'
                                        : 'border-slate-800 bg-slate-900/60'
                                } ${dragIdx === idx ? 'opacity-50' : ''}`}
                            >
                                <div className="flex items-center gap-2">
                                    <span className="cursor-grab text-slate-500 active:cursor-grabbing" title="Перетягнути">
                                        <GripVertical className="h-5 w-5" />
                                    </span>
                                    <span className="w-5 text-center text-xs font-bold text-slate-500">{idx + 1}</span>
                                </div>

                                <input
                                    type="text"
                                    value={it.label}
                                    onChange={(e) => update(idx, { label: e.target.value })}
                                    placeholder="Назва пункту"
                                    className={`${inputCls} sm:w-40`}
                                />

                                <select
                                    value={it.pageId ? `page:${it.pageId}` : 'url'}
                                    onChange={(e) => {
                                        const v = e.target.value
                                        if (v === 'url') {
                                            update(idx, { pageId: null })
                                        } else {
                                            const id = v.replace('page:', '')
                                            const p = pages.find((pg) => String(pg.id) === id)
                                            if (p) update(idx, { pageId: p.id, href: p.href })
                                        }
                                    }}
                                    className={`${inputCls} sm:w-44`}
                                >
                                    <option value="url">Свій шлях / URL</option>
                                    {pages.map((p) => (
                                        <option key={p.id} value={`page:${p.id}`}>
                                            Сторінка: {p.title}
                                        </option>
                                    ))}
                                </select>

                                <input
                                    type="text"
                                    value={it.href}
                                    disabled={Boolean(it.pageId)}
                                    onChange={(e) => update(idx, { href: e.target.value })}
                                    placeholder="/students"
                                    className={`${inputCls} flex-1 font-mono text-xs disabled:opacity-60`}
                                />

                                <div className="flex items-center gap-1 self-end sm:self-auto">
                                    <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => move(idx, idx - 1)}
                                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                        title="Вище"
                                    >
                                        <ArrowUp className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        disabled={idx === items.length - 1}
                                        onClick={() => move(idx, idx + 1)}
                                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                                        title="Нижче"
                                    >
                                        <ArrowDown className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                                        className="rounded-lg p-1.5 text-red-400 hover:bg-red-950/50"
                                        title="Видалити"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}

                    {!loading && (
                        <button
                            type="button"
                            onClick={() => setItems((prev) => [...prev, { label: 'Новий пункт', href: '/', pageId: null }])}
                            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-500/50 bg-blue-500/5 py-3 text-sm font-semibold text-blue-400 transition hover:border-blue-500 hover:bg-blue-500/15"
                        >
                            <Plus className="h-4 w-4" />
                            Додати пункт меню
                        </button>
                    )}

                    {errorMsg && (
                        <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                            {errorMsg}
                        </div>
                    )}
                </div>

                <div className="flex justify-end gap-2.5 border-t border-slate-800 px-5 py-3.5">
                    <button
                        type="button"
                        onClick={onClose}
                        className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                    >
                        Скасувати
                    </button>
                    <button
                        type="button"
                        disabled={saving || loading}
                        onClick={handleSave}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Зберегти меню
                    </button>
                </div>
            </div>
        </div>
    )
}
