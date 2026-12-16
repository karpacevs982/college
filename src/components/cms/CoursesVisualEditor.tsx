'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    Award,
    Check,
    ExternalLink,
    GraduationCap,
    Loader2,
    LogOut,
    Pencil,
    Plus,
    Save,
    Trash2,
    X,
} from 'lucide-react'

import Course from '@/components/Courses/Course/Course'
import { PageTitle } from '@/components/common/PageTitle/PageTitle'
import { CATEGORY_ICONS, CATEGORY_LABELS } from '@/lib/courseMeta'
import type {
    CourseCardData,
    CourseCategory,
    CourseForm,
    CourseLevel,
    EditableCourse,
} from '@/types/courses'

const CATEGORIES: CourseCategory[] = ['it', 'engineering', 'aviation', 'telecom', 'management']

function toCardData(course: EditableCourse): CourseCardData {
    return {
        id: course.id,
        slug: course.slug || 'preview',
        code: course.code || '000',
        title: course.title || 'Нова спеціальність',
        level: course.level,
        forms: course.forms.length > 0 ? course.forms : ['fulltime'],
        category: course.category,
        excerpt: course.excerpt || 'Короткий опис спеціальності…',
        hasBudget: course.funding.budget,
        hasContract: course.funding.contract,
    }
}

function createEmptyDraft(level: CourseLevel, nextOrder: number): EditableCourse {
    return {
        id: 0,
        slug: '',
        code: '',
        title: '',
        level,
        forms: ['fulltime'],
        category: 'it',
        order: nextOrder,
        excerpt: '',
        about: '',
        whatYouLearn: [],
        careers: [],
        duration: level === 'bachelor' ? '1 рік 10 місяців / 3 роки 10 місяців' : '3 роки 10 місяців (на базі 9 класів)',
        admission: level === 'bachelor' ? 'На базі диплома ФМБ або НМТ' : 'На базі 9 або 11 класів',
        funding: {
            budget: true,
            contract: true,
            note: 'Вартість навчання за контрактом уточнюйте у приймальній комісії.',
        },
    }
}

function sortCourses(list: EditableCourse[]): EditableCourse[] {
    return [...list].sort((a, b) => (a.order - b.order) || (a.id - b.id))
}

