import { renderCmsOverride } from '@/components/cms/CmsPageView'
import PreparatoryCoursesClient from './PreparatoryCoursesClient'

export const dynamic = 'force-dynamic'

type Props = {
    searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function PreparatoryCoursesPage({ searchParams }: Props) {
    const cmsPage = await renderCmsOverride('entrants/preparatory-courses', searchParams)
    if (cmsPage) return cmsPage
    return <PreparatoryCoursesClient />
}
