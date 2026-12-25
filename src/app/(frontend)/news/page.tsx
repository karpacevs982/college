import { Suspense } from "react"
import Link from "next/link"
import {
    getPayloadNewsList,
    getPayloadNewsArchive,
    getPayloadAllEditableNews,
    isUntaggedNewsTag,
} from "@/lib/payload-news"
import { NewsFeed } from "@/components/common/NewsFeed/NewsFeed"
import { NewsArchive } from "@/components/common/NewsArchive/NewsArchive"
import { isAuthenticatedAdmin } from "@/components/cms/CmsPageView"
import { NewsVisualEditor } from "@/components/cms/NewsVisualEditor"

export const dynamic = "force-dynamic"

interface Props {
    searchParams: Promise<{ year?: string; month?: string; tag?: string; edit?: string }>
}

const MONTH_NAMES = [
    'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
    'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень',
]

export default async function NewsPage({ searchParams }: Props) {
    const { year: yearStr, month: monthStr, tag: tagStr, edit } = await searchParams
    if (edit === 'true' && (await isAuthenticatedAdmin())) {
        const allNews = await getPayloadAllEditableNews()
        return <NewsVisualEditor initialNews={allNews} returnHref="/news" />
    }
    const year = yearStr ? Number(yearStr) : undefined
    const month = monthStr ? Number(monthStr) : undefined
    const tag = tagStr?.trim() || undefined

    const [list, archive] = await Promise.all([
        getPayloadNewsList({ limit: 10, offset: 0, year, month, tag }),
        getPayloadNewsArchive(tag),
    ])

    const isLibraryTag = Boolean(tag && /^(library|бібліотека|библиотека)$/i.test(tag))
    const isUntagged = isUntaggedNewsTag(tag)
    const baseTitle = isLibraryTag
        ? 'Новини бібліотеки'
        : isUntagged
            ? 'Новини без тегів'
            : tag
                ? `Новини: ${tag}`
                : 'Новини'

    const pageTitle = year && month
        ? `${baseTitle} — ${MONTH_NAMES[month - 1]} ${year}`
        : year
            ? `${baseTitle} — ${year}`
            : baseTitle

    return (
        <div className="container mx-auto py-8 md:py-12 px-4">
            {tag && (
                <Link
                    href="/news"
                    className="mb-3 inline-block text-sm text-blue-600 hover:underline"
                >
                    ← Всі новини коледжу
                </Link>
            )}
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight mb-6 md:mb-8">{pageTitle}</h1>
            <div className="flex flex-col md:flex-row gap-4 md:gap-10">
                <Suspense>
                    <NewsArchive archive={archive} />
                </Suspense>
                <div className="flex-1 min-w-0">
                    <NewsFeed
                        key={`${tag ?? ''}-${year}-${month}`}
                        initialNews={list.items}
                        total={list.total}
                        year={year}
                        month={month}
                        tag={tag}
                    />
                </div>
            </div>
        </div>
    )
}
