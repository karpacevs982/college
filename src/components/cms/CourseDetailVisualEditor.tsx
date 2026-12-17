'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
    BadgeCheck,
    Briefcase,
    CalendarClock,
    Check,
    CheckCircle2,
    ChevronRight,
    FileText,
    GraduationCap,
    Loader2,
    LogOut,
    Mail,
    Pencil,
    Phone,
    Plus,
    Save,
    SlidersHorizontal,
    Trash2,
    X,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
    CATEGORY_ICONS,
    CATEGORY_LABELS,
    FORM_LABELS,
    LEVEL_LABELS,
} from '@/lib/courseMeta'
import type {
    CourseCategory,
    CourseForm,
    CourseLevel,
    EditableCourse,
} from '@/types/courses'

const CATEGORIES: CourseCategory[] = ['it', 'engineering', 'aviation', 'telecom', 'management']

const inputCls =
    'w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500'
const labelCls = 'mb-1.5 block text-xs font-semibold text-slate-300'

function SectionHeading({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex items-center gap-3">
            <div className="h-6 w-1 rounded-full bg-blue-600" />
            <h2 className="text-2xl font-bold tracking-tight">{children}</h2>
        </div>
    )
}

function InfoRow({
    label,
    children,
}: {
    label: string
    children: React.ReactNode
}) {
    return (
        <div className="flex flex-col gap-1 border-b py-3 last:border-b-0">
            <span className="text-xs tracking-wide text-muted-foreground uppercase">
                {label}
            </span>
            <span className="text-sm font-medium leading-snug">{children}</span>
        </div>
    )
}

