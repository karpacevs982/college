import { permanentRedirect } from 'next/navigation'
import { pageSlugToHref } from '@/lib/page-slug'

// Старий /articles/<slug> лишаємо як 301-редірект на канонічний URL сторінки.
export const dynamic = 'force-dynamic'

type Props = {
    params: Promise<{ slug: string }>
}

export default async function ArticleRedirect({ params }: Props) {
    const { slug } = await params
    permanentRedirect(pageSlugToHref(slug))
}
