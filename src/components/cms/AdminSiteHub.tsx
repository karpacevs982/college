import React from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { AdminLogoutButton } from './AdminLogoutButton'

type StaticRouteEntry = {
    slug: string
    href: string
    label: string
}

const SITE_SECTIONS: Array<{ group: string; pages: StaticRouteEntry[] }> = [
    {
        group: 'Основні сторінки',
        pages: [
            { slug: 'home', href: '/', label: 'Головна сторінка (/)' },
            { slug: 'about-us', href: '/about-us', label: 'Про коледж' },
            { slug: 'contacts', href: '/contacts', label: 'Контакти' },
            { slug: 'admitions', href: '/admitions', label: 'Підготовчі курси 2026' },
        ],
    },
    {
        group: 'Вступникам (/entrants)',
        pages: [
            { slug: 'entrants', href: '/entrants', label: 'Вступникам (головна розділу)' },
            { slug: 'entrants/admission-commission', href: '/entrants/admission-commission', label: 'Приймальна комісія' },
            { slug: 'entrants/entrance-2025', href: '/entrants/entrance-2025', label: 'Вступна кампанія' },
            { slug: 'entrants/information-booklet', href: '/entrants/information-booklet', label: 'Інформаційний буклет' },
            { slug: 'entrants/preparatory-courses', href: '/entrants/preparatory-courses', label: 'Підготовчі курси (розділ вступників)' },
        ],
    },
    {
        group: 'Здобувачам освіти (/students)',
        pages: [
            { slug: 'students', href: '/students', label: 'Здобувачам освіти (головна розділу)' },
            { slug: 'students/schedule', href: '/students/schedule', label: 'Розклад занять' },
            { slug: 'students/educational-process', href: '/students/educational-process', label: 'Графік освітнього процесу' },
            { slug: 'students/exams', href: '/students/exams', label: 'Екзаменаційні сесії' },
            { slug: 'students/consultations', href: '/students/consultations', label: 'Консультації' },
            { slug: 'students/elective-courses', href: '/students/elective-courses', label: 'Вибіркові дисципліни' },
            { slug: 'students/practical-training', href: '/students/practical-training', label: 'Практична підготовка' },
            { slug: 'students/scholarship-rating', href: '/students/scholarship-rating', label: 'Стипендіальний рейтинг' },
            { slug: 'students/social-scholarships', href: '/students/social-scholarships', label: 'Соціальні стипендії' },
            { slug: 'students/tuition-fees', href: '/students/tuition-fees', label: 'Розмір плати за навчання' },
            { slug: 'students/payment-details', href: '/students/payment-details', label: 'Реквізити для оплати' },
            { slug: 'students/contracts', href: '/students/contracts', label: 'Договори' },
            { slug: 'students/self-governance', href: '/students/self-governance', label: 'Студентське самоврядування' },
            { slug: 'students/science', href: '/students/science', label: 'Наукова робота студентів' },
            { slug: 'students/code-of-conduct', href: '/students/code-of-conduct', label: 'Кодекс честі' },
            { slug: 'students/anti-bullying', href: '/students/anti-bullying', label: 'Протидія булінгу' },
            { slug: 'students/useful-links', href: '/students/useful-links', label: 'Корисні посилання' },
        ],
    },
    {
        group: 'Організація PART-147 (/part-147)',
        pages: [
            { slug: 'part-147', href: '/part-147', label: 'PART-147 (головна розділу)' },
            { slug: 'part-147/about', href: '/part-147/about', label: 'Про організацію PART-147' },
            { slug: 'part-147/certification', href: '/part-147/certification', label: 'Сертифікація' },
            { slug: 'part-147/requirements', href: '/part-147/requirements', label: 'Вимоги до вступників' },
            { slug: 'part-147/staff', href: '/part-147/staff', label: 'Керівний та інструкторський склад' },
            { slug: 'part-147/accommodation', href: '/part-147/accommodation', label: 'Проживання та побут' },
            { slug: 'part-147/contacts', href: '/part-147/contacts', label: 'Контакти PART-147' },
        ],
    },
    {
        group: 'Викладачам (/teachers)',
        pages: [
            { slug: 'teachers', href: '/teachers', label: 'Викладачам (головна розділу)' },
            { slug: 'teachers/online-npp', href: '/teachers/online-npp', label: 'Онлайн НПП' },
            { slug: 'teachers/attestation/general-info', href: '/teachers/attestation/general-info', label: 'Атестація — Загальна інформація' },
            { slug: 'teachers/attestation/qualification-requirements', href: '/teachers/attestation/qualification-requirements', label: 'Атестація — Кваліфікаційні вимоги' },
            { slug: 'teachers/attestation/mon', href: '/teachers/attestation/mon', label: 'Атестація — Нормативні документи МОН' },
            { slug: 'teachers/attestation/orders', href: '/teachers/attestation/orders', label: 'Атестація — Накази' },
            { slug: 'teachers/attestation/email', href: '/teachers/attestation/email', label: 'Атестація — Електронна пошта комісії' },
        ],
    },
]

