import { renderCmsOverride } from "@/components/cms/CmsPageView";
import nextDynamic from "next/dynamic";
import Hero from "@/components/common/Hero/Hero";
import { NewsCard } from "@/components/common/NewsCard/NewsCard";
import { getPayloadNewsList } from "@/lib/payload-news";
import { getPayloadCourses } from "@/lib/payload-courses";
import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const Courses = nextDynamic(() => import("@/components/Home/Courses/Courses"), {
  ssr: true,
});
const Benefits = nextDynamic(() => import("@/components/Home/Benefits/Benefits"), {
  ssr: true,
});
const Students = nextDynamic(() => import("@/components/Home/Students/Students"), {
  ssr: true,
});
const CTA = nextDynamic(() => import("@/components/Home/CTA/CTA"), { ssr: true });
const Partners = nextDynamic(() => import("@/components/Home/Partners/Partners"), {
  ssr: true,
});

export default async function HomePage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const cmsOverride = await renderCmsOverride('home', searchParams);
  if (cmsOverride) return cmsOverride;
  const [{ items: news }, courses] = await Promise.all([
    getPayloadNewsList({ limit: 4, offset: 0 }),
    getPayloadCourses(),
  ]);

  return (
    <>
      <Hero imgPath="/hero-contact-us.webp" />
      <Suspense>
        <Courses courses={courses} />
      </Suspense>
      <section className="bg-muted/30 py-16 md:py-24">
        <div className="container mx-auto space-y-8 px-4">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="inline-block rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300">
                Події коледжу
              </span>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
                Останні новини
              </h2>
            </div>
            <Link href="/news">
              <Button variant="outline" size="lg" className="rounded-full">
                Всі новини
              </Button>
            </Link>
          </div>
          {news.length > 0 ? (
            <div className="flex flex-col gap-4">
              {news.map((item) => (
                <NewsCard key={item.id} news={item} variant="wide" />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border/80 bg-card/60 p-10 text-center text-sm text-muted-foreground">
              Новини з&apos;являться найближчим часом.
            </div>
          )}
        </div>
      </section>
      <Benefits />
      <Students />
      <CTA />
      <Partners />
    </>
  );
}
