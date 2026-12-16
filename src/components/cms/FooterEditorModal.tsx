'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, FileText, Loader2, Plus, Save, Trash2, X } from 'lucide-react'

import {
    DEFAULT_FOOTER,
    type FooterData,
    type FooterLinkItem,
    type FooterSocialItem,
    type SocialPlatform,
} from '@/lib/footer-types'
import { PdfPickerModal, type PickedDocument } from './visual-builder/PdfPickerModal'

type TabId = 'brand' | 'nav' | 'resources' | 'contacts'

const TABS: Array<{ id: TabId; label: string }> = [
    { id: 'brand', label: 'Бренд і соцмережі' },
    { id: 'nav', label: 'Навігація' },
    { id: 'resources', label: 'Ресурси' },
    { id: 'contacts', label: 'Контакти' },
]

const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500'
const labelCls = 'mb-1 block text-xs font-semibold text-slate-300'

function LinkListRows({
    items,
    onChange,
    onPickFile,
}: {
    items: FooterLinkItem[]
    onChange: (next: FooterLinkItem[]) => void
    onPickFile?: (onSelect: (doc: PickedDocument) => void) => void
}) {
    const move = (idx: number, dir: -1 | 1) => {
        const target = idx + dir
        if (target < 0 || target >= items.length) return
        const next = [...items]
        ;[next[idx], next[target]] = [next[target], next[idx]]
        onChange(next)
    }

    const update = (idx: number, patch: Partial<FooterLinkItem>) => {
        onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
    }

    return (
        <div className="space-y-2">
            {items.map((it, idx) => (
                <div
                    key={idx}
                    className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:flex-row sm:items-center"
                >
                    <input
                        type="text"
                        value={it.label}
                        onChange={(e) => update(idx, { label: e.target.value })}
                        placeholder="Назва посилання"
                        className={`${inputCls} sm:w-44`}
                    />
                    <div className="flex flex-1 items-center gap-1.5">
                        <input
                            type="text"
                            value={it.href}
                            onChange={(e) => update(idx, { href: e.target.value })}
                            placeholder="/documents/12 або https://..."
                            className={`${inputCls} flex-1 font-mono text-xs`}
                        />
                        {onPickFile && (
                            <button
                                type="button"
                                onClick={() =>
                                    onPickFile((doc) => {
                                        const shouldFill =
                                            !it.label.trim() || it.label === 'Нове посилання'
                                        update(idx, {
                                            href: doc.href,
                                            ...(shouldFill ? { label: doc.title } : {}),
                                        })
                                    })
                                }
                                title="Обрати файл із бази даних"
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-blue-600 hover:text-white"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Файл</span>
                            </button>
                        )}
                    </div>
                    <div className="flex items-center gap-1 self-end sm:self-auto">
                        <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => move(idx, -1)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                            title="Вище"
                        >
                            <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => move(idx, 1)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                            title="Нижче"
                        >
                            <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => onChange(items.filter((_, i) => i !== idx))}
                            className="rounded-lg p-1.5 text-red-400 hover:bg-red-950/50"
                            title="Видалити"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            ))}
        </div>
    )
}

