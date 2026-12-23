'use client'

import { useEffect, useState } from 'react'

export function HeroBackgroundSlideshow({
    images,
    intervalSec = 5,
    scaleClass = '',
}: {
    images: Array<{ url: string; alt?: string }>
    intervalSec?: number
    scaleClass?: string
}) {
    const [activeIdx, setActiveIdx] = useState(0)

    const safeIdx = images.length > 0 ? activeIdx % images.length : 0

    useEffect(() => {
        if (images.length <= 1) return
        const delayMs = Math.max(2, Number(intervalSec) || 5) * 1000
        const timer = window.setInterval(() => {
            if (document.hidden) return
            setActiveIdx((prev) => (prev + 1) % images.length)
        }, delayMs)
        return () => window.clearInterval(timer)
    }, [images.length, intervalSec])

    if (images.length === 0) return null

    return (
        <>
            {images.map((im, idx) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                    key={`${im.url}-${idx}`}
                    src={im.url}
                    alt={im.alt || 'Hero'}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    fetchPriority={idx === 0 ? 'high' : 'low'}
                    className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${scaleClass} ${
                        idx === safeIdx ? 'opacity-100' : 'opacity-0'
                    }`}
                />
            ))}
        </>
    )
}
