import { NextRequest, NextResponse } from 'next/server'
import { getPayload, type Payload } from 'payload'
import config from '@payload-config'

import { getPayloadEditableCourses, mapCourseDocToEditable } from '@/lib/payload-courses'
import { invalidateServerCache } from '@/lib/server-cache'
import type { CourseCategory, CourseForm, CourseLevel } from '@/types/courses'

export const dynamic = 'force-dynamic'

const CYR_TO_LAT: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z',
    и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
    р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
    ь: '', ю: 'yu', я: 'ya', ы: 'y', э: 'e', ё: 'yo', ъ: '',
}

const VALID_CATEGORIES = new Set<CourseCategory>([
    'it',
    'engineering',
    'aviation',
    'telecom',
    'management',
])

function slugifyCourse(raw: string): string {
    const lower = raw.toLowerCase().trim()
    let transliterated = ''
    for (const ch of lower) {
        transliterated += ch in CYR_TO_LAT ? CYR_TO_LAT[ch] : ch
    }
    return transliterated
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
}

async function ensureUniqueSlug(
    payload: Payload,
    baseSlug: string,
    excludeId?: number,
): Promise<string> {
    const cleanBase = slugifyCourse(baseSlug) || 'course'
    let candidate = cleanBase
    let counter = 2

    while (true) {
        const res = await payload.find({
            collection: 'courses',
            where: { slug: { equals: candidate } },
            limit: 1,
            depth: 0,
        })
        const conflict = res.docs[0] as { id?: number | string } | undefined
        if (!conflict || (excludeId !== undefined && Number(conflict.id) === Number(excludeId))) {
            return candidate
        }
        candidate = `${cleanBase}-${counter}`
        counter += 1
    }
}

function sanitizeCourseInput(body: Record<string, unknown>) {
    const title = String(body.title ?? '').trim()
    const code = String(body.code ?? '').trim() || '000'
    const level: CourseLevel = body.level === 'bachelor' ? 'bachelor' : 'fmb'

    const rawForms = Array.isArray(body.forms)
        ? (body.forms.filter((f) => f === 'fulltime' || f === 'parttime') as CourseForm[])
        : []
    const forms: CourseForm[] = rawForms.length > 0 ? rawForms : ['fulltime']

    const rawCat = String(body.category ?? '') as CourseCategory
    const category: CourseCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'it'

    const orderNum = Number(body.order)
    const order = Number.isFinite(orderNum) ? orderNum : 0

    const excerpt = String(body.excerpt ?? '').trim() || title
    const about = String(body.about ?? '').trim() || excerpt || title
    const duration = String(body.duration ?? '').trim() || '3 роки 10 місяців'
    const admission = String(body.admission ?? '').trim()

    const toItems = (val: unknown): Array<{ item: string }> => {
        if (!Array.isArray(val)) return []
        return val
            .map((v) => String(v ?? '').trim())
            .filter(Boolean)
            .map((item) => ({ item }))
    }

    const fundingRaw =
        body.funding && typeof body.funding === 'object'
            ? (body.funding as { budget?: unknown; contract?: unknown; note?: unknown })
            : {}

    const funding = {
        budget: fundingRaw.budget !== undefined ? Boolean(fundingRaw.budget) : true,
        contract: fundingRaw.contract !== undefined ? Boolean(fundingRaw.contract) : true,
        note: String(fundingRaw.note ?? '').trim(),
    }

    return {
        title,
        code,
        level,
        forms,
        category,
        order,
        excerpt,
        about,
        duration,
        admission,
        whatYouLearn: toItems(body.whatYouLearn),
        careers: toItems(body.careers),
        funding,
        rawSlug: String(body.slug ?? '').trim(),
    }
}

export async function GET(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const courses = await getPayloadEditableCourses()
        return NextResponse.json({ courses })
    } catch (err) {
        console.error('[GET /api/page-builder/courses]', err)
        return NextResponse.json({ error: 'Помилка завантаження курсів' }, { status: 500 })
    }
}

export async function POST(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const body = (await req.json()) as Record<string, unknown>
        const parsed = sanitizeCourseInput(body)
        if (!parsed.title) {
            return NextResponse.json({ error: 'Введіть назву спеціальності' }, { status: 400 })
        }

        const baseSlug = parsed.rawSlug || `${parsed.title}-${parsed.level}`
        const slug = await ensureUniqueSlug(payload, baseSlug)

        const created = await payload.create({
            collection: 'courses',
            data: {
                title: parsed.title,
                slug,
                code: parsed.code,
                level: parsed.level,
                forms: parsed.forms,
                category: parsed.category,
                order: parsed.order,
                excerpt: parsed.excerpt,
                about: parsed.about,
                duration: parsed.duration,
                admission: parsed.admission,
                whatYouLearn: parsed.whatYouLearn,
                careers: parsed.careers,
                funding: parsed.funding,
            },
        })

        invalidateServerCache('courses:')
        invalidateServerCache('page:')
        return NextResponse.json({
            ok: true,
            course: mapCourseDocToEditable(created as unknown as Record<string, unknown>),
        })
    } catch (err) {
        console.error('[POST /api/page-builder/courses]', err)
        return NextResponse.json({ error: 'Не вдалося створити спеціальність' }, { status: 500 })
    }
}

export async function PUT(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        const body = (await req.json()) as Record<string, unknown>
        const id = Number(body.id)
        if (!Number.isFinite(id) || id <= 0) {
            return NextResponse.json({ error: 'Невірний ідентифікатор курсу' }, { status: 400 })
        }

        const parsed = sanitizeCourseInput(body)
        if (!parsed.title) {
            return NextResponse.json({ error: 'Введіть назву спеціальності' }, { status: 400 })
        }

        const baseSlug = parsed.rawSlug || `${parsed.title}-${parsed.level}`
        const slug = await ensureUniqueSlug(payload, baseSlug, id)

        const updated = await payload.update({
            collection: 'courses',
            id,
            data: {
                title: parsed.title,
                slug,
                code: parsed.code,
                level: parsed.level,
                forms: parsed.forms,
                category: parsed.category,
                order: parsed.order,
                excerpt: parsed.excerpt,
                about: parsed.about,
                duration: parsed.duration,
                admission: parsed.admission,
                whatYouLearn: parsed.whatYouLearn,
                careers: parsed.careers,
                funding: parsed.funding,
            },
        })

        invalidateServerCache('courses:')
        invalidateServerCache('page:')
        return NextResponse.json({
            ok: true,
            course: mapCourseDocToEditable(updated as unknown as Record<string, unknown>),
        })
    } catch (err) {
        console.error('[PUT /api/page-builder/courses]', err)
        return NextResponse.json({ error: 'Не вдалося зберегти зміни курсу' }, { status: 500 })
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора' }, { status: 401 })
        }

        let rawId: unknown = req.nextUrl.searchParams.get('id')
        if (!rawId) {
            try {
                const body = (await req.json()) as { id?: unknown }
                rawId = body.id
            } catch {
                // ignore empty body
            }
        }

        const id = Number(rawId)
        if (!Number.isFinite(id) || id <= 0) {
            return NextResponse.json({ error: 'Невірний ідентифікатор курсу' }, { status: 400 })
        }

        await payload.delete({
            collection: 'courses',
            id,
        })

        invalidateServerCache('courses:')
        invalidateServerCache('page:')
        return NextResponse.json({ ok: true })
    } catch (err) {
        console.error('[DELETE /api/page-builder/courses]', err)
        return NextResponse.json({ error: 'Не вдалося видалити спеціальність' }, { status: 500 })
    }
}
