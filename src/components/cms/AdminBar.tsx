'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
    ChevronDown,
    Download,
    Eye,
    FilePlus2,
    FolderKanban,
    LayoutTemplate,
    Loader2,
    MenuSquare,
    PanelBottom,
    Pencil,
    Settings,
    Trash2,
    Wand2,
    X,
} from 'lucide-react'

import { normalizePageSlug, pageSlugToHref } from '@/lib/page-slug'

const HeaderMenuEditor = dynamic(
    () => import('./HeaderMenuEditor').then((m) => m.HeaderMenuEditor),
    { ssr: false },
)
const FooterEditorModal = dynamic(
    () => import('./FooterEditorModal').then((m) => m.FooterEditorModal),
    { ssr: false },
)

// Якщо відвідувач не авторизований як адмін — не спамимо /api/page-builder/status
// при кожному кліку по навігації або перемиканні вкладки.
let cachedUnauthSession = false

type StatusResponse = {
    authenticated: boolean
    hasAnyUsers?: boolean
    isDev?: boolean
    user?: { id: number | string; email: string; name?: string }
    slug?: string
    canonicalHref?: string
    cmsPage?: {
        id: number | string
        title: string
        slug: string
        status: 'draft' | 'published'
        isPublished: boolean
        editUrl: string
    } | null
    relatedCollection?: { label: string; href: string } | null
}

const CYR_TO_LAT: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z',
    и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
    р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
    ь: '', ю: 'yu', я: 'ya', ы: 'y', э: 'e', ё: 'yo', ъ: '',
}

function transliterateSlug(text: string): string {
    const lower = text.toLowerCase().trim()
    let out = ''
    for (const ch of lower) {
        out += ch in CYR_TO_LAT ? CYR_TO_LAT[ch] : ch
    }
    return normalizePageSlug(out)
}

const SECTION_PREFIXES = [
    { label: 'Корінь (/)', prefix: '' },
    { label: 'Вступникам', prefix: 'entrants/' },
    { label: 'Студентам', prefix: 'students/' },
    { label: 'Part-147', prefix: 'part-147/' },
    { label: 'Викладачам', prefix: 'teachers/' },
]

