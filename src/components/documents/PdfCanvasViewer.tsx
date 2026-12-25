'use client'

import { useEffect, useRef, useState } from 'react'
import { Download, Loader2, ZoomIn, ZoomOut } from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist'

function PdfPageCanvas({
    pdfDoc,
    pageNumber,
    containerWidth,
    zoom,
}: {
    pdfDoc: PDFDocumentProxy
    pageNumber: number
    containerWidth: number
    zoom: number
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [rendering, setRendering] = useState(true)
    const [renderError, setRenderError] = useState(false)

    useEffect(() => {
        let cancelled = false
        let renderTask: { cancel: () => void; promise: Promise<void> } | null = null
        setRendering(true)
        setRenderError(false)

        const renderPage = async () => {
            try {
                const page = await pdfDoc.getPage(pageNumber)
                if (cancelled) return

                const canvas = canvasRef.current
                if (!canvas) return
                const ctx = canvas.getContext('2d')
                if (!ctx) return

                const baseViewport = page.getViewport({ scale: 1 })
                const fitWidth = Math.max(240, Math.min(containerWidth - 16, 760))
                const cssScale = (fitWidth / baseViewport.width) * zoom
                const dpr = Math.min(window.devicePixelRatio || 1, 2)

                const viewport = page.getViewport({ scale: cssScale })
                const renderViewport = page.getViewport({ scale: cssScale * dpr })

                canvas.width = Math.max(1, Math.floor(renderViewport.width))
                canvas.height = Math.max(1, Math.floor(renderViewport.height))
                canvas.style.width = `${Math.floor(viewport.width)}px`
                canvas.style.height = `${Math.floor(viewport.height)}px`

                renderTask = page.render({
                    canvas,
                    canvasContext: ctx,
                    viewport: renderViewport,
                })

                await renderTask.promise
                if (!cancelled) setRendering(false)
            } catch (err) {
                if (!cancelled) {
                    const name = (err as { name?: string })?.name
                    if (name !== 'RenderingCancelledException') {
                        console.error(`[PdfPageCanvas] page ${pageNumber} render failed:`, err)
                        setRenderError(true)
                        setRendering(false)
                    }
                }
            }
        }

        void renderPage()

        return () => {
            cancelled = true
            try {
                renderTask?.cancel()
            } catch {
                // ignore
            }
        }
    }, [pdfDoc, pageNumber, containerWidth, zoom])

    return (
        <div className="mx-auto w-fit max-w-full overflow-x-auto rounded-lg border border-border/60 bg-white shadow-md relative">
            {rendering && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/70">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                </div>
            )}
            {renderError && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/90 p-4 text-center text-xs text-slate-600">
                    Не вдалося відобразити сторінку {pageNumber}. Скористайтеся кнопкою завантаження.
                </div>
            )}
            <canvas ref={canvasRef} className="block max-w-none" />
        </div>
    )
}

export function PdfCanvasViewer({
    url,
    downloadUrl,
}: {
    url: string
    downloadUrl?: string | null
}) {
    const containerRef = useRef<HTMLDivElement>(null)
    const [containerWidth, setContainerWidth] = useState<number>(780)
    const [zoom, setZoom] = useState<number>(1)
    const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
    const [numPages, setNumPages] = useState<number>(0)
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const el = containerRef.current
        const updateWidth = () => {
            const w = el?.clientWidth || Math.min(window.innerWidth - 48, 860)
            if (w > 0) setContainerWidth(w)
        }
        updateWidth()

        if (!el || typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', updateWidth)
            return () => window.removeEventListener('resize', updateWidth)
        }

        const observer = new ResizeObserver(() => updateWidth())
        observer.observe(el)
        return () => observer.disconnect()
    }, [])

    useEffect(() => {
        let cancelled = false
        let loadingTask: { destroy: () => Promise<void> } | null = null

        setLoading(true)
        setError(null)
        setPdfDoc(null)
        setNumPages(0)

        const loadPdf = async () => {
            try {
                const pdfjs = await import('pdfjs-dist')
                const origin = window.location.origin
                pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.mjs`

                const task = pdfjs.getDocument({
                    url,
                    wasmUrl: `${origin}/pdfjs/wasm/`,
                    cMapUrl: `${origin}/pdfjs/cmaps/`,
                    cMapPacked: true,
                    standardFontDataUrl: `${origin}/pdfjs/standard_fonts/`,
                })
                loadingTask = task
                const doc = await task.promise
                if (cancelled) {
                    void task.destroy()
                    return
                }
                setPdfDoc(doc)
                setNumPages(doc.numPages)
                setLoading(false)
            } catch (err) {
                if (!cancelled) {
                    console.error('[PdfCanvasViewer]', err)
                    setError('Не вдалося відобразити PDF у браузері.')
                    setLoading(false)
                }
            }
        }

        void loadPdf()

        return () => {
            cancelled = true
            if (loadingTask) {
                void loadingTask.destroy()
            }
        }
    }, [url])

    const visiblePages = Math.min(numPages, 60)
    const fallbackHref = downloadUrl || url

    return (
        <div ref={containerRef} className="w-full space-y-3">
            {loading && (
                <div className="flex min-h-[50vh] items-center justify-center gap-2 rounded-2xl border bg-card p-8 text-sm text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    <span>Завантаження документа...</span>
                </div>
            )}

            {error && !loading && (
                <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 rounded-2xl border bg-card p-8 text-center">
                    <p className="text-sm text-muted-foreground">{error}</p>
                    <a
                        href={fallbackHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                    >
                        <Download className="h-4 w-4" />
                        <span>Відкрити / завантажити PDF</span>
                    </a>
                </div>
            )}

            {!loading && !error && pdfDoc && numPages > 0 && (
                <>
                    <div className="sticky top-2 z-10 mx-auto flex max-w-[760px] items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/95 px-3 py-2 text-xs shadow-sm backdrop-blur">
                        <span className="font-medium text-muted-foreground">
                            Сторінок: {numPages}
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                disabled={zoom <= 0.5}
                                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                                className="cursor-pointer rounded-lg border border-border p-1.5 text-foreground transition hover:bg-muted disabled:opacity-40"
                                title="Зменшити"
                            >
                                <ZoomOut className="h-3.5 w-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setZoom(1)}
                                className="min-w-[46px] cursor-pointer rounded-md px-1 py-0.5 text-center font-semibold transition hover:bg-muted"
                                title="Скинути масштаб до 100%"
                            >
                                {Math.round(zoom * 100)}%
                            </button>
                            <button
                                type="button"
                                disabled={zoom >= 2}
                                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                                className="cursor-pointer rounded-lg border border-border p-1.5 text-foreground transition hover:bg-muted disabled:opacity-40"
                                title="Збільшити"
                            >
                                <ZoomIn className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>

                    <div className="space-y-5">
                        {Array.from({ length: visiblePages }).map((_, idx) => (
                            <PdfPageCanvas
                                key={idx + 1}
                                pdfDoc={pdfDoc}
                                pageNumber={idx + 1}
                                containerWidth={containerWidth}
                                zoom={zoom}
                            />
                        ))}
                    </div>

                    {numPages > visiblePages && (
                        <div className="mx-auto max-w-[760px] rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                            Показано перші {visiblePages} з {numPages} сторінок. Скористайтеся кнопкою завантаження для повного перегляду.
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
