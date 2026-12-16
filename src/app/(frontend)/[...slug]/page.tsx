import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

import { CmsPageView, isAuthenticatedAdmin } from '@/components/cms/CmsPageView'
import { getPageBySlug } from '@/lib/pages'

// Універсальний catch-all для будь-яких сторінок page-builder (як однорівневих /<slug>,
// так і вкладених /students/<slug>, /part-147/<section>/<page> тощо).
export const dynamic = 'force-dynamic'

type Props = {
    params: Promise<{ slug: string[] }>
    searchParams: Promise<{ preview?: string; edit?: string }>
}

function joinSlug(slug: string[]): string | null {
    if (!slug || slug.length === 0) return null
    const last = slug[slug.length - 1]
    if (last.includes('.')) return null
    return slug.join('/')
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
    const slug = joinSlug((await params).slug)
    if (!slug) return { title: 'Сторінку не знайдено' }
    const sp = await searchParams
    const isDraftMode = sp.preview === 'true' || sp.edit === 'true'
    const page = await getPageBySlug(slug, { draft: isDraftMode })
    if (!page) return { title: 'Сторінку не знайдено' }
    return {
        title: page.seo.metaTitle || page.title,
        description: page.seo.metaDescription || page.excerpt,
    }
}

export default async function CatchAllPage({ params, searchParams }: Props) {
    const slug = joinSlug((await params).slug)
    if (!slug) notFound()

    const sp = await searchParams
    const isPreview = sp.preview === 'true'
    const isVisualEdit = sp.edit === 'true' ? await isAuthenticatedAdmin() : false

    const page = await getPageBySlug(slug, { draft: isPreview || isVisualEdit })
    if (!page) notFound()

    return <CmsPageView page={page} isPreview={isPreview} isVisualEdit={isVisualEdit} />
}
