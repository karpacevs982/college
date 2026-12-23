import Link from 'next/link'
import Image from 'next/image'
import dynamic from 'next/dynamic'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { ChevronRight, Home } from 'lucide-react'

import { BlocksRenderer, isFullWidthBlock } from '@/components/news/BlocksRenderer'
import { getPageBySlug, type PageData } from '@/lib/pages'

const LivePreviewListener = dynamic(() =>
    import('@/components/common/LivePreviewListener').then((m) => m.LivePreviewListener),
)
const VisualPageBuilder = dynamic(() =>
    import('@/components/cms/visual-builder/VisualPageBuilder').then((m) => m.VisualPageBuilder),
)

export async function isAuthenticatedAdmin(): Promise<boolean> {
    try {
        const payload = await getPayload({ config })
        const hdrs = await headers()
        const { user } = await payload.auth({ headers: hdrs })
        return Boolean(user)
    } catch {
        return false
    }
}

export function CmsPageView({
    page,
    isPreview = false,
    isVisualEdit = false,
}: {
    page: PageData
    isPreview?: boolean
    isVisualEdit?: boolean
}) {
    if (isVisualEdit) {
        return <VisualPageBuilder page={page} />
    }

    const blocks = page.content as Parameters<typeof BlocksRenderer>[0]['blocks']
    const firstBlock = blocks?.[0]
    const leadsWithHero = firstBlock?.blockType === 'hero'
    const firstIsFullWidth = firstBlock ? isFullWidthBlock(firstBlock) : false
    const isLanding = page.layoutMode === 'landing' || page.slug === 'home'

    if (isLanding) {
        return (
            <div className="flex-1 bg-background">
                {isPreview && <LivePreviewListener />}
                {blocks && blocks.length > 0 ? (
                    <BlocksRenderer
                        blocks={blocks}
                        linkLists={page.linkLists}
                        dynamicData={page.dynamicData}
                        mode="page"
                    />
                ) : (
                    <section className="py-20">
                        <div className="container mx-auto max-w-2xl px-4 text-center">
                            <h1 className="text-3xl font-bold tracking-tight">{page.title}</h1>
                            {page.excerpt && (
                                <p className="mt-3 text-muted-foreground">{page.excerpt}</p>
                            )}
                            <p className="mt-6 rounded-xl border border-dashed p-8 text-sm text-muted-foreground">
                                Сторінка порожня — натисніть «Редагувати на сторінці» внизу, щоб додати блоки.
                            </p>
                        </div>
                    </section>
                )}
            </div>
        )
    }

    return (
        <div className="flex-1 bg-background dark:bg-blue-900/10">
            {isPreview && <LivePreviewListener />}

            {!leadsWithHero && (
                <section className={firstIsFullWidth ? 'px-0 pt-8 pb-4 md:pt-10 md:pb-6' : 'px-0 pt-8 pb-2 md:pt-10 md:pb-4'}>
                    <div className="container mx-auto space-y-5 px-4 sm:px-6 lg:px-8">
                        <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                            <Link href="/" className="inline-flex items-center hover:text-foreground">
                                <Home className="h-4 w-4" />
                            </Link>
                            {page.breadcrumbs.map((bc) => (
                                <span key={bc.href} className="inline-flex items-center gap-1.5">
                                    <ChevronRight className="h-4 w-4" />
                                    <Link href={bc.href} className="hover:text-foreground">
                                        {bc.title}
                                    </Link>
                                </span>
                            ))}
                            <ChevronRight className="h-4 w-4" />
                            <span className="text-foreground">{page.title}</span>
                        </nav>

                        <header className="space-y-4">
                            <h1
                                className={
                                    page.title.length > 50
                                        ? 'text-xl font-bold leading-snug tracking-tight sm:text-2xl lg:text-3xl'
                                        : 'text-2xl font-bold leading-tight tracking-tight sm:text-3xl lg:text-4xl'
                                }
                            >
                                {page.title}
                            </h1>
                            {page.excerpt && (
                                <p className="text-lg text-muted-foreground">{page.excerpt}</p>
                            )}
                            {page.coverImage?.url && (
                                <div className="relative mt-4 overflow-hidden rounded-lg">
                                    <Image
                                        src={page.coverImage.url}
                                        alt={page.coverImage.alt ?? page.title}
                                        width={page.coverImage.width ?? 1200}
                                        height={page.coverImage.height ?? 630}
                                        className="h-auto w-full"
                                        unoptimized={!page.coverImage.width || !page.coverImage.height}
                                    />
                                </div>
                            )}
                        </header>
                    </div>
                </section>
            )}

            {blocks && blocks.length > 0 ? (
                <BlocksRenderer
                    blocks={blocks}
                    linkLists={page.linkLists}
                    dynamicData={page.dynamicData}
                    mode="page"
                />
            ) : (
                <section className="px-0 py-12">
                    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            Сторінка створена — натисніть «Редагувати на сторінці», щоб додати блоки.
                        </p>
                    </div>
                </section>
            )}
        </div>
    )
}

export async function renderCmsOverride(
    slug: string,
    searchParams?:
        | Promise<Record<string, string | string[] | undefined>>
        | Record<string, string | string[] | undefined>,
) {
    const sp = searchParams ? await searchParams : undefined
    const isPreview = sp?.preview === 'true'
    const wantsEdit = sp?.edit === 'true'
    const isVisualEdit = wantsEdit ? await isAuthenticatedAdmin() : false
    const page = await getPageBySlug(slug, { draft: isPreview || isVisualEdit })
    if (!page) return null
    return <CmsPageView page={page} isPreview={isPreview} isVisualEdit={isVisualEdit} />
}
