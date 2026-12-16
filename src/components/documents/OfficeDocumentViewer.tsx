'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import type { OfficePreviewData } from '@/lib/office-preview'

export function OfficeDocumentViewer({
    preview,
    inlineFileUrl,
    downloadUrl,
}: {
    preview: OfficePreviewData
    inlineFileUrl: string | null
    downloadUrl?: string | null
}) {
    const [activeSheet, setActiveSheet] = useState(0)
    const [activeSlide, setActiveSlide] = useState(0)

    const slideCount = preview.kind === 'powerpoint' ? preview.slides.length : 0

    useEffect(() => {
        if (preview.kind !== 'powerpoint' || slideCount === 0) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight') {
                setActiveSlide((s) => Math.min(slideCount - 1, s + 1))
            } else if (e.key === 'ArrowLeft') {
                setActiveSlide((s) => Math.max(0, s - 1))
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [preview.kind, slideCount])

    if (preview.kind === 'pdf' && inlineFileUrl) {
        return (
            <iframe
                src={`${inlineFileUrl}#toolbar=0&navpanes=0`}
                loading="lazy"
                title="Документ"
                className="h-[84vh] w-full rounded-2xl border bg-muted shadow-sm"
            />
        )
    }

    if (preview.kind === 'word') {
        return (
            <div
                className="prose prose-base mx-auto max-w-4xl rounded-2xl border bg-white p-6 text-slate-900 shadow-sm dark:prose-invert dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:p-10 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2"
                dangerouslySetInnerHTML={{
                    __html:
                        preview.html ||
                        '<p class="text-muted-foreground">Документ порожній.</p>',
                }}
            />
        )
    }

    if (preview.kind === 'excel') {
        const sheets = preview.sheets
        const current = sheets[activeSheet] ?? sheets[0]
        if (!current) {
            return (
                <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                    Таблиця порожня.
                </div>
            )
        }
        const maxCols = current.rows.reduce((m, r) => Math.max(m, r.length), 0)

        return (
            <div className="space-y-3">
                {sheets.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                        {sheets.map((s, idx) => (
                            <button
                                key={s.name}
                                type="button"
                                onClick={() => setActiveSheet(idx)}
                                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                                    idx === activeSheet
                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                        : 'border-border bg-card text-foreground hover:bg-muted'
                                }`}
                            >
                                {s.name}
                            </button>
                        ))}
                    </div>
                )}

                <div className="max-h-[80vh] overflow-auto rounded-2xl border bg-card shadow-sm">
                    <table className="w-full border-collapse text-left text-sm">
                        <tbody>
                            {current.rows.map((row, rIdx) => (
                                <tr
                                    key={rIdx}
                                    className={
                                        rIdx === 0
                                            ? 'sticky top-0 z-10 border-b bg-muted font-semibold'
                                            : 'border-b last:border-b-0 odd:bg-background even:bg-muted/20'
                                    }
                                >
                                    <td className="w-10 border-r bg-muted/40 px-2.5 py-2 text-center font-mono text-xs text-muted-foreground select-none">
                                        {rIdx + 1}
                                    </td>
                                    {Array.from({ length: maxCols }).map((_, cIdx) => (
                                        <td
                                            key={cIdx}
                                            className="min-w-[110px] border-r px-3 py-2 align-top last:border-r-0"
                                        >
                                            {row[cIdx] ?? ''}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        )
    }

    if (preview.kind === 'powerpoint') {
        const slides = preview.slides
        const slide = slides[activeSlide] ?? slides[0]
        if (!slide) {
            return (
                <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                    Презентація порожня.
                </div>
            )
        }

        return (
            <div className="overflow-hidden rounded-2xl border bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white shadow-xl">
                <div className="flex min-h-[380px] flex-col justify-between p-6 sm:min-h-[500px] sm:p-10">
                    <div className="space-y-6">
                        <div className="flex items-center justify-end text-xs font-semibold text-sky-300/80">
                            <span>
                                {slide.index} / {slides.length}
                            </span>
                        </div>

                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
                            {slide.title}
                        </h2>

                        {slide.paragraphs.length > 0 && (
                            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-200 sm:text-base">
                                {slide.paragraphs.map((p, idx) => (
                                    <li key={idx} className="flex items-start gap-2.5">
                                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                                        <span>{p}</span>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {slide.images.length > 0 && (
                            <div
                                className={`grid gap-4 pt-2 ${
                                    slide.images.length === 1 ? 'grid-cols-1' : 'sm:grid-cols-2'
                                }`}
                            >
                                {slide.images.map((src, idx) => (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        key={idx}
                                        src={src}
                                        alt=""
                                        className="max-h-[340px] w-full rounded-xl border border-white/15 bg-black/20 object-contain"
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 bg-black/30 px-4 py-3 sm:px-6">
                    <button
                        type="button"
                        disabled={activeSlide === 0}
                        onClick={() => setActiveSlide((s) => Math.max(0, s - 1))}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-35"
                    >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Попередній</span>
                    </button>

                    <div className="flex max-w-[55%] gap-1.5 overflow-x-auto py-1">
                        {slides.map((s, idx) => (
                            <button
                                key={s.index}
                                type="button"
                                onClick={() => setActiveSlide(idx)}
                                className={`h-7 min-w-7 cursor-pointer rounded-md px-2 text-xs font-semibold transition ${
                                    idx === activeSlide
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-white/10 text-slate-300 hover:bg-white/20'
                                }`}
                            >
                                {s.index}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        disabled={activeSlide >= slides.length - 1}
                        onClick={() => setActiveSlide((s) => Math.min(slides.length - 1, s + 1))}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-35"
                    >
                        <span>Наступний</span>
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm shadow-sm">
            <p className="font-semibold text-foreground">
                Перегляд у браузері недоступний — завантажте файл
            </p>
            {downloadUrl && (
                <a
                    href={downloadUrl}
                    download
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                >
                    <Download className="h-4 w-4" />
                    <span>Завантажити</span>
                </a>
            )}
        </div>
    )
}