export function CourseDetailVisualEditor({
    initialCourse,
}: {
    initialCourse: EditableCourse
}) {
    const router = useRouter()
    const [draft, setDraft] = useState<EditableCourse>(initialCourse)
    const [drawerOpen, setDrawerOpen] = useState(true)
    const [activeTab, setActiveTab] = useState<'hero' | 'content' | 'admission'>('hero')
    const [saving, setSaving] = useState(false)
    const [toast, setToast] = useState<string | null>(null)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const showToast = (msg: string) => {
        setToast(msg)
        setTimeout(() => setToast(null), 3200)
    }

    const openTab = (tab: 'hero' | 'content' | 'admission') => {
        setActiveTab(tab)
        setDrawerOpen(true)
    }

    const toggleForm = (form: CourseForm) => {
        setDraft((prev) => {
            const exists = prev.forms.includes(form)
            const next = exists
                ? prev.forms.filter((f) => f !== form)
                : [...prev.forms, form]
            return {
                ...prev,
                forms: next.length > 0 ? next : prev.forms,
            }
        })
    }

    const handleSave = async () => {
        if (!draft.title.trim()) {
            setErrorMsg('Введіть назву спеціальності')
            setActiveTab('hero')
            setDrawerOpen(true)
            return
        }

        setSaving(true)
        setErrorMsg(null)
        try {
            const res = await fetch('/api/page-builder/courses', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(draft),
            })
            const data = (await res.json()) as {
                error?: string
                course?: EditableCourse
            }
            if (!res.ok || !data.course) {
                throw new Error(data.error || 'Не вдалося зберегти зміни')
            }

            const prevSlug = initialCourse.slug
            setDraft(data.course)
            showToast('Програму збережено!')

            if (data.course.slug && data.course.slug !== prevSlug) {
                window.location.assign(
                    `/courses/${encodeURIComponent(data.course.slug)}?edit=true`,
                )
            } else {
                router.refresh()
            }
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Помилка збереження')
        } finally {
            setSaving(false)
        }
    }

    const handleExit = () => {
        const target = draft.slug
            ? `/courses/${encodeURIComponent(draft.slug)}`
            : '/courses'
        router.push(target)
        router.refresh()
    }

    const IconComponent = CATEGORY_ICONS[draft.category] ?? GraduationCap
    const aboutParagraphs = draft.about
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)

    return (
        <div className="min-h-screen bg-gray-50 pb-20 dark:bg-gray-900">
            {/* Верхня панель конструктора */}
            <div className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 text-white shadow-lg backdrop-blur">
                <div className="container mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500" />
                        <span className="text-xs font-semibold text-sky-300 uppercase">
                            Редактор програми
                        </span>
                        <span className="hidden truncate text-sm font-bold text-white sm:inline">
                            {draft.title || 'Без назви'}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setDrawerOpen((o) => !o)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                        >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            <span>{drawerOpen ? 'Сховати панель' : 'Налаштування'}</span>
                        </button>

                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleSave}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
                        >
                            {saving ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Save className="h-3.5 w-3.5" />
                            )}
                            <span>{saving ? 'Збереження...' : 'Зберегти зміни'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleExit}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>Вийти</span>
                        </button>
                    </div>
                </div>
            </div>

            {toast && (
                <div className="fixed top-16 right-4 z-[60] flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/95 px-4 py-2.5 text-xs font-semibold text-emerald-200 shadow-xl">
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span>{toast}</span>
                </div>
            )}

            {/* Живе прев'ю сторінки спеціальності */}
            <div className="flex flex-col">
                {/* Hero */}
                <section
                    onClick={() => openTab('hero')}
                    title="Клікніть, щоб редагувати шапку і основні дані"
                    className="group relative cursor-pointer overflow-hidden bg-blue-950 text-white transition hover:ring-2 hover:ring-blue-400 hover:ring-inset"
                >
                    <div
                        className="absolute inset-0 opacity-[0.07]"
                        style={{
                            backgroundImage:
                                'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
                            backgroundSize: '48px 48px',
                        }}
                        aria-hidden
                    />
                    <span className="absolute top-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-lg bg-blue-600/90 px-2.5 py-1 text-[11px] font-semibold text-white opacity-85 shadow transition group-hover:opacity-100">
                        <Pencil className="h-3 w-3" />
                        Редагувати шапку
                    </span>

                    <div className="container relative z-10 mx-auto px-4 pt-12 pb-20 lg:pt-16 lg:pb-28">
                        <nav
                            aria-label="Хлібні крихти"
                            onClick={(e) => e.stopPropagation()}
                            className="mb-8 flex items-center gap-1 text-sm text-blue-200"
                        >
                            <Link href="/" className="transition-colors hover:text-white">
                                Головна
                            </Link>
                            <ChevronRight className="h-4 w-4" aria-hidden />
                            <Link href="/courses" className="transition-colors hover:text-white">
                                Освітні програми
                            </Link>
                            <ChevronRight className="h-4 w-4" aria-hidden />
                            <span className="max-w-48 truncate text-white/80 sm:max-w-none">
                                {draft.title || 'Без назви'}
                            </span>
                        </nav>

                        <div className="max-w-3xl space-y-5">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="rounded-full bg-white/10 p-2.5">
                                    <IconComponent className="h-5 w-5 text-blue-200" />
                                </div>
                                <Badge className="border-white/20 bg-white/10 font-mono text-white hover:bg-white/10">
                                    {draft.code || '—'}
                                </Badge>
                                <Badge className="bg-blue-600 text-white hover:bg-blue-600">
                                    {LEVEL_LABELS[draft.level]}
                                </Badge>
                                {draft.forms.map((form) => (
                                    <Badge
                                        key={form}
                                        variant="outline"
                                        className="border-white/30 text-blue-100"
                                    >
                                        {FORM_LABELS[form]} форма
                                    </Badge>
                                ))}
                            </div>
                            <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                                {draft.title || 'Назва спеціальності'}
                            </h1>
                            <p className="text-lg leading-relaxed text-blue-100">
                                {draft.excerpt || 'Короткий опис спеціальності…'}
                            </p>
                            <p className="text-sm text-blue-200">
                                Напрямок: {CATEGORY_LABELS[draft.category]}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Основний контент + сайдбар */}
                <div className="container mx-auto px-4 pb-16">
                    <div className="grid gap-8 lg:grid-cols-3">
                        <div className="space-y-8 pt-10 lg:col-span-2">
                            {/* Опис і навички */}
                            <div
                                onClick={() => openTab('content')}
                                title="Клікніть, щоб редагувати опис, навички та професії"
                                className="group relative cursor-pointer space-y-10 rounded-2xl border border-transparent p-3 -m-3 transition hover:border-blue-500/60 hover:bg-blue-500/[0.03]"
                            >
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                                    <Pencil className="h-3 w-3" />
                                    Редагувати опис, навички та карʼєру
                                </span>

                                <section className="space-y-4">
                                    <SectionHeading>Про програму</SectionHeading>
                                    {aboutParagraphs.length > 0 ? (
                                        aboutParagraphs.map((paragraph, i) => (
                                            <p key={i} className="leading-relaxed text-muted-foreground">
                                                {paragraph}
                                            </p>
                                        ))
                                    ) : (
                                        <p className="text-sm italic text-muted-foreground">
                                            Опис програми ще порожній — натисніть, щоб додати текст.
                                        </p>
                                    )}
                                </section>

                                <section className="space-y-4">
                                    <SectionHeading>Чого ви навчитеся</SectionHeading>
                                    {draft.whatYouLearn.length > 0 ? (
                                        <ul className="grid gap-3 sm:grid-cols-2">
                                            {draft.whatYouLearn.map((item, idx) => (
                                                <li
                                                    key={idx}
                                                    className="flex items-start gap-2.5 rounded-lg border bg-background p-3.5 text-sm leading-snug"
                                                >
                                                    <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-blue-600" />
                                                    {item}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-sm italic text-muted-foreground">
                                            Пункти «Чого ви навчитеся» не вказані.
                                        </p>
                                    )}
                                </section>

                                <section className="space-y-4">
                                    <SectionHeading>Ким ви зможете працювати</SectionHeading>
                                    {draft.careers.length > 0 ? (
                                        <ul className="space-y-2.5">
                                            {draft.careers.map((item, idx) => (
                                                <li key={idx} className="flex items-start gap-3 text-sm">
                                                    <div className="mt-px rounded-md bg-blue-100 p-1.5 dark:bg-blue-900">
                                                        <Briefcase className="h-3.5 w-3.5 text-blue-600 dark:text-blue-300" />
                                                    </div>
                                                    <span className="pt-1">{item}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-sm italic text-muted-foreground">
                                            Список професій не вказаний.
                                        </p>
                                    )}
                                </section>
                            </div>

                            {/* Вступ та фінансування */}
                            <section
                                onClick={() => openTab('admission')}
                                title="Клікніть, щоб редагувати умови вступу та фінансування"
                                className="group relative cursor-pointer space-y-4 rounded-2xl border border-transparent p-3 -m-3 transition hover:border-blue-500/60 hover:bg-blue-500/[0.03]"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <SectionHeading>Вступ та фінансування</SectionHeading>
                                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                                        <Pencil className="h-3 w-3" />
                                        Редагувати вступ
                                    </span>
                                </div>
                                <div className="space-y-4 rounded-xl border bg-background p-6">
                                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                                        {draft.funding.budget && (
                                            <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                                                <BadgeCheck className="h-4 w-4" />
                                                Бюджетні місця (державне замовлення)
                                            </div>
                                        )}
                                        {draft.funding.contract && (
                                            <div className="flex items-center gap-2 text-sm font-medium">
                                                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                                                Навчання за контрактом
                                            </div>
                                        )}
                                    </div>
                                    {draft.funding.note && (
                                        <p className="text-sm text-muted-foreground">
                                            {draft.funding.note}
                                        </p>
                                    )}
                                    {draft.admission && (
                                        <p className="text-sm text-muted-foreground">
                                            <span className="font-medium text-foreground">
                                                Умови вступу:{' '}
                                            </span>
                                            {draft.admission}
                                        </p>
                                    )}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="pointer-events-none"
                                    >
                                        <FileText className="mr-2 h-4 w-4" />
                                        Документи вступної кампанії
                                    </Button>
                                </div>
                            </section>
                        </div>

                        {/* Правий сайдбар */}
                        <aside className="pt-10 lg:col-span-1 lg:pt-0">
                            <div className="space-y-6 lg:sticky lg:top-24 lg:-mt-16">
                                <Card
                                    onClick={() => openTab('hero')}
                                    className="cursor-pointer border-blue-100 shadow-lg transition hover:ring-2 hover:ring-blue-500 dark:border-blue-900"
                                >
                                    <CardHeader>
                                        <CardTitle className="text-xl">
                                            Інформація про програму
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <InfoRow label="Код спеціальності">
                                            <span className="font-mono">{draft.code || '—'}</span>
                                        </InfoRow>
                                        <InfoRow label="Рівень освіти">
                                            <span className="flex items-center gap-1.5">
                                                <GraduationCap className="h-4 w-4 text-blue-600" />
                                                {LEVEL_LABELS[draft.level]}
                                            </span>
                                        </InfoRow>
                                        <InfoRow label="Форма навчання">
                                            <span className="flex flex-wrap gap-1.5">
                                                {draft.forms.map((form) => (
                                                    <Badge key={form} variant="secondary">
                                                        {FORM_LABELS[form]}
                                                    </Badge>
                                                ))}
                                            </span>
                                        </InfoRow>
                                        <InfoRow label="Термін навчання">
                                            <span className="flex items-start gap-1.5">
                                                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                                                {draft.duration || '—'}
                                            </span>
                                        </InfoRow>
                                        <InfoRow label="Фінансування">
                                            <span className="space-y-1.5">
                                                {draft.funding.budget && (
                                                    <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                                                        <BadgeCheck className="h-4 w-4 shrink-0" />
                                                        Бюджетні місця
                                                    </span>
                                                )}
                                                {draft.funding.contract && (
                                                    <span className="flex items-center gap-1.5">
                                                        <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                                                        Контракт
                                                    </span>
                                                )}
                                            </span>
                                        </InfoRow>

                                        <div className="pt-5">
                                            <Button
                                                type="button"
                                                className="pointer-events-none w-full bg-blue-600 dark:text-white"
                                                size="lg"
                                            >
                                                Подати заявку
                                            </Button>
                                        </div>

                                        <div className="mt-5 border-t pt-5">
                                            <p className="mb-2 text-sm text-muted-foreground">
                                                Потрібна консультація приймальної комісії?
                                            </p>
                                            <div className="space-y-2 text-sm">
                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-blue-600" />
                                                    067-296-71-75
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Mail className="h-4 w-4 text-blue-600" />
                                                    vstup.aviacollege@gmail.com
                                                </div>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </aside>
                    </div>
                </div>
            </div>

            {/* Бокова висувна панель редагування */}
            {drawerOpen && (
                <aside className="fixed top-14 right-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l border-slate-800 bg-slate-950 text-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
                        <div>
                            <div className="text-[11px] font-bold tracking-wider text-sky-400 uppercase">
                                Редагування спеціальності
                            </div>
                            <h3 className="max-w-[290px] truncate text-sm font-bold text-white">
                                {draft.title || 'Без назви'}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => setDrawerOpen(false)}
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                            title="Згорнути панель"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* Вкладки */}
                    <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-900/50 text-xs font-semibold">
                        {(
                            [
                                { id: 'hero', label: 'Головне' },
                                { id: 'content', label: 'Опис і навички' },
                                { id: 'admission', label: 'Вступ' },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`cursor-pointer border-b-2 px-3 py-2.5 transition ${
                                    activeTab === tab.id
                                        ? 'border-blue-500 bg-slate-900 text-white'
                                        : 'border-transparent text-slate-400 hover:text-slate-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {errorMsg && (
                        <div className="mx-5 mt-3 rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200">
                            {errorMsg}
                        </div>
                    )}

                    {/* Тіло вкладок */}
                    <div className="flex-1 space-y-4 overflow-y-auto p-5">
                        {activeTab === 'hero' && (
                            <>
                                <div>
                                    <label className={labelCls}>Назва спеціальності</label>
                                    <input
                                        type="text"
                                        value={draft.title}
                                        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelCls}>Код спеціальності</label>
                                        <input
                                            type="text"
                                            value={draft.code}
                                            onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                                            placeholder="123"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Рівень освіти</label>
                                        <select
                                            value={draft.level}
                                            onChange={(e) =>
                                                setDraft({ ...draft, level: e.target.value as CourseLevel })
                                            }
                                            className={inputCls}
                                        >
                                            <option value="fmb">{LEVEL_LABELS.fmb}</option>
                                            <option value="bachelor">{LEVEL_LABELS.bachelor}</option>
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className={labelCls}>Напрямок</label>
                                    <select
                                        value={draft.category}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                category: e.target.value as CourseCategory,
                                            })
                                        }
                                        className={inputCls}
                                    >
                                        {CATEGORIES.map((c) => (
                                            <option key={c} value={c}>
                                                {CATEGORY_LABELS[c]}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className={labelCls}>Форми навчання</label>
                                    <div className="flex flex-wrap gap-4 pt-1">
                                        {(['fulltime', 'parttime'] as CourseForm[]).map((f) => (
                                            <label
                                                key={f}
                                                className="flex cursor-pointer items-center gap-2 text-xs text-slate-200"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={draft.forms.includes(f)}
                                                    onChange={() => toggleForm(f)}
                                                    className="h-4 w-4 rounded accent-blue-600"
                                                />
                                                <span>{FORM_LABELS[f]}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className={labelCls}>Короткий опис (у шапці)</label>
                                    <textarea
                                        rows={3}
                                        value={draft.excerpt}
                                        onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Термін навчання</label>
                                    <input
                                        type="text"
                                        value={draft.duration}
                                        onChange={(e) => setDraft({ ...draft, duration: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Slug (URL сторінки)</label>
                                    <input
                                        type="text"
                                        value={draft.slug}
                                        onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                                        className={`${inputCls} font-mono text-xs`}
                                    />
                                </div>
                            </>
                        )}

                        {activeTab === 'content' && (
                            <>
                                <div>
                                    <label className={labelCls}>
                                        Про програму (порожній рядок розділяє абзаци)
                                    </label>
                                    <textarea
                                        rows={6}
                                        value={draft.about}
                                        onChange={(e) => setDraft({ ...draft, about: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>

                                <div className="space-y-2 border-t border-slate-800 pt-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-slate-300">
                                            Чого ви навчитеся ({draft.whatYouLearn.length})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDraft({
                                                    ...draft,
                                                    whatYouLearn: [...draft.whatYouLearn, ''],
                                                })
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-1 text-xs text-sky-300 hover:bg-slate-700"
                                        >
                                            <Plus className="h-3.5 w-3.5" /> Додати пункт
                                        </button>
                                    </div>
                                    {draft.whatYouLearn.map((item, idx) => (
                                        <div key={idx} className="flex gap-2">
                                            <input
                                                type="text"
                                                value={item}
                                                onChange={(e) => {
                                                    const next = [...draft.whatYouLearn]
                                                    next[idx] = e.target.value
                                                    setDraft({ ...draft, whatYouLearn: next })
                                                }}
                                                placeholder="Навичка або технологія..."
                                                className={`${inputCls} flex-1 py-1.5 text-xs`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setDraft({
                                                        ...draft,
                                                        whatYouLearn: draft.whatYouLearn.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    })
                                                }
                                                className="cursor-pointer rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-2 border-t border-slate-800 pt-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-slate-300">
                                            Ким ви зможете працювати ({draft.careers.length})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDraft({
                                                    ...draft,
                                                    careers: [...draft.careers, ''],
                                                })
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-1 text-xs text-sky-300 hover:bg-slate-700"
                                        >
                                            <Plus className="h-3.5 w-3.5" /> Додати професію
                                        </button>
                                    </div>
                                    {draft.careers.map((item, idx) => (
                                        <div key={idx} className="flex gap-2">
                                            <input
                                                type="text"
                                                value={item}
                                                onChange={(e) => {
                                                    const next = [...draft.careers]
                                                    next[idx] = e.target.value
                                                    setDraft({ ...draft, careers: next })
                                                }}
                                                placeholder="Посада або професія..."
                                                className={`${inputCls} flex-1 py-1.5 text-xs`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setDraft({
                                                        ...draft,
                                                        careers: draft.careers.filter((_, i) => i !== idx),
                                                    })
                                                }
                                                className="cursor-pointer rounded-lg p-2 text-red-400 hover:bg-red-950/50"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {activeTab === 'admission' && (
                            <>
                                <div className="space-y-2">
                                    <label className={labelCls}>Фінансування</label>
                                    <div className="flex flex-wrap gap-4">
                                        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                                            <input
                                                type="checkbox"
                                                checked={draft.funding.budget}
                                                onChange={(e) =>
                                                    setDraft({
                                                        ...draft,
                                                        funding: {
                                                            ...draft.funding,
                                                            budget: e.target.checked,
                                                        },
                                                    })
                                                }
                                                className="h-4 w-4 rounded accent-blue-600"
                                            />
                                            <span>Бюджетні місця</span>
                                        </label>
                                        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                                            <input
                                                type="checkbox"
                                                checked={draft.funding.contract}
                                                onChange={(e) =>
                                                    setDraft({
                                                        ...draft,
                                                        funding: {
                                                            ...draft.funding,
                                                            contract: e.target.checked,
                                                        },
                                                    })
                                                }
                                                className="h-4 w-4 rounded accent-blue-600"
                                            />
                                            <span>Контракт</span>
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <label className={labelCls}>Примітка щодо фінансування</label>
                                    <textarea
                                        rows={3}
                                        value={draft.funding.note}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                funding: {
                                                    ...draft.funding,
                                                    note: e.target.value,
                                                },
                                            })
                                        }
                                        className={inputCls}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Умови вступу</label>
                                    <textarea
                                        rows={4}
                                        value={draft.admission}
                                        onChange={(e) =>
                                            setDraft({ ...draft, admission: e.target.value })
                                        }
                                        className={inputCls}
                                    />
                                </div>
                            </>
                        )}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
                        <span className="text-[11px] text-slate-400">
                            Клікніть по секції сторінки для швидкого переходу
                        </span>
                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleSave}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
                        >
                            <Save className="h-3.5 w-3.5" />
                            <span>{saving ? 'Збереження...' : 'Зберегти'}</span>
                        </button>
                    </div>
                </aside>
            )}
        </div>
    )
}
