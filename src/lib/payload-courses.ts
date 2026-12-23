import { getPayload } from 'payload'
import config from '@payload-config'
import { cachedServerQuery } from './server-cache'
import type {
    CourseCardData,
    CourseCategory,
    CourseDetailData,
    CourseForm,
    CourseLevel,
    EditableCourse,
} from '@/types/courses'

/** Документ колекції courses (локальний тип — payload-types.ts у проєкті не генерується). */
interface Course {
    id: number
    slug: string
    code: string
    title: string
    level: string
    forms?: string[] | null
    category: string
    order?: number | null
    excerpt: string
    about: string
    whatYouLearn?: Array<{ item: string }> | null
    careers?: Array<{ item: string }> | null
    duration: string
    admission?: string | null
    funding?: {
        budget?: boolean | null
        contract?: boolean | null
        note?: string | null
    } | null
}

function toCard(doc: Course): CourseCardData {
    return {
        id: doc.id,
        slug: doc.slug,
        code: doc.code,
        title: doc.title,
        level: doc.level as CourseLevel,
        forms: (doc.forms ?? []) as CourseForm[],
        category: doc.category as CourseCategory,
        excerpt: doc.excerpt,
        hasBudget: doc.funding?.budget ?? false,
        hasContract: doc.funding?.contract ?? false,
    }
}

function toDetail(doc: Course): CourseDetailData {
    return {
        ...toCard(doc),
        aboutParagraphs: doc.about
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean),
        whatYouLearn: (doc.whatYouLearn ?? []).map((row) => row.item),
        careers: (doc.careers ?? []).map((row) => row.item),
        duration: doc.duration,
        admission: doc.admission ?? null,
        fundingNote: doc.funding?.note ?? null,
    }
}

export async function getPayloadCourses(): Promise<CourseCardData[]> {
    return cachedServerQuery('courses:all', 60_000, async () => {
        const payload = await getPayload({ config })
        const res = await payload.find({
            collection: 'courses',
            sort: 'order',
            limit: 100,
            depth: 0,
        })
        return (res.docs as unknown as Course[]).map(toCard)
    })
}

export async function getPayloadCourseBySlug(slug: string): Promise<CourseDetailData | null> {
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'courses',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
    })
    const doc = res.docs[0] as unknown as Course | undefined
    return doc ? toDetail(doc) : null
}

/** Для редіректу зі старих URL /courses/[type]/[id], де id — код спеціальності. */
export async function getPayloadCourseByCode(code: string): Promise<CourseCardData | null> {
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'courses',
        where: { code: { equals: code } },
        sort: 'order', // ФМБ ідуть першими — як знаходив старий find()
        limit: 1,
        depth: 0,
    })
    const doc = res.docs[0] as unknown as Course | undefined
    return doc ? toCard(doc) : null
}

/** Інші програми того ж напрямку (для блоку «Суміжні програми»). */
export async function getPayloadRelatedCourses(
    current: CourseDetailData,
    limit = 3,
): Promise<CourseCardData[]> {
    const all = await getPayloadCourses()
    const others = all.filter((c) => c.id !== current.id)
    const sameCategory = others.filter((c) => c.category === current.category)
    const rest = others.filter((c) => c.category !== current.category)
    return [...sameCategory, ...rest].slice(0, limit)
}

export function mapCourseDocToEditable(doc: Record<string, unknown>): EditableCourse {
    const rawForms = Array.isArray(doc.forms)
        ? (doc.forms.filter((f) => f === 'fulltime' || f === 'parttime') as CourseForm[])
        : []
    const forms: CourseForm[] = rawForms.length > 0 ? rawForms : ['fulltime']

    const rawLevel = doc.level === 'bachelor' ? 'bachelor' : 'fmb'
    const validCategories: CourseCategory[] = ['it', 'engineering', 'aviation', 'telecom', 'management']
    const category = validCategories.includes(doc.category as CourseCategory)
        ? (doc.category as CourseCategory)
        : 'it'

    const toStringList = (val: unknown): string[] => {
        if (!Array.isArray(val)) return []
        return val
            .map((row) => {
                if (typeof row === 'string') return row
                if (row && typeof row === 'object' && 'item' in row) {
                    return String((row as { item?: unknown }).item ?? '')
                }
                return ''
            })
            .filter((s) => s.length > 0)
    }

    const fundingObj =
        doc.funding && typeof doc.funding === 'object'
            ? (doc.funding as { budget?: boolean | null; contract?: boolean | null; note?: string | null })
            : undefined

    return {
        id: Number(doc.id ?? 0),
        slug: String(doc.slug ?? ''),
        code: String(doc.code ?? ''),
        title: String(doc.title ?? ''),
        level: rawLevel,
        forms,
        category,
        order: typeof doc.order === 'number' && Number.isFinite(doc.order) ? doc.order : 0,
        excerpt: String(doc.excerpt ?? ''),
        about: String(doc.about ?? ''),
        whatYouLearn: toStringList(doc.whatYouLearn),
        careers: toStringList(doc.careers),
        duration: String(doc.duration ?? ''),
        admission: String(doc.admission ?? ''),
        funding: {
            budget: Boolean(fundingObj?.budget ?? true),
            contract: Boolean(fundingObj?.contract ?? true),
            note: String(fundingObj?.note ?? ''),
        },
    }
}

export async function getPayloadEditableCourses(): Promise<EditableCourse[]> {
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'courses',
        sort: 'order',
        limit: 200,
        depth: 0,
    })
    return (res.docs as unknown as Record<string, unknown>[]).map(mapCourseDocToEditable)
}

export async function getPayloadEditableCourseBySlug(
    slug: string,
): Promise<EditableCourse | null> {
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'courses',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
    })
    const doc = res.docs[0] as unknown as Record<string, unknown> | undefined
    return doc ? mapCourseDocToEditable(doc) : null
}
