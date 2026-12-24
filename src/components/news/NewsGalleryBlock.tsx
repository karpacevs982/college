'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'

import { cleanDisplayCaption } from '@/lib/clean-caption'

export type ResolvedGalleryImage = {
    url: string
    alt: string
    caption?: string
}

export function NewsGalleryBlock({ images }: { images: ResolvedGalleryImage[] }) {
    const [activeIdx, setActiveIdx] = useState<number | null>(null)

    const isPresentation =
        images.length > 0 &&
        images.some(
            (im) =>
                (im.caption || '').toLowerCase().startsWith('слайд') ||
                (im.alt || '').toLowerCase().includes('слайд') ||
                /-slide-\d+\./i.test(im.url),
        )

    useEffect(() => {
        if (activeIdx === null) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setActiveIdx(null)
            else if (e.key === 'ArrowRight') {
                setActiveIdx((prev) =>
                    prev === null ? null : Math.min(images.length - 1, prev + 1),
                )
            } else if (e.key === 'ArrowLeft') {
                setActiveIdx((prev) => (prev === null ? null : Math.max(0, prev - 1)))
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [activeIdx, images.length])

    if (images.length === 0) return null

    return (
        <>
            {isPresentation ? (
                <div className="my-8 space-y-6">
                    {images.map((item, i) => {
                        const displayCaption = cleanDisplayCaption(item.caption)
                        return (
                            <figure key={i} className="group space-y-2">
                                <button
                                    type="button"
                                    onClick={() => setActiveIdx(i)}
                                    className="relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-border/70 bg-muted/40 shadow-md transition hover:border-blue-500/70 hover:shadow-xl"
                                >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={item.url}
                                        alt={displayCaption || cleanDisplayCaption(item.alt) || ''}
                                        loading="lazy"
                                        className="block h-auto w-full object-contain"
                                    />
                                    <span className="absolute right-3 bottom-3 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-950/75 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                                        <Expand className="h-4 w-4" />
                                    </span>
                                </button>
                                {displayCaption && (
                                    <figcaption className="text-center text-sm text-muted-foreground">
                                        {displayCaption}
                                    </figcaption>
                                )}
                            </figure>
                        )
                    })}
                </div>
            ) : (
                <div className="my-8 grid grid-cols-2 gap-4 md:grid-cols-3">
                    {images.map((item, i) => {
                        const displayCaption = cleanDisplayCaption(item.caption)
                        return (
                            <figure key={i} className="group space-y-1.5">
                                <button
                                    type="button"
                                    onClick={() => setActiveIdx(i)}
                                    className="relative block aspect-[3/2] w-full cursor-pointer overflow-hidden rounded-xl border border-border/70 bg-muted shadow-sm transition hover:-translate-y-0.5 hover:border-blue-500/70 hover:shadow-md"
                                >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={item.url}
                                        alt={displayCaption || cleanDisplayCaption(item.alt) || ''}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                                    />
                                    <span className="absolute right-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950/75 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                                        <Expand className="h-4 w-4" />
                                    </span>
                                </button>
                                {displayCaption && (
                                    <figcaption className="text-center text-xs text-muted-foreground">
                                        {displayCaption}
                                    </figcaption>
                                )}
                            </figure>
                        )
                    })}
                </div>
            )}

            {activeIdx !== null && images[activeIdx] && (
                <div
                    className="fixed inset-0 z-[75] flex flex-col items-center justify-center bg-black/90 p-3 backdrop-blur-sm sm:p-6"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setActiveIdx(null)
                    }}
                >
                    <div className="mb-3 flex w-full max-w-6xl items-center justify-between text-white">
                        <div className="text-sm font-semibold text-slate-200">
                            {cleanDisplayCaption(images[activeIdx].caption) ||
                                `${activeIdx + 1} / ${images.length}`}
                            <span className="ml-2 text-xs text-slate-400">
                                ({activeIdx + 1} з {images.length})
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActiveIdx(null)}
                            className="cursor-pointer rounded-xl border border-white/15 bg-white/10 p-2 text-white transition hover:bg-white/20"
                            title="Закрити (Esc)"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="relative flex w-full max-w-6xl flex-1 items-center justify-center overflow-hidden">
                        {activeIdx > 0 && (
                            <button
                                type="button"
                                onClick={() => setActiveIdx((p) => (p === null ? 0 : Math.max(0, p - 1)))}
                                className="absolute left-2 z-10 cursor-pointer rounded-full border border-white/20 bg-slate-950/80 p-3 text-white shadow-xl transition hover:bg-blue-600 sm:left-4"
                            >
                                <ChevronLeft className="h-6 w-6" />
                            </button>
                        )}

                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={images[activeIdx].url}
                            alt={images[activeIdx].alt || ''}
                            className="max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl"
                        />

                        {activeIdx < images.length - 1 && (
                            <button
                                type="button"
                                onClick={() =>
                                    setActiveIdx((p) =>
                                        p === null ? 0 : Math.min(images.length - 1, p + 1),
                                    )
                                }
                                className="absolute right-2 z-10 cursor-pointer rounded-full border border-white/20 bg-slate-950/80 p-3 text-white shadow-xl transition hover:bg-blue-600 sm:right-4"
                            >
                                <ChevronRight className="h-6 w-6" />
                            </button>
                        )}
                    </div>
                </div>
            )}
        </>
    )
}
