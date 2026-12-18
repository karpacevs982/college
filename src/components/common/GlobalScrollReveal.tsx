'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

export function GlobalScrollReveal() {
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const isEditMode = searchParams.get('edit') === 'true'

    useEffect(() => {
        if (typeof window === 'undefined') return
        if (isEditMode) {
            document.querySelectorAll('.site-reveal').forEach((el) => {
                el.classList.add('site-reveal-visible')
            })
            return
        }

        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        if (reduced) return

        const timers: number[] = []
        const seen = new WeakSet<Element>()

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('site-reveal-visible')
                        observer.unobserve(entry.target)
                    }
                })
            },
            {
                threshold: 0.05,
                rootMargin: '0px 0px -24px 0px',
            },
        )

        const scan = () => {
            const candidates = document.querySelectorAll(
                'main section, main article, main [data-reveal]',
            )
            let visibleIdx = 0

            candidates.forEach((el) => {
                if (seen.has(el)) return
                if (
                    el.closest('[data-admin-bar]') ||
                    el.closest('[role="dialog"]') ||
                    el.closest('footer') ||
                    el.classList.contains('animation-card')
                ) {
                    return
                }
                seen.add(el)

                // Пропускаємо секцію-обгортку, якщо всередині є окремі [data-reveal] картки,
                // щоб картки з'являлися плавно по черзі, а не вся секція разом
                const hasInnerReveals =
                    el.tagName === 'SECTION' && el.querySelector('[data-reveal]') !== null
                if (hasInnerReveals) return

                el.classList.add('site-reveal')
                const rect = el.getBoundingClientRect()
                const inView = rect.top < window.innerHeight * 0.96 && rect.bottom > 0

                if (inView) {
                    const delay = Math.min(visibleIdx * 70, 350)
                    visibleIdx++
                    const id = window.setTimeout(() => {
                        el.classList.add('site-reveal-visible')
                    }, delay + 20)
                    timers.push(id)
                } else if (rect.bottom <= 0) {
                    // Вже вище поточного прокручування
                    el.classList.add('site-reveal-visible')
                } else {
                    observer.observe(el)
                }
            })
        }

        const rafId = window.requestAnimationFrame(scan)
        const lateTimer = window.setTimeout(scan, 160)
        timers.push(lateTimer)

        return () => {
            window.cancelAnimationFrame(rafId)
            timers.forEach((t) => window.clearTimeout(t))
            observer.disconnect()
        }
    }, [pathname, isEditMode])

    return null
}
