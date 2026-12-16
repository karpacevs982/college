import { renderCmsOverride } from "@/components/cms/CmsPageView";
import { notFound } from "next/navigation";
import "./styles.scss";
import { BackLink } from "@/components/common/BackLink/BackLink";
import { EntranceDocsClient } from "@/components/Entrants/Documents/EntranceDocsClient";
import { getDocumentTreeBySlug } from "@/lib/document-trees";

export const dynamic = "force-dynamic";

export default async function DocumentsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const cmsOverride = await renderCmsOverride('entrants/entrance-2025', searchParams);
  if (cmsOverride) return cmsOverride;
    const tree = await getDocumentTreeBySlug("entrance-2025");
    if (!tree) notFound();

    return (
        <section className="min-h-screen bg-gray-50 dark:bg-blue-900/10">
            <div className="mx-auto max-w-6xl space-y-6 px-4 pt-5 pb-16 sm:px-6">
                <BackLink href="/entrants" />
                <EntranceDocsClient
                  items={tree.items}
                  title={tree.title}
                  description={tree.description}
                />
            </div>
        </section>
    );
}
