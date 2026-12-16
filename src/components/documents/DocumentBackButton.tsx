'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

export function DocumentBackButton() {
    const router = useRouter()

    return (
        <button
            type="button"
            onClick={() => {
                if (typeof window !== 'undefined' && window.history.length > 1) {
                    router.back()
                } else {
                    router.push('/documents')
                }
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border/80 bg-card/90 px-3.5 py-2 text-sm font-medium text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
        >
            <ArrowLeft className="h-4 w-4" />
            <span>Назад</span>
        </button>
    )
}