export function CoursesVisualEditor({
    initialCourses,
    initialEditSlug,
}: {
    initialCourses: EditableCourse[]
    initialEditSlug?: string
}) {
    const router = useRouter()
    const [courses, setCourses] = useState<EditableCourse[]>(() => sortCourses(initialCourses))
    const [drawerOpen, setDrawerOpen] = useState(false)
    const [isCreating, setIsCreating] = useState(false)
    const [draft, setDraft] = useState<EditableCourse>(() => createEmptyDraft('fmb', 10))
    const [activeTab, setActiveTab] = useState<'card' | 'details'>('card')
    const [saving, setSaving] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [toast, setToast] = useState<string | null>(null)

    const showToast = (msg: string) => {
        setToast(msg)
        setTimeout(() => {
            setToast((prev) => (prev === msg ? null : prev))
        }, 3000)
    }

    const openEdit = (course: EditableCourse) => {
        setIsCreating(false)
        setDraft({
            ...course,
            forms: [...course.forms],
            whatYouLearn: [...course.whatYouLearn],
            careers: [...course.careers],
            funding: { ...course.funding },
        })
        setActiveTab('card')
        setErrorMsg(null)
        setDrawerOpen(true)
    }

    const openCreate = (level: CourseLevel = 'fmb') => {
        const sameLevel = courses.filter((c) => c.level === level)
        const maxOrder = sameLevel.reduce((m, c) => Math.max(m, c.order), 0)
        setIsCreating(true)
        setDraft(createEmptyDraft(level, maxOrder + 10))
        setActiveTab('card')
        setErrorMsg(null)
        setDrawerOpen(true)
    }

    useEffect(() => {
        if (!initialEditSlug) return
        const found = courses.find((c) => c.slug === initialEditSlug)
        if (found) {
            openEdit(found)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialEditSlug])

    const toggleForm = (form: CourseForm) => {
        setDraft((prev) => {
            const exists = prev.forms.includes(form)
            if (exists && prev.forms.length === 1) return prev
            const nextForms = exists
                ? prev.forms.filter((f) => f !== form)
                : [...prev.forms, form]
            return { ...prev, forms: nextForms }
        })
    }

    const updateListItem = (field: 'whatYouLearn' | 'careers', idx: number, value: string) => {
        setDraft((prev) => {
            const next = [...prev[field]]
            next[idx] = value
            return { ...prev, [field]: next }
        })
    }

    const addListItem = (field: 'whatYouLearn' | 'careers') => {
        setDraft((prev) => ({
            ...prev,
            [field]: [...prev[field], ''],
        }))
    }

    const removeListItem = (field: 'whatYouLearn' | 'careers', idx: number) => {
        setDraft((prev) => ({
            ...prev,
            [field]: prev[field].filter((_, i) => i !== idx),
        }))
    }

    const handleSave = async () => {
        setErrorMsg(null)
        if (!draft.title.trim()) {
            setActiveTab('card')
            setErrorMsg('Введіть назву спеціальності')
            return
        }

        setSaving(true)
        try {
            const res = await fetch('/api/page-builder/courses', {
                method: isCreating ? 'POST' : 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(draft),
            })
            const data = (await res.json()) as {
                ok?: boolean
                course?: EditableCourse
                error?: string
            }
            if (!res.ok || !data.course) {
                setErrorMsg(data.error || 'Не вдалося зберегти курс')
                setSaving(false)
                return
            }

            const saved = data.course
            setCourses((prev) => {
                if (isCreating) return sortCourses([...prev, saved])
                return sortCourses(prev.map((c) => (c.id === saved.id ? saved : c)))
            })
            setDrawerOpen(false)
            showToast(isCreating ? 'Спеціальність додано!' : 'Зміни збережено!')
            router.refresh()
        } catch {
            setErrorMsg('Помилка з’єднання із сервером')
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async (course: EditableCourse) => {
        if (!window.confirm(`Видалити спеціальність «${course.title}»?`)) return
        setDeleting(true)
        setErrorMsg(null)
        try {
            const res = await fetch(`/api/page-builder/courses?id=${course.id}`, {
                method: 'DELETE',
                credentials: 'include',
            })
            const data = (await res.json()) as { ok?: boolean; error?: string }
            if (!res.ok) {
                setErrorMsg(data.error || 'Не вдалося видалити курс')
                setDeleting(false)
                return
            }

            setCourses((prev) => prev.filter((c) => c.id !== course.id))
            if (drawerOpen && !isCreating && draft.id === course.id) {
                setDrawerOpen(false)
            }
            showToast('Спеціальність видалено')
            router.refresh()
        } catch {
            setErrorMsg('Помилка з’єднання із сервером')
        } finally {
            setDeleting(false)
        }
    }

    // Відображаємо в сітці актуальні зміни картки наживо, поки відкритий редактор
    const displayCourses = courses.map((c) =>
        drawerOpen && !isCreating && c.id === draft.id ? draft : c,
    )
    const fmbCourses = displayCourses.filter((c) => c.level === 'fmb')
    const bachelorCourses = displayCourses.filter((c) => c.level === 'bachelor')

    const renderSection = (
        id: string,
        title: string,
        level: CourseLevel,
        Icon: React.ElementType,
        items: EditableCourse[],
    ) => (
        <div id={id} className="space-y-4">
            <div className="flex items-center justify-center gap-3 py-4">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent to-border" />
                <div className="flex items-center gap-2 rounded-full bg-muted/50 px-4 py-2">
                    <Icon className="h-5 w-5 text-blue-600" />
                    <h2 className="text-xl font-bold">{title}</h2>
                    <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                        {items.length}
                    </span>
                </div>
                <div className="h-px flex-1 bg-gradient-to-l from-transparent to-border" />
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((course) => {
                    const isActive = drawerOpen && !isCreating && draft.id === course.id
                    return (
                        <div
                            key={course.id}
                            onClickCapture={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                openEdit(course)
                            }}
                            className={`group/edit relative h-full cursor-pointer rounded-2xl transition ${
                                isActive ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-background' : ''
                            }`}
                            title="Натисніть, щоб редагувати цю картку"
                        >
                            {/* Швидкі кнопки керування поверх картки */}
                            <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 opacity-95 transition sm:opacity-0 sm:group-hover/edit:opacity-100">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        openEdit(course)
                                    }}
                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white shadow-md transition hover:bg-blue-500"
                                    title="Редагувати картку"
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                    <span>Змінити</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        handleDelete(course)
                                    }}
                                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-red-600 text-white shadow-md transition hover:bg-red-500"
                                    title="Видалити картку"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </button>
                            </div>

                            <Course course={toCardData(course)} />
                        </div>
                    )
                })}

                {/* Картка швидкого додавання у цьому розділі */}
                <button
                    type="button"
                    onClick={() => openCreate(level)}
                    className="flex min-h-[260px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-blue-400/50 bg-blue-50/40 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50 dark:border-blue-500/40 dark:bg-blue-950/20 dark:hover:border-blue-400 dark:hover:bg-blue-950/40"
                >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-md">
                        <Plus className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-foreground">Додати спеціальність</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {level === 'fmb' ? 'Фаховий молодший бакалавр' : 'Бакалавр'}
                        </p>
                    </div>
                </button>
            </div>
        </div>
    )

    return (
        <div className="min-h-screen bg-gray-50 pb-24 dark:bg-gray-900">
            {/* Верхня панель редактора курсів */}
            <div className="sticky top-[72px] z-40 border-b border-slate-800 bg-slate-950/95 px-4 py-3 text-white shadow-lg backdrop-blur-md">
                <div className="container mx-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600/20 px-3 py-1 text-xs font-bold text-blue-300 ring-1 ring-blue-500/40">
                            <GraduationCap className="h-3.5 w-3.5" />
                            Редактор курсів
                        </span>
                        <span className="text-xs font-medium text-slate-300">
                            {courses.length} програм
                        </span>
                        <span className="hidden text-xs text-slate-400 md:inline">
                            Натисніть на будь-яку картку на сторінці, щоб змінити її
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => openCreate('fmb')}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Додати курс</span>
                        </button>

                        <a
                            href="/admin/collections/courses"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                        >
                            <span>Payload</span>
                        </a>

                        <button
                            type="button"
                            onClick={() => {
                                window.location.href = '/courses'
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>Вийти</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Тост-сповіщення */}
            {toast && (
                <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/95 px-4 py-2.5 text-sm font-medium text-emerald-200 shadow-2xl">
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span>{toast}</span>
                </div>
            )}

            {/* Основний контент сторінки курсів */}
            <div className="container mx-auto space-y-12">
                <PageTitle
                    title="Освітні програми"
                    description="Технічні та авіаційні спеціальності з бюджетними місцями — від фахового молодшого бакалавра до бакалавра."
                />
                <div className="py-4 md:py-8">
                    <div className="container mx-auto px-4">
                        <section className="flex flex-col gap-10">
                            {renderSection(
                                'fmb',
                                'Фаховий молодший бакалавр',
                                'fmb',
                                GraduationCap,
                                fmbCourses,
                            )}
                            {renderSection(
                                'bachelor',
                                'Бакалавр',
                                'bachelor',
                                Award,
                                bachelorCourses,
                            )}
                        </section>
                    </div>
                </div>
            </div>

            {/* Проста бокова панель редагування картки курсу */}
            {drawerOpen && (
                <div
                    className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !saving && !deleting) {
                            setDrawerOpen(false)
                        }
                    }}
                >
                    <aside className="flex h-full w-full max-w-lg flex-col border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
                        {/* Заголовок панелі */}
                        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                            <div>
                                <h3 className="text-base font-bold text-white">
                                    {isCreating ? 'Нова спеціальність' : 'Редагування картки'}
                                </h3>
                                <p className="text-xs text-slate-400">
                                    {isCreating
                                        ? 'Заповніть основні поля та натисніть «Зберегти»'
                                        : draft.title || 'Освітня програма'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDrawerOpen(false)}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Дві прості вкладки */}
                        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-800 bg-slate-900/60 px-5 py-2.5">
                            <button
                                type="button"
                                onClick={() => setActiveTab('card')}
                                className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                                    activeTab === 'card'
                                        ? 'bg-blue-600 text-white shadow'
                                        : 'text-slate-300 hover:bg-slate-800'
                                }`}
                            >
                                1. Картка (основне)
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('details')}
                                className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                                    activeTab === 'details'
                                        ? 'bg-blue-600 text-white shadow'
                                        : 'text-slate-300 hover:bg-slate-800'
                                }`}
                            >
                                2. Сторінка курсу (деталі)
                            </button>
                        </div>

                        {/* Поля форми */}
                        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                            {errorMsg && (
                                <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                                    {errorMsg}
                                </div>
                            )}

                            {activeTab === 'card' ? (
                                <>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Назва спеціальності *
                                        </label>
                                        <input
                                            type="text"
                                            value={draft.title}
                                            onChange={(e) =>
                                                setDraft((p) => ({ ...p, title: e.target.value }))
                                            }
                                            placeholder="Напр. Інженерія програмного забезпечення"
                                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                                Код спеціальності
                                            </label>
                                            <input
                                                type="text"
                                                value={draft.code}
                                                onChange={(e) =>
                                                    setDraft((p) => ({ ...p, code: e.target.value }))
                                                }
                                                placeholder="Напр. 121"
                                                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                                Порядок (менше — вище)
                                            </label>
                                            <input
                                                type="number"
                                                value={draft.order}
                                                onChange={(e) =>
                                                    setDraft((p) => ({
                                                        ...p,
                                                        order: Number(e.target.value) || 0,
                                                    }))
                                                }
                                                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Рівень освіти
                                        </label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {(
                                                [
                                                    { value: 'fmb', label: 'Фах. мол. бакалавр' },
                                                    { value: 'bachelor', label: 'Бакалавр' },
                                                ] as const
                                            ).map((opt) => (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() =>
                                                        setDraft((p) => ({ ...p, level: opt.value }))
                                                    }
                                                    className={`cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                                                        draft.level === opt.value
                                                            ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                                                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
                                                    }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Напрямок (іконка картки)
                                        </label>
                                        <div className="flex flex-wrap gap-2">
                                            {CATEGORIES.map((cat) => {
                                                const CatIcon = CATEGORY_ICONS[cat]
                                                const selected = draft.category === cat
                                                return (
                                                    <button
                                                        key={cat}
                                                        type="button"
                                                        onClick={() =>
                                                            setDraft((p) => ({ ...p, category: cat }))
                                                        }
                                                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                                                            selected
                                                                ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                                                                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
                                                        }`}
                                                    >
                                                        <CatIcon className="h-3.5 w-3.5" />
                                                        <span>{CATEGORY_LABELS[cat]}</span>
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Короткий опис на картці
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={draft.excerpt}
                                            onChange={(e) =>
                                                setDraft((p) => ({ ...p, excerpt: e.target.value }))
                                            }
                                            placeholder="1–2 речення для картки у списку курсів..."
                                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Форми навчання
                                        </label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {(
                                                [
                                                    { value: 'fulltime', label: 'Денна' },
                                                    { value: 'parttime', label: 'Заочна' },
                                                ] as const
                                            ).map((opt) => {
                                                const active = draft.forms.includes(opt.value)
                                                return (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() => toggleForm(opt.value)}
                                                        className={`cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                                                            active
                                                                ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                                                                : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600'
                                                        }`}
                                                    >
                                                        {active ? '✓ ' : ''}
                                                        {opt.label}
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </div>

                                    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
                                        <p className="text-xs font-semibold text-slate-300">
                                            Фінансування
                                        </p>
                                        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-200">
                                            <input
                                                type="checkbox"
                                                checked={draft.funding.budget}
                                                onChange={(e) =>
                                                    setDraft((p) => ({
                                                        ...p,
                                                        funding: {
                                                            ...p.funding,
                                                            budget: e.target.checked,
                                                        },
                                                    }))
                                                }
                                                className="h-4 w-4 rounded accent-blue-600"
                                            />
                                            <span>Є бюджетні місця (державне замовлення)</span>
                                        </label>
                                        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-200">
                                            <input
                                                type="checkbox"
                                                checked={draft.funding.contract}
                                                onChange={(e) =>
                                                    setDraft((p) => ({
                                                        ...p,
                                                        funding: {
                                                            ...p.funding,
                                                            contract: e.target.checked,
                                                        },
                                                    }))
                                                }
                                                className="h-4 w-4 rounded accent-blue-600"
                                            />
                                            <span>Навчання за контрактом</span>
                                        </label>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Повний опис програми
                                        </label>
                                        <textarea
                                            rows={5}
                                            value={draft.about}
                                            onChange={(e) =>
                                                setDraft((p) => ({ ...p, about: e.target.value }))
                                            }
                                            placeholder="Детальний опис для сторінки спеціальності. Абзаци розділяйте порожнім рядком."
                                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Термін навчання
                                        </label>
                                        <input
                                            type="text"
                                            value={draft.duration}
                                            onChange={(e) =>
                                                setDraft((p) => ({ ...p, duration: e.target.value }))
                                            }
                                            placeholder="3 роки 10 місяців (на базі 9 класів)"
                                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            База вступу
                                        </label>
                                        <input
                                            type="text"
                                            value={draft.admission}
                                            onChange={(e) =>
                                                setDraft((p) => ({ ...p, admission: e.target.value }))
                                            }
                                            placeholder="На базі 9 або 11 класів"
                                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            Примітка про фінансування
                                        </label>
                                        <input
                                            type="text"
                                            value={draft.funding.note}
                                            onChange={(e) =>
                                                setDraft((p) => ({
                                                    ...p,
                                                    funding: { ...p.funding, note: e.target.value },
                                                }))
                                            }
                                            placeholder="Вартість навчання за контрактом уточнюйте..."
                                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                        />
                                    </div>

                                    {/* Чого ви навчитеся */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-semibold text-slate-300">
                                                Чого ви навчитеся ({draft.whatYouLearn.length})
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => addListItem('whatYouLearn')}
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600/20 px-2.5 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-600/30"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                Додати
                                            </button>
                                        </div>
                                        {draft.whatYouLearn.map((item, idx) => (
                                            <div key={idx} className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={item}
                                                    onChange={(e) =>
                                                        updateListItem(
                                                            'whatYouLearn',
                                                            idx,
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Навичка або дисципліна..."
                                                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        removeListItem('whatYouLearn', idx)
                                                    }
                                                    className="rounded-lg p-2 text-red-400 hover:bg-red-500/15"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Кар'єрні можливості */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-semibold text-slate-300">
                                                Кар’єрні можливості ({draft.careers.length})
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => addListItem('careers')}
                                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600/20 px-2.5 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-600/30"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                Додати
                                            </button>
                                        </div>
                                        {draft.careers.map((item, idx) => (
                                            <div key={idx} className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={item}
                                                    onChange={(e) =>
                                                        updateListItem('careers', idx, e.target.value)
                                                    }
                                                    placeholder="Посада або професія..."
                                                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeListItem('careers', idx)}
                                                    className="rounded-lg p-2 text-red-400 hover:bg-red-500/15"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                            URL-адреса (slug)
                                        </label>
                                        <input
                                            type="text"
                                            value={draft.slug}
                                            onChange={(e) =>
                                                setDraft((p) => ({ ...p, slug: e.target.value }))
                                            }
                                            placeholder="Генерується автоматично з назви"
                                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 font-mono text-xs text-sky-300 placeholder-slate-500 outline-none focus:border-blue-500"
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Нижня панель дій */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-5 py-4">
                            <div className="flex items-center gap-2">
                                {!isCreating && (
                                    <button
                                        type="button"
                                        disabled={saving || deleting}
                                        onClick={() => handleDelete(draft)}
                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-500/25 disabled:opacity-50"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Видалити
                                    </button>
                                )}
                                {!isCreating && draft.slug && (
                                    <a
                                        href={`/courses/${draft.slug}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-300 transition hover:bg-slate-800"
                                    >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                    </a>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={saving || deleting}
                                    onClick={() => setDrawerOpen(false)}
                                    className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                                >
                                    Скасувати
                                </button>
                                <button
                                    type="button"
                                    disabled={saving || deleting}
                                    onClick={handleSave}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                                >
                                    {saving ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Save className="h-4 w-4" />
                                    )}
                                    <span>Зберегти</span>
                                </button>
                            </div>
                        </div>
                    </aside>
                </div>
            )}
        </div>
    )
}
