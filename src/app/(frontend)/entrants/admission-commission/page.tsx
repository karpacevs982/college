import { renderCmsOverride } from '@/components/cms/CmsPageView'
import AdmissionCommissionClient from './AdmissionCommissionClient'

export const dynamic = 'force-dynamic'

type Props = {
    searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function AdmissionCommissionPage({ searchParams }: Props) {
    const cmsPage = await renderCmsOverride('entrants/admission-commission', searchParams)
    if (cmsPage) return cmsPage
    return <AdmissionCommissionClient />
}