export function FooterEditorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const router = useRouter()
    const [tab, setTab] = useState<TabId>('brand')
    const [data, setData] = useState<FooterData>(DEFAULT_FOOTER)
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [pdfTarget, setPdfTarget] = useState<((doc: PickedDocument) => void) | null>(null)

    useEffect(() => {
        if (!open) return
        setLoading(true)
        setErrorMsg(null)
        fetch('/api/page-builder/footer', { credentials: 'include', cache: 'no-store' })
            .then((r) => r.json())
            .then((res: { footer?: FooterData; error?: string }) => {
                if (res.error) setErrorMsg(res.error)
                if (res.footer) setData(res.footer)
            })
            .catch(() => setErrorMsg('Не вдалося завантажити налаштування футера'))
            .finally(() => setLoading(false))
    }, [open])

    if (!open) return null

    const setField = <K extends keyof FooterData>(key: K, val: FooterData[K]) => {
        setData((prev) => ({ ...prev, [key]: val }))
    }

    const handleSave = async () => {
        setSaving(true)
        setErrorMsg(null)
        try {
            const res = await fetch('/api/page-builder/footer', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ footer: data }),
            })
            const json = (await res.json()) as { ok?: boolean; error?: string }
            if (!res.ok || !json.ok) {
                setErrorMsg(json.error || 'Помилка збереження')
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

    const updateSocial = (idx: number, patch: Partial<FooterSocialItem>) => {
        setField(
            'socials',
            data.socials.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
        )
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
                        <h3 className="text-base font-bold text-white">Редактор футера (підвалу сайту)</h3>
                        <p className="text-xs text-slate-400">
                            Зміни застосовуються на всіх сторінках сайту після збереження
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

                {/* Вкладки */}
                <div className="flex flex-wrap gap-1.5 border-b border-slate-800 bg-slate-900/50 px-5 py-2.5">
                    {TABS.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id)}
                            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                tab === t.id
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto p-5">
                    {loading ? (
                        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                            Завантаження футера...
                        </div>
                    ) : (
                        <>
                            {tab === 'brand' && (
                                <div className="space-y-4">
                                    <div>
                                        <label className={labelCls}>Назва бренду</label>
                                        <input
                                            type="text"
                                            value={data.brandName}
                                            onChange={(e) => setField('brandName', e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Слоган під назвою</label>
                                        <input
                                            type="text"
                                            value={data.tagline}
                                            onChange={(e) => setField('tagline', e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Текст копірайту (внизу після © 2026)</label>
                                        <textarea
                                            rows={2}
                                            value={data.copyrightText}
                                            onChange={(e) => setField('copyrightText', e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>

                                    <div className="space-y-2.5 border-t border-slate-800 pt-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-slate-300">
                                                Соціальні мережі ({data.socials.length})
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setField('socials', [
                                                        ...data.socials,
                                                        { platform: 'telegram', href: 'https://' },
                                                    ])
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
                                            >
                                                <Plus className="h-3.5 w-3.5" /> Додати
                                            </button>
                                        </div>

                                        {data.socials.map((s, idx) => (
                                            <div key={idx} className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:flex-row sm:items-center">
                                                <select
                                                    value={s.platform}
                                                    onChange={(e) =>
                                                        updateSocial(idx, {
                                                            platform: e.target.value as SocialPlatform,
                                                        })
                                                    }
                                                    className={`${inputCls} sm:w-40`}
                                                >
                                                    <option value="instagram">Instagram</option>
                                                    <option value="facebook">Facebook</option>
                                                    <option value="youtube">YouTube</option>
                                                    <option value="telegram">Telegram</option>
                                                </select>
                                                <input
                                                    type="text"
                                                    value={s.href}
                                                    onChange={(e) => updateSocial(idx, { href: e.target.value })}
                                                    placeholder="https://..."
                                                    className={`${inputCls} flex-1 font-mono text-xs`}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setField(
                                                            'socials',
                                                            data.socials.filter((_, i) => i !== idx),
                                                        )
                                                    }
                                                    className="self-end rounded-lg p-2 text-red-400 hover:bg-red-950/50 sm:self-auto"
                                                    title="Видалити"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {tab === 'nav' && (
                                <div className="space-y-4">
                                    <div>
                                        <label className={labelCls}>Заголовок колонки</label>
                                        <input
                                            type="text"
                                            value={data.navTitle}
                                            onChange={(e) => setField('navTitle', e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>

                                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
                                        <input
                                            type="checkbox"
                                            checked={data.useHeaderNav}
                                            onChange={(e) => setField('useHeaderNav', e.target.checked)}
                                            className="h-4 w-4 rounded accent-blue-600"
                                        />
                                        <span>Синхронізувати з пунктами меню хедера</span>
                                    </label>

                                    {!data.useHeaderNav && (
                                        <div className="space-y-2.5 border-t border-slate-800 pt-3">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-semibold text-slate-300">
                                                    Посилання навігації ({data.navLinks.length})
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setField('navLinks', [
                                                            ...data.navLinks,
                                                            { label: 'Нове посилання', href: '/' },
                                                        ])
                                                    }
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
                                                >
                                                    <Plus className="h-3.5 w-3.5" /> Додати
                                                </button>
                                            </div>
                                            <LinkListRows
                                                items={data.navLinks}
                                                onChange={(next) => setField('navLinks', next)}
                                            />
                                        </div>
                                    )}
                                </div>
                            )}

                            {tab === 'resources' && (
                                <div className="space-y-4">
                                    <div>
                                        <label className={labelCls}>Заголовок колонки</label>
                                        <input
                                            type="text"
                                            value={data.resourcesTitle}
                                            onChange={(e) => setField('resourcesTitle', e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>

                                    <div className="space-y-2.5 border-t border-slate-800 pt-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-slate-300">
                                                Посилання ({data.resources.length})
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPdfTarget(() => (doc: PickedDocument) => {
                                                            setField('resources', [
                                                                ...data.resources,
                                                                { label: doc.title, href: doc.href },
                                                            ])
                                                        })
                                                    }
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2.5 py-1 text-xs font-semibold text-sky-200 transition hover:bg-blue-600 hover:text-white"
                                                >
                                                    <FileText className="h-3.5 w-3.5" />
                                                    <span>+ Файл з бази</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setField('resources', [
                                                            ...data.resources,
                                                            { label: 'Нове посилання', href: '/' },
                                                        ])
                                                    }
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
                                                >
                                                    <Plus className="h-3.5 w-3.5" /> Додати
                                                </button>
                                            </div>
                                        </div>

                                        <LinkListRows
                                            items={data.resources}
                                            onChange={(next) => setField('resources', next)}
                                            onPickFile={(cb) => setPdfTarget(() => cb)}
                                        />
                                    </div>
                                </div>
                            )}

                            {tab === 'contacts' && (
                                <div className="space-y-4">
                                    <div>
                                        <label className={labelCls}>Заголовок колонки</label>
                                        <input
                                            type="text"
                                            value={data.contactsTitle}
                                            onChange={(e) => setField('contactsTitle', e.target.value)}
                                            className={inputCls}
                                        />
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={labelCls}>Адреса (рядок 1)</label>
                                            <input
                                                type="text"
                                                value={data.addressLine1}
                                                onChange={(e) => setField('addressLine1', e.target.value)}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Адреса (рядок 2)</label>
                                            <input
                                                type="text"
                                                value={data.addressLine2}
                                                onChange={(e) => setField('addressLine2', e.target.value)}
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Посилання на карту (Google Maps)</label>
                                        <input
                                            type="text"
                                            value={data.addressUrl}
                                            onChange={(e) => setField('addressUrl', e.target.value)}
                                            className={`${inputCls} font-mono text-xs`}
                                        />
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={labelCls}>Email</label>
                                            <input
                                                type="text"
                                                value={data.email}
                                                onChange={(e) => setField('email', e.target.value)}
                                                className={inputCls}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelCls}>Телефон</label>
                                            <input
                                                type="text"
                                                value={data.phone}
                                                onChange={(e) => setField('phone', e.target.value)}
                                                className={inputCls}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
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
                        Зберегти футер
                    </button>
                </div>
            </div>

            <PdfPickerModal
                open={pdfTarget !== null}
                onClose={() => setPdfTarget(null)}
                onSelect={(doc) => {
                    if (pdfTarget) pdfTarget(doc)
                }}
            />
        </div>
    )
}