export async function AdminSiteHub() {
    const payload = await getPayload({ config })
    const res = await payload.find({
        collection: 'articles',
        limit: 500,
        depth: 0,
        draft: true,
    })

    const cmsMap = new Map<string, { id: number | string; title: string; status: string }>()
    for (const doc of res.docs as Array<{ id: number | string; slug?: string; title?: string; _status?: string }>) {
        if (doc.slug) {
            cmsMap.set(doc.slug, {
                id: doc.id,
                title: doc.title ?? doc.slug,
                status: doc._status ?? 'published',
            })
        }
    }

    return (
        <div
            style={{
                marginBottom: '28px',
                padding: '20px 24px',
                borderRadius: '12px',
                border: '1px solid var(--theme-elevation-150)',
                background: 'var(--theme-elevation-50)',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    marginBottom: '16px',
                }}
            >
                <div>
                    <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>
                        Конструктор усіх сторінок сайту
                    </h2>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', opacity: 0.8 }}>
                        Зелені сторінки вже в конструкторі — натисніть «Редагувати». Інші сторінки відкрийте на сайті та натисніть «Перевести в конструктор» на нижній панелі.
                    </p>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <a
                        href="/"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            background: '#2563eb',
                            color: '#fff',
                            fontWeight: 600,
                            fontSize: '13px',
                            textDecoration: 'none',
                        }}
                    >
                        🌐 Перейти на сайт (нижня панель)
                    </a>
                    <a
                        href="/admin/collections/articles/create"
                        style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            background: '#059669',
                            color: '#fff',
                            fontWeight: 600,
                            fontSize: '13px',
                            textDecoration: 'none',
                        }}
                    >
                        + Створити нову сторінку
                    </a>
                    <a
                        href="/admin/globals/navigation"
                        style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            border: '1px solid var(--theme-elevation-250)',
                            color: 'var(--theme-text)',
                            fontWeight: 600,
                            fontSize: '13px',
                            textDecoration: 'none',
                        }}
                    >
                        ☰ Меню сайту
                    </a>
                    <AdminLogoutButton />
                </div>
            </div>

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '14px',
                }}
            >
                {SITE_SECTIONS.map((sec) => (
                    <div
                        key={sec.group}
                        style={{
                            padding: '14px',
                            borderRadius: '10px',
                            border: '1px solid var(--theme-elevation-150)',
                            background: 'var(--theme-bg)',
                        }}
                    >
                        <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>
                            {sec.group}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {sec.pages.map((p) => {
                                const cms = cmsMap.get(p.slug)
                                return (
                                    <div
                                        key={p.slug}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: '8px',
                                            fontSize: '12px',
                                            padding: '5px 8px',
                                            borderRadius: '6px',
                                            background: 'var(--theme-elevation-50)',
                                        }}
                                    >
                                        <span
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                            title={p.href}
                                        >
                                            <span
                                                style={{
                                                    width: '7px',
                                                    height: '7px',
                                                    borderRadius: '50%',
                                                    flexShrink: 0,
                                                    background: cms
                                                        ? cms.status === 'draft'
                                                            ? '#f59e0b'
                                                            : '#10b981'
                                                        : '#64748b',
                                                }}
                                            />
                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {p.label}
                                            </span>
                                        </span>
                                        <span style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                                            {cms ? (
                                                <a
                                                    href={`/admin/collections/articles/${cms.id}`}
                                                    style={{
                                                        padding: '3px 8px',
                                                        borderRadius: '5px',
                                                        background: '#2563eb',
                                                        color: '#fff',
                                                        textDecoration: 'none',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    Редагувати
                                                </a>
                                            ) : (
                                                <a
                                                    href={p.href}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{
                                                        padding: '3px 8px',
                                                        borderRadius: '5px',
                                                        border: '1px solid var(--theme-elevation-250)',
                                                        color: 'var(--theme-text)',
                                                        textDecoration: 'none',
                                                    }}
                                                    title="Відкрити сторінку на сайті та натиснути «Перевести в конструктор» внизу"
                                                >
                                                    На сайті ↗
                                                </a>
                                            )}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default AdminSiteHub
