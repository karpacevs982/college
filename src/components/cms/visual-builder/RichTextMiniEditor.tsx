'use client'

import { useEffect, useRef, useState } from 'react'
import { Bold, Italic, List, ListOrdered, Underline } from 'lucide-react'

import { lexicalToPlainText, plainTextToLexical } from './block-templates'

export function RichTextMiniEditor({
    value,
    onChange,
    rows = 14,
    placeholder = 'Введіть текст... Виділіть фрагмент і натисніть B / I / U або додайте список.',
    theme = 'dark',
}: {
    value: unknown
    onChange: (lexical: unknown) => void
    rows?: number
    placeholder?: string
    theme?: 'dark' | 'auto'
}) {
    const textareaRef = useRef<HTMLTextAreaElement | null>(null)
    const lastEmittedRef = useRef<unknown>(null)
    const [text, setText] = useState(() => lexicalToPlainText(value))

    useEffect(() => {
        if (value === lastEmittedRef.current) return
        setText(lexicalToPlainText(value))
    }, [value])

    const applyText = (nextText: string, selStart?: number, selEnd?: number) => {
        const lexical = plainTextToLexical(nextText)
        lastEmittedRef.current = lexical
        setText(nextText)
        onChange(lexical)
        if (selStart !== undefined && selEnd !== undefined) {
            requestAnimationFrame(() => {
                const el = textareaRef.current
                if (!el) return
                el.focus()
                el.setSelectionRange(selStart, selEnd)
            })
        }
    }

    const wrapSelection = (marker: string, sample: string) => {
        const el = textareaRef.current
        if (!el) return
        const start = el.selectionStart ?? text.length
        const end = el.selectionEnd ?? text.length
        const selected = text.slice(start, end)
        const mLen = marker.length

        if (selected) {
            // Якщо виділення вже обгорнуте цим маркером — знімаємо його
            const before = text.slice(Math.max(0, start - mLen), start)
            const after = text.slice(end, end + mLen)
            if (before === marker && after === marker) {
                const next = text.slice(0, start - mLen) + selected + text.slice(end + mLen)
                applyText(next, start - mLen, end - mLen)
                return
            }
            if (selected.startsWith(marker) && selected.endsWith(marker) && selected.length > mLen * 2) {
                const unwrapped = selected.slice(mLen, -mLen)
                const next = text.slice(0, start) + unwrapped + text.slice(end)
                applyText(next, start, start + unwrapped.length)
                return
            }
            const next = text.slice(0, start) + marker + selected + marker + text.slice(end)
            applyText(next, start + mLen, end + mLen)
            return
        }

        const next = text.slice(0, start) + marker + sample + marker + text.slice(end)
        applyText(next, start + mLen, start + mLen + sample.length)
    }

    const toggleList = (ordered: boolean) => {
        const el = textareaRef.current
        if (!el) return
        const start = el.selectionStart ?? text.length
        const end = el.selectionEnd ?? text.length

        const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1
        let lineEnd = text.indexOf('\n', end)
        if (lineEnd === -1) lineEnd = text.length

        const slice = text.slice(lineStart, lineEnd)
        const lines = slice.split('\n')

        const isAllTarget = lines.every((l) => {
            const tr = l.trimStart()
            return tr.length === 0 || (ordered ? /^\d+[.)]\s+/.test(tr) : /^[•\-*]\s+/.test(tr))
        })

        let num = 1
        const updated = lines.map((l) => {
            const stripped = l.replace(/^\s*(?:[•\-*]|\d+[.)])\s+/, '').trimStart()
            if (!stripped) {
                return isAllTarget ? '' : ordered ? `${num++}. Пункт списку` : '• Пункт списку'
            }
            if (isAllTarget) return stripped
            return ordered ? `${num++}. ${stripped}` : `• ${stripped}`
        })

        const replacement = updated.join('\n')
        const next = text.slice(0, lineStart) + replacement + text.slice(lineEnd)
        applyText(next, lineStart, lineStart + replacement.length)
    }

    const barCls =
        theme === 'dark'
            ? 'border-slate-700 bg-slate-900/90 text-slate-200'
            : 'border-border bg-muted/60 text-foreground'

    const btnCls =
        theme === 'dark'
            ? 'inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white'
            : 'inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-foreground transition hover:bg-background'

    const minHCls = rows >= 10 ? 'min-h-[280px]' : 'min-h-[160px]'
    const textareaCls =
        theme === 'dark'
            ? `w-full resize-y rounded-b-lg border border-t-0 border-slate-700 bg-slate-900 px-3 py-2.5 text-sm leading-relaxed text-white placeholder-slate-500 outline-none focus:border-blue-500 ${minHCls}`
            : `w-full resize-y rounded-b-xl border border-t-0 border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-blue-500 ${minHCls}`

    return (
        <div>
            <div className={`flex flex-wrap items-center gap-1 rounded-t-lg border px-2 py-1.5 ${barCls}`}>
                <button
                    type="button"
                    onClick={() => wrapSelection('**', 'жирний текст')}
                    title="Жирний (**текст**)"
                    className={btnCls}
                >
                    <Bold className="h-3.5 w-3.5" />
                    <span>B</span>
                </button>
                <button
                    type="button"
                    onClick={() => wrapSelection('*', 'курсив')}
                    title="Курсив (*текст*)"
                    className={btnCls}
                >
                    <Italic className="h-3.5 w-3.5" />
                    <span>I</span>
                </button>
                <button
                    type="button"
                    onClick={() => wrapSelection('__', 'підкреслений текст')}
                    title="Підкреслений (__текст__)"
                    className={btnCls}
                >
                    <Underline className="h-3.5 w-3.5" />
                    <span>U</span>
                </button>

                <span
                    className={
                        theme === 'dark' ? 'mx-1 h-4 w-px bg-slate-700' : 'mx-1 h-4 w-px bg-border'
                    }
                />

                <button
                    type="button"
                    onClick={() => toggleList(false)}
                    title="Маркований список (•)"
                    className={btnCls}
                >
                    <List className="h-3.5 w-3.5 text-sky-400" />
                    <span>• Список</span>
                </button>
                <button
                    type="button"
                    onClick={() => toggleList(true)}
                    title="Нумерований список (1. 2. 3.)"
                    className={btnCls}
                >
                    <ListOrdered className="h-3.5 w-3.5 text-sky-400" />
                    <span>1. Список</span>
                </button>
            </div>
            <textarea
                ref={textareaRef}
                rows={rows}
                value={text}
                onChange={(e) => {
                    const next = e.target.value
                    const lexical = plainTextToLexical(next)
                    lastEmittedRef.current = lexical
                    setText(next)
                    onChange(lexical)
                }}
                placeholder={placeholder}
                className={textareaCls}
            />
            <p className="mt-1 text-[11px] text-slate-400">
                Підказка: виділіть слово чи речення та натисніть <strong>B</strong> / <em>I</em> /{' '}
                <span className="underline">U</span>, або перетворіть рядки на список кнопкою{' '}
                <strong>• Список</strong>.
            </p>
        </div>
    )
}
