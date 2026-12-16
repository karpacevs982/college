'use client'

import * as LucideIcons from 'lucide-react'
import { Plus, X, type LucideIcon } from 'lucide-react'
import {
    BLOCK_CATEGORIES,
    BLOCK_TEMPLATES,
    type BlockTemplate,
} from './block-templates'

function resolveIcon(name: string): LucideIcon {
    return (LucideIcons as unknown as Record<string, LucideIcon>)[name] ?? LucideIcons.Box
}

export function BlockPickerModal({
    open,
    onClose,
    onSelect,
}: {
    open: boolean
    onClose: () => void
    onSelect: (template: BlockTemplate) => void
}) {
    if (!open) return null

    return (
        <div
            data-admin-bar="true"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose()
            }}
        >
            <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 text-slate-100 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
                    <div>
                        <h3 className="text-lg font-bold text-white">Додати новий блок</h3>
                        <p className="text-xs text-slate-400">
                            Оберіть потрібний блок — він одразу з’явиться на сторінці, і ви зможете його змінити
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

                <div className="flex-1 space-y-6 overflow-y-auto p-6">
                    {BLOCK_CATEGORIES.map((cat) => {
                        const items = BLOCK_TEMPLATES.filter((t) => t.category === cat.id)
                        return (
                            <div key={cat.id} className="space-y-3">
                                <div className="text-xs font-semibold tracking-wider text-sky-400 uppercase">
                                    {cat.label}
                                </div>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {items.map((tpl) => {
                                        const Icon = resolveIcon(tpl.icon)
                                        return (
                                            <button
                                                key={tpl.blockType}
                                                type="button"
                                                onClick={() => onSelect(tpl)}
                                                className="group flex cursor-pointer items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-blue-500/70 hover:bg-slate-900"
                                            >
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-400 transition group-hover:bg-blue-600 group-hover:text-white">
                                                    <Icon className="h-5 w-5" />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-sm font-semibold text-white">
                                                            {tpl.label}
                                                        </span>
                                                        <Plus className="h-4 w-4 text-slate-500 transition group-hover:text-blue-400" />
                                                    </div>
                                                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                                        {tpl.description}
                                                    </p>
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
