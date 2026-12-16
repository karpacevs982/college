"use client"
import React, { useTransition } from 'react'
import { ArrowRight, GraduationCap } from 'lucide-react'
import Link from 'next/link'
import Course from '@/components/Courses/Course/Course'
import { useRouter, useSearchParams } from 'next/navigation'
import { CourseCardData, CourseLevel } from '@/types/courses'
import CourseToggle from '@/components/Courses/CourseToggle/CourseToggle'


const Courses = ({ courses }: { courses: CourseCardData[] }) => {
    const searchParams = useSearchParams()
    const router = useRouter()
    const [ , startTransition] = useTransition()

    const level = (searchParams.get("level") === "bachelor" ? "bachelor" : "fmb") as CourseLevel

    const updateParam = (key: string, value: string) => {
        const params = new URLSearchParams(searchParams)
        params.set(key, value)

        startTransition(() => {
            router.replace(`?${params.toString()}`, { scroll: false })
        })
    }

    const visible = courses.filter((c) => c.level === level).slice(0, 3)

    return (
        <section className="bg-background py-16 md:py-24">
            <div className="container mx-auto space-y-10 px-4">
                <div className="flex flex-col items-center space-y-4 text-center">
                    <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300">
                        <GraduationCap className="h-4 w-4" />
                        <span>Спеціальності</span>
                    </div>
                    <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">Освітні програми</h2>
                    <p className="max-w-[680px] text-base text-muted-foreground sm:text-lg">
                        Технічні та авіаційні спеціальності з бюджетними місцями — обирайте свій напрямок.
                    </p>
                </div>

                <div className="flex w-full flex-col gap-8">
                    <div className="flex justify-center">
                        <CourseToggle
                            current={level}
                            onSelect={(l) => updateParam("level", l)}
                        />
                    </div>

                    {visible.length > 0 ? (
                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {visible.map((course) => (
                                <Course key={course.id} course={course} />
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-dashed border-border/80 bg-muted/30 p-10 text-center text-sm text-muted-foreground">
                            Програми цього рівня зараз оновлюються. Перегляньте повний каталог спеціальностей.
                        </div>
                    )}
                </div>

                <div className="flex justify-center pt-2">
                    <Link
                        href="/courses#all"
                        className="group inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/60 px-5 py-2.5 text-sm font-semibold text-blue-700 transition-all hover:bg-blue-600 hover:text-white dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white"
                    >
                        Переглянути всі програми
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                </div>
            </div>
        </section>
    )
}

export default Courses
