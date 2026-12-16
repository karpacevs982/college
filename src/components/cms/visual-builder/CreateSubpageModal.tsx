'use client'

import { useEffect, useState } from 'react'
import { FilePlus2, FolderOpen, LayoutTemplate, Loader2, X } from 'lucide-react'

import { normalizePageSlug, pageSlugToHref } from '@/lib/page-slug'

const CYR_TO_LAT: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z',
    и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
    р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
    ь: '', ю: 'yu', я: 'ya', ы: 'y', э: 'e', ё: 'yo', ъ: '',
}

function transliterateSlug(text: string): string {
    const lower = text.toLowerCase().trim()
    let out = ''
    for (const ch of lower) {
        out += ch in CYR_TO_LAT ? CYR_TO_LAT[ch] : ch
    }
    return normalizePageSlug(out)
}

export function CreateSubpageModal({
    open,
    currentSlug,
    initialTitle,
    onClose,
    onCreated,
}: {
    open: boolean
    currentSlug?: string
    initialTitle?: string
    onClose: () => void
    onCreated: (result: { title: string; href: string; openNow: boolean }) => void
}) {
    const cleanCurrent = (currentSlug || '').replace(/^\/+|\/+$/g, '')
    const prefix = cleanCurrent && cleanCurrent !== 'home' ? `${cleanCurrent}/` : ''
    const parentPath = cleanCurrent ? pageSlugToHref(cleanCurrent) : '/'

    const [title, setTitle] = useState('')
    const [slug, setSlug] = useState('')
    const [slugTouched, setSlugTouched] = useState(false)
    const [template, setTemplate] = useState<'documents' | 'standard'>('documents')
    const [submitting, setSubmitting] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    useEffect(() => {
        if (!open) return
        const seedTitle =
            initialTitle &&
            !initialTitle.startsWith('Нова картка') &&
            !initialTitle.startsWith('Новий підрозділ') &&
            initialTitle !== 'Новий документ'
                ? initialTitle
                : ''
        setTitle(seedTitle)
        const base = transliterateSlug(seedTitle)
        setSlug(base ? normalizePageSlug(`${prefix}${base}`) : prefix)
        setSlugTouched(false)
        setTemplate('documents')
        setErrorMsg(null)
    }, [open, initialTitle, prefix])

    if (!open) return null

    const handleTitleChange = (val: string) => {
        setTitle(val)
        if (!slugTouched) {
            const base = transliterateSlug(val)
            setSlug(base ? normalizePageSlug(`${prefix}${base}`) : prefix)
        }
    }

    const previewHref = pageSlugToHref(slug || `${prefix}nova-storinka`)

    const handleSubmit = async (openNow: boolean) => {
        setErrorMsg(null)
        const trimmedTitle = title.trim()
        if (!trimmedTitle) {
            setErrorMsg('Введіть назву нової сторінки')
            return
        }
        const rawSlug = slug.trim() || `${prefix}${transliterateSlug(trimmedTitle)}`
        setSubmitting(true)
        try {
            const res = await fetch('/api/page-builder/quick-create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    mode: 'create',
                    title: trimmedTitle,
                    slug: rawSlug,
                    template,
                    parentPath,
                    publishNow: true,
                }),
            })
            const data = (await res.json()) as {
                href?: string
                error?: string
            }
            if (!res.ok || !data.href) {
                setErrorMsg(data.error || 'Не вдалося створити сторінку')
                setSubmitting(false)
                return
            }

            onCreated({
                title: trimmedTitle,
                href: data.href,
                openNow,
            })
            onClose()
        } catch {
            setErrorMsg('Помилка з’єднання із сервером')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div
            data-admin-bar="true"
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={(e) => {
                if (e.target === e.currentTarget && !submitting) onClose()
            }}
        >
            <div className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-slate-950 p-6 text-slate-100 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <div className="flex items-center gap-2.5">
                        <div className="rounded-xl bg-emerald-600/20 p-2 text-emerald-400">
                            <FilePlus2 className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-white">Створити сторінку для переходу</h3>
                            <p className="text-xs text-slate-400">
                                Прив’яжеться до цього пункту, щоб користувачі могли перейти на неї
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="mt-5 space-y-4">
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                            Назва сторінки *
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => handleTitleChange(e.target.value)}
                            placeholder="Напр. Вступ 2026"
                            autoFocus
                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                            URL-адреса
                        </label>
                        <input
                            type="text"
                            value={slug}
                            onChange={(e) => {
                                setSlugTouched(true)
                                setSlug(e.target.value)
                            }}
                            placeholder="entrants/vstup-2026"
                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono text-sm text-sky-300 placeholder-slate-500 outline-none focus:border-blue-500"
                        />
                        <p className="mt-1.5 text-xs text-slate-400">
                            Посилання на сайті: <span className="font-mono text-emerald-400">{previewHref}</span>
                        </p>
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                            Формат нової сторінки
                        </label>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={() => setTemplate('documents')}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                                    template === 'documents'
                                        ? 'border-blue-500 bg-blue-600/20 text-white'
                                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                                }`}
                            >
                                <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                                <div>
                                    <div className="text-xs font-bold">Сторінка документів</div>
                                    <div className="mt-0.5 text-[11px] text-slate-400">
                                        Папки ліворуч + перегляд файлів праворуч (як «Вступ 2025»)
                                    </div>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setTemplate('standard')}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                                    template === 'standard'
                                        ? 'border-blue-500 bg-blue-600/20 text-white'
                                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                                }`}
                            >
                                <LayoutTemplate className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                                <div>
                                    <div className="text-xs font-bold">Звичайна сторінка</div>
                                    <div className="mt-0.5 text-[11px] text-slate-400">
                                        Текст, картки, фото та блоки в конструкторі
                                    </div>
                                </div>
                            </button>
                        </div>
                    </div>

                    {errorMsg && (
                        <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                            {errorMsg}
                        </div>
                    )}
                </div>

                <div className="mt-6 flex flex-col-reverse justify-end gap-2.5 border-t border-slate-800 pt-4 sm:flex-row">
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmit(false)}
                        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
                    >
                        Створити і прив’язати
                    </button>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmit(true)}
                        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                    >
                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        <span>Створити і одразу наповнити</span>
                    </button>
                </div>
            </div>
        </div>
    )
}
