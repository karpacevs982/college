import { Suspense } from "react"
import {
    getPayloadNewsList,
    getPayloadNewsArchive,
    getPayloadAllEditableNews,
} from "@/lib/payload-news"
import { NewsFeed } from "@/components/common/NewsFeed/NewsFeed"
import { NewsArchive } from "@/components/common/NewsArchive/NewsArchive"
import { isAuthenticatedAdmin } from "@/components/cms/CmsPageView"
import { NewsVisualEditor } from "@/components/cms/NewsVisualEditor"

export const dynamic = "force-dynamic"

interface Props {
    searchParams: Promise<{ year?: string; month?: string; edit?: string }>
}

const MONTH_NAMES = [
    'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
    'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень',
]

export default async function NewsPage({ searchParams }: Props) {
    const { year: yearStr, month: monthStr, edit } = await searchParams
    if (edit === 'true' && (await isAuthenticatedAdmin())) {
        const allNews = await getPayloadAllEditableNews()
        return <NewsVisualEditor initialNews={allNews} returnHref="/news" />
    }
    const year = yearStr ? Number(yearStr) : undefined
    const month = monthStr ? Number(monthStr) : undefined

    const [list, archive] = await Promise.all([
        getPayloadNewsList({ limit: 10, offset: 0, year, month }),
        getPayloadNewsArchive(),
    ])

    const pageTitle = year && month
        ? `${MONTH_NAMES[month - 1]} ${year}`
        : year
            ? String(year)
            : 'Новини'

    return (
        <div className="container mx-auto py-8 md:py-12 px-4">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight mb-6 md:mb-8">{pageTitle}</h1>
            <div className="flex flex-col md:flex-row gap-4 md:gap-10">
                <Suspense>
                    <NewsArchive archive={archive} />
                </Suspense>
                <div className="flex-1 min-w-0">
                    <NewsFeed
                        key={`${year}-${month}`}
                        initialNews={list.items}
                        total={list.total}
                        year={year}
                        month={month}
                    />
                </div>
            </div>
        </div>
    )
}
