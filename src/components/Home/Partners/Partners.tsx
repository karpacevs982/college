import { ShieldCheck } from 'lucide-react'
import React from 'react'

const partnerLabels = [
    'Державний університет «КАІ»',
    'EASA Part-147',
    'Державіаслужба України',
    'Авіакомпанії-партнери',
    'Міжнародні програми обміну',
]

const Partners = () => {
    return (
        <section className="border-t border-border/60 bg-background py-12 md:py-16">
            <div className="container mx-auto px-4">
                <div className="flex flex-col items-center space-y-6 text-center">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>Акредитація та партнери</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                        {partnerLabels.map((label) => (
                            <div
                                key={label}
                                className="rounded-xl border border-border/70 bg-muted/40 px-5 py-3 text-sm font-medium text-foreground/80 transition-colors hover:border-blue-300 hover:bg-blue-50/50 dark:hover:border-blue-700/60 dark:hover:bg-blue-950/30"
                            >
                                {label}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    )
}

export default Partners