export function AdminBar() {
    const pathname = usePathname() || '/'
    const searchParams = useSearchParams()
    const router = useRouter()
    const isPreview = searchParams.get('preview') === 'true'
    const isVisualEdit = searchParams.get('edit') === 'true'

    const [inIframe, setInIframe] = useState(false)
    const [status, setStatus] = useState<StatusResponse | null>(null)
    const [minimized, setMinimized] = useState(false)

    // Модалка створення нової сторінки
    const [createOpen, setCreateOpen] = useState(false)
    const [menuOpen, setMenuOpen] = useState(false)
    const [footerOpen, setFooterOpen] = useState(false)
    const [newTitle, setNewTitle] = useState('')
    const [newSlug, setNewSlug] = useState('')
    const [slugTouched, setSlugTouched] = useState(false)
    const [template, setTemplate] = useState<'landing' | 'standard' | 'blank' | 'documents'>('landing')
    const [addToNav, setAddToNav] = useState(false)
    const [publishNow, setPublishNow] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [adopting, setAdopting] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [importingCourses, setImportingCourses] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    useEffect(() => {
        if (typeof window !== 'undefined' && window.self !== window.top) {
            setInIframe(true)
        }
    }, [])

    const fetchStatus = useCallback(async () => {
        if (inIframe) return
        if (cachedUnauthSession && !pathname.startsWith('/admin')) return
        try {
            const res = await fetch(`/api/page-builder/status?path=${encodeURIComponent(pathname)}`, {
                credentials: 'include',
                cache: 'no-store',
            })
            if (!res.ok) return
            const json = (await res.json()) as StatusResponse
            cachedUnauthSession = !json.authenticated
            setStatus(json)
        } catch {
            // Ігноруємо помилки мережі
        }
    }, [pathname, inIframe])

    useEffect(() => {
        fetchStatus()
    }, [fetchStatus, isPreview])

    useEffect(() => {
        if (!status?.authenticated) return
        const onFocus = () => {
            fetchStatus()
        }
        const onVisibility = () => {
            if (document.visibilityState === 'visible') fetchStatus()
        }
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            window.removeEventListener('focus', onFocus)
            document.removeEventListener('visibilitychange', onVisibility)
        }
    }, [fetchStatus, status?.authenticated])

    if (inIframe || isVisualEdit || !status || !status.authenticated) return null

    if (minimized) {
        return (
            <button
                type="button"
                data-admin-bar="true"
                onClick={() => setMinimized(false)}
                className="fixed right-4 bottom-4 z-50 inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-950/90 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md transition hover:border-sky-500/60 hover:bg-slate-900"
                title="Розгорнути панель конструктора"
            >
                <LayoutTemplate className="h-4 w-4 text-sky-400" />
                <span>Конструктор</span>
            </button>
        )
    }

    const handleTitleChange = (val: string) => {
        setNewTitle(val)
        if (!slugTouched) {
            setNewSlug(transliterateSlug(val))
        }
    }

    const applyPrefix = (prefix: string) => {
        setSlugTouched(true)
        const base = (newSlug || transliterateSlug(newTitle) || 'nova-storinka')
            .split('/')
            .pop() || 'nova-storinka'
        setNewSlug(normalizePageSlug(`${prefix}${base}`))
    }

    const handleCreatePage = async (afterAction: 'view' | 'edit') => {
        setErrorMsg(null)
        if (!newTitle.trim()) {
            setErrorMsg('Введіть заголовок сторінки')
            return
        }
        setSubmitting(true)
        try {
            const res = await fetch('/api/page-builder/quick-create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    mode: 'create',
                    title: newTitle.trim(),
                    slug: newSlug.trim() || transliterateSlug(newTitle),
                    template,
                    publishNow,
                    addToNav,
                }),
            })
            const data = (await res.json()) as {
                error?: string
                href?: string
                editUrl?: string
                visualEditUrl?: string
                existingEditUrl?: string
            }
            if (!res.ok) {
                setErrorMsg(data.error || 'Не вдалося створити сторінку')
                setSubmitting(false)
                return
            }

            setCreateOpen(false)
            setNewTitle('')
            setNewSlug('')
            setSlugTouched(false)
            setAddToNav(false)

            if (afterAction === 'edit' && (data.visualEditUrl || data.editUrl)) {
                window.location.href = data.visualEditUrl || data.editUrl || '/'
            } else if (data.href) {
                const target = publishNow ? data.href : `${data.href}?preview=true`
                router.push(target)
                router.refresh()
            }
        } catch {
            setErrorMsg('Помилка з’єднання із сервером')
        } finally {
            setSubmitting(false)
        }
    }

    const handleImportShortCourses = async () => {
        const ok = window.confirm(
            'Імпортувати всі короткострокові курси з http://kk.nau.edu.ua/ на цю сторінку?\n\nВаш поточний пункт «BUSINESS ENGLISH» збережеться без змін.',
        )
        if (!ok) return
        setImportingCourses(true)
        try {
            const res = await fetch('/api/page-builder/import-short-courses', {
                method: 'POST',
                credentials: 'include',
            })
            const data = (await res.json()) as {
                ok?: boolean
                totalFound?: number
                importedCount?: number
                skippedCount?: number
                errors?: string[]
                error?: string
            }
            if (!res.ok || !data.ok) {
                window.alert(data.error || 'Не вдалося імпортувати курси')
                return
            }
            const errNote =
                data.errors && data.errors.length > 0
                    ? `\nПомилки (${data.errors.length}): ${data.errors.slice(0, 3).join('; ')}`
                    : ''
            window.alert(
                `Готово!\nЗнайдено в меню kk.nau.edu.ua: ${data.totalFound ?? 0}\nСтворено нових сторінок курсів: ${data.importedCount ?? 0}\nПропущено (вже є): ${data.skippedCount ?? 0}${errNote}`,
            )
            window.location.reload()
        } catch {
            window.alert('Помилка з’єднання із сервером')
        } finally {
            setImportingCourses(false)
        }
    }

    const handleDeletePage = async () => {
        if (!status?.cmsPage || status.cmsPage.slug === 'home') return
        const ok = window.confirm(
            `Видалити сторінку «${status.cmsPage.title}» (${pathname})?\n\nЦю дію неможливо скасувати.`,
        )
        if (!ok) return
        setDeleting(true)
        try {
            const res = await fetch(
                `/api/page-builder/page?id=${encodeURIComponent(String(status.cmsPage.id))}`,
                {
                    method: 'DELETE',
                    credentials: 'include',
                },
            )
            const data = (await res.json()) as {
                ok?: boolean
                redirectHref?: string
                error?: string
            }
            if (!res.ok || !data.ok) {
                window.alert(data.error || 'Не вдалося видалити сторінку')
                return
            }
            window.location.href = data.redirectHref || '/'
        } catch {
            window.alert('Помилка з’єднання із сервером')
        } finally {
            setDeleting(false)
        }
    }

    const handleAdoptStaticPage = async () => {
        setAdopting(true)
        try {
            const mainEl = document.querySelector('main')
            const clone = mainEl ? (mainEl.cloneNode(true) as HTMLElement) : null
            if (clone) {
                clone.querySelectorAll('[data-admin-bar], footer').forEach((n) => n.remove())
            }
            const h1Text = document.querySelector('main h1')?.textContent?.trim()
            const res = await fetch('/api/page-builder/quick-create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    mode: 'adopt',
                    path: pathname,
                    title: h1Text || document.title,
                    htmlSnippet: clone?.innerHTML || '',
                    publishNow: false,
                }),
            })
            const data = (await res.json()) as { editUrl?: string; visualEditUrl?: string; error?: string }
            if (res.ok && (data.visualEditUrl || data.editUrl)) {
                window.location.href = data.visualEditUrl || data.editUrl || '/'
                return
            }
            alert(data.error || 'Не вдалося перевести сторінку в конструктор')
        } catch {
            alert('Помилка з’єднання із сервером')
        } finally {
            setAdopting(false)
        }
    }

    const togglePreview = () => {
        const nextUrl = isPreview ? pathname : `${pathname}?preview=true`
        router.push(nextUrl)
        router.refresh()
    }

    const cmsPage = status.cmsPage
    const previewHref = pageSlugToHref(newSlug || transliterateSlug(newTitle) || 'nova-storinka')
    const isCoursesPage = pathname === '/courses' || pathname.startsWith('/courses/')
    const isNewsPage = pathname === '/news' || pathname.startsWith('/news/')
    const isDocumentsPage = pathname === '/documents' || pathname.startsWith('/documents/')
    const courseSlug = pathname.startsWith('/courses/')
        ? pathname.slice('/courses/'.length).split('/')[0]
        : ''
    const coursesEditHref = courseSlug
        ? `/courses/${encodeURIComponent(courseSlug)}?edit=true`
        : '/courses?edit=true'

    return (
        <>
            <div
                data-admin-bar="true"
                className="fixed inset-x-0 bottom-4 z-50 mx-auto flex max-w-[95vw] justify-center pointer-events-none"
            >
                <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/92 px-3.5 py-2 text-xs text-slate-100 shadow-2xl backdrop-blur-md sm:gap-2.5 sm:px-4">
                    {/* Індикатор поточної сторінки */}
                    <div className="flex items-center gap-2 border-r border-slate-800 pr-2.5">
                        <span
                            className={`h-2 w-2 rounded-full ${
                                isCoursesPage || isNewsPage || isDocumentsPage
                                    ? 'bg-emerald-400'
                                    : cmsPage
                                      ? cmsPage.status === 'draft' || !cmsPage.isPublished
                                          ? 'bg-amber-400'
                                          : 'bg-emerald-400'
                                      : 'bg-slate-400'
                            }`}
                        />
                        <span className="font-semibold text-white">
                            {isCoursesPage
                                ? 'Курси'
                                : isNewsPage
                                  ? 'Новини'
                                  : isDocumentsPage
                                    ? 'Документи'
                                    : cmsPage
                                      ? cmsPage.isPublished
                                          ? 'CMS'
                                          : 'Чернетка CMS'
                                      : 'Статична'}
                        </span>
                        <span className="hidden max-w-[160px] truncate text-slate-400 md:inline">
                            {pathname}
                        </span>
                    </div>

                    {/* Основна дія для поточної сторінки */}
                    {isCoursesPage ? (
                        <button
                            type="button"
                            onClick={() => {
                                window.location.href = coursesEditHref
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 font-semibold text-white transition hover:bg-blue-500"
                        >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{courseSlug ? 'Редагувати програму' : 'Редагувати курси'}</span>
                        </button>
                    ) : isNewsPage ? (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    window.location.href = `${pathname}?edit=true`
                                }}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 font-semibold text-white transition hover:bg-blue-500"
                            >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>
                                    {pathname === '/news' ? 'Редагувати новини' : 'Редагувати новину'}
                                </span>
                            </button>
                            <a
                                href={(() => {
                                    const m = pathname.match(/^\/news\/(\d+)$/)
                                    return m ? `/admin/collections/news/${m[1]}` : '/admin/collections/news'
                                })()}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-medium text-slate-300 transition hover:bg-slate-800"
                                title="Відкрити в PayloadCMS"
                            >
                                <span>Payload</span>
                            </a>
                        </>
                    ) : isDocumentsPage ? (
                        <a
                            href="/admin/collections/documents"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 font-semibold text-white transition hover:bg-blue-500"
                        >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Керувати документами</span>
                        </a>
                    ) : cmsPage ? (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    window.location.href = `${pathname}?edit=true`
                                }}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 font-semibold text-white transition hover:bg-blue-500"
                            >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Редагувати на сторінці</span>
                            </button>

                            <a
                                href={cmsPage.editUrl}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-medium text-slate-300 transition hover:bg-slate-800"
                                title="Відкрити цю сторінку в PayloadCMS"
                            >
                                <span>Payload</span>
                            </a>

                            {cmsPage.slug === 'korotkostrokovi-kursi' && (
                                <button
                                    type="button"
                                    disabled={importingCourses}
                                    onClick={handleImportShortCourses}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-600/20 px-3 py-1.5 font-semibold text-emerald-200 transition hover:bg-emerald-600 hover:text-white disabled:opacity-50"
                                    title="Автоматично перетягнути всі курси зі вкладки «Короткострокові курси» сайту kk.nau.edu.ua"
                                >
                                    {importingCourses ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Download className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                        {importingCourses ? 'Імпорт...' : 'Імпорт з kk.nau.edu.ua'}
                                    </span>
                                </button>
                            )}

                            {cmsPage.slug !== 'home' && (
                                <button
                                    type="button"
                                    disabled={deleting}
                                    onClick={handleDeletePage}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 font-medium text-red-200 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                                    title="Видалити цю сторінку з CMS"
                                >
                                    {deleting ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                    <span className="hidden sm:inline">Видалити</span>
                                </button>
                            )}

                            {(!cmsPage.isPublished || cmsPage.status === 'draft' || isPreview) && (
                                <button
                                    type="button"
                                    onClick={togglePreview}
                                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-medium transition ${
                                        isPreview
                                            ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                                    }`}
                                >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>{isPreview ? 'Режим чернетки' : 'Прев’ю чернетки'}</span>
                                </button>
                            )}
                        </>
                    ) : (
                        <button
                            type="button"
                            disabled={adopting}
                            onClick={handleAdoptStaticPage}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                            title="Імпортує вміст цієї сторінки в конструктор і відкриває візуальний редактор"
                        >
                            {adopting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Wand2 className="h-3.5 w-3.5" />
                            )}
                            <span>Редагувати на сторінці</span>
                        </button>
                    )}

                    {/* Швидке створення нової сторінки прямо із сайту */}
                    <button
                        type="button"
                        onClick={() => {
                            setErrorMsg(null)
                            setCreateOpen(true)
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                    >
                        <FilePlus2 className="h-3.5 w-3.5" />
                        <span>+ Нова сторінка</span>
                    </button>

                    {/* Контекстна колекція (Новини / Курси / Документи / Списки) */}
                    {status.relatedCollection && (
                        <a
                            href={status.relatedCollection.href}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800"
                        >
                            <FolderKanban className="h-3.5 w-3.5 text-sky-400" />
                            <span>{status.relatedCollection.label}</span>
                        </a>
                    )}

                    {/* Меню та адмінка */}
                    <button
                        type="button"
                        onClick={() => setMenuOpen(true)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800"
                        title="Змінити порядок і пункти меню в хедері"
                    >
                        <MenuSquare className="h-3.5 w-3.5 text-sky-400" />
                        <span className="hidden sm:inline">Меню хедера</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setFooterOpen(true)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800"
                        title="Редагувати футер (підвал сайту)"
                    >
                        <PanelBottom className="h-3.5 w-3.5 text-sky-400" />
                        <span className="hidden sm:inline">Футер</span>
                    </button>

                    <a
                        href="/admin"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800"
                        title="Відкрити панель керування PayloadCMS"
                    >
                        <Settings className="h-3.5 w-3.5 text-slate-400" />
                        <span className="hidden sm:inline">Адмінка</span>
                    </a>

                    <button
                        type="button"
                        onClick={() => setMinimized(true)}
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                        title="Згорнути панель"
                    >
                        <ChevronDown className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {/* Модальне вікно швидкого створення сторінки на льоту */}
            {createOpen && (
                <div
                    data-admin-bar="true"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !submitting) setCreateOpen(false)
                    }}
                >
                    <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-950 p-6 text-slate-100 shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                            <div className="flex items-center gap-2.5">
                                <div className="rounded-xl bg-blue-600/20 p-2 text-blue-400">
                                    <FilePlus2 className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-white">Нова сторінка сайту</h3>
                                    <p className="text-xs text-slate-400">
                                        Створіть сторінку за будь-якою адресою та редагуйте її з блоків
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreateOpen(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="mt-5 space-y-4">
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                    Заголовок сторінки *
                                </label>
                                <input
                                    type="text"
                                    value={newTitle}
                                    onChange={(e) => handleTitleChange(e.target.value)}
                                    placeholder="Напр. День відкритих дверей 2027"
                                    autoFocus
                                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                    URL-адреса (можна вкладену, напр. students/open-day)
                                </label>
                                <input
                                    type="text"
                                    value={newSlug}
                                    onChange={(e) => {
                                        setSlugTouched(true)
                                        setNewSlug(e.target.value)
                                    }}
                                    placeholder="den-vidkrytykh-dverei"
                                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono text-sm text-sky-300 placeholder-slate-500 outline-none focus:border-blue-500"
                                />
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {SECTION_PREFIXES.map((sp) => (
                                        <button
                                            key={sp.label}
                                            type="button"
                                            onClick={() => applyPrefix(sp.prefix)}
                                            className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-slate-600 hover:text-white"
                                        >
                                            {sp.label}
                                        </button>
                                    ))}
                                </div>
                                <p className="mt-1.5 text-xs text-slate-400">
                                    Адреса на сайті: <span className="font-mono text-emerald-400">{previewHref}</span>
                                </p>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                    Стартовий шаблон блоків
                                </label>
                                <select
                                    value={template}
                                    onChange={(e) =>
                                        setTemplate(e.target.value as 'landing' | 'standard' | 'blank' | 'documents')
                                    }
                                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                                >
                                    <option value="documents">Сторінка з документами (папки + перегляд, як «Вступ 2025»)</option>
                                    <option value="landing">Лендінг на всю ширину (Героблок + Картки + CTA)</option>
                                    <option value="standard">Стандартна сторінка (Заголовок + Текст + Інфо-банер)</option>
                                    <option value="blank">Порожня сторінка (додати блоки вручну)</option>
                                </select>
                            </div>

                            <div className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
                                <label className="flex cursor-pointer items-center gap-2.5">
                                    <input
                                        type="checkbox"
                                        checked={publishNow}
                                        onChange={(e) => setPublishNow(e.target.checked)}
                                        className="h-4 w-4 rounded accent-blue-600"
                                    />
                                    <span>Одразу опублікувати сторінку на сайті</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-2.5">
                                    <input
                                        type="checkbox"
                                        checked={addToNav}
                                        onChange={(e) => setAddToNav(e.target.checked)}
                                        className="h-4 w-4 rounded accent-blue-600"
                                    />
                                    <span>Додати посилання на цю сторінку в головне меню (хедер)</span>
                                </label>
                            </div>

                            {errorMsg && (
                                <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                                    {errorMsg}
                                </div>
                            )}
                        </div>

                        <div className="mt-6 flex flex-col-reverse justify-end gap-2.5 border-t border-slate-800 pt-4 sm:flex-row">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleCreatePage('view')}
                                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
                            >
                                Створити і відкрити на сайті
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleCreatePage('edit')}
                                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                            >
                                {submitting ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Pencil className="h-4 w-4" />
                                )}
                                Створити і редагувати блоки
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <HeaderMenuEditor open={menuOpen} onClose={() => setMenuOpen(false)} />
            <FooterEditorModal open={footerOpen} onClose={() => setFooterOpen(false)} />
        </>
    )
}
