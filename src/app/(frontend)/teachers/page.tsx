import { renderCmsOverride } from "@/components/cms/CmsPageView";
import { PageTitle } from "@/components/common/PageTitle/PageTitle";
import { ExpandableNavigation } from "@/components/common/ExpandableNavigation";
import { getTeachersCategories } from "@/lib/teachers";

export const dynamic = "force-dynamic";

export default async function TeachersPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const cmsOverride = await renderCmsOverride('teachers', searchParams);
  if (cmsOverride) return cmsOverride;
  const categories = await getTeachersCategories();
  return (
    <section className="bg-gray-50 dark:bg-gray-900 py-16 md:py-24">
      <div className="container space-y-12 mx-auto">
        <PageTitle
          title="Викладачам"
          description="Інформація для викладачів коледжу"
        />
        <ExpandableNavigation categories={categories} />
      </div>
    </section>
  );
}
