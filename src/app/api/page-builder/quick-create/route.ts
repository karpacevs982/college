import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import * as cheerio from 'cheerio'

import { normalizePageSlug, pageSlugToHref, pathnameToPageSlug } from '@/lib/page-slug'
import { invalidateServerCache } from '@/lib/server-cache'
import { instructorsData, instructorsHeaders } from '@/lib/part-147/instructors'
import { subjectsData, subjectsNotes } from '@/lib/part-147/subjects'

export const dynamic = 'force-dynamic'

function lexicalParagraphs(texts: string[]) {
    const cleaned = texts.map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean)
    const lines = cleaned.length > 0 ? cleaned : ['Введіть текст...']
    return {
        root: {
            type: 'root',
            children: lines.map((text) => ({
                type: 'paragraph',
                children: [
                    {
                        type: 'text',
                        text,
                        format: 0,
                        version: 1,
                        detail: 0,
                        mode: 'normal',
                        style: '',
                    },
                ],
                direction: 'ltr',
                format: '',
                indent: 0,
                textFormat: 0,
                textStyle: '',
                version: 1,
            })),
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
        },
    }
}

/**
 * Конвертує відрендерений HTML поточної статичної сторінки у стартовий набір блоків Payload,
 * щоб адміністратор при переведенні сторінки в конструктор одразу мав усі заголовки, тексти й посилання.
 */
function extractBlocksFromHtml(html: string, fallbackTitle: string): {
    extractedTitle: string
    blocks: Array<Record<string, unknown>>
} {
    const $ = cheerio.load(html)
    $('footer, header, script, style, [data-admin-bar], nav[aria-label="Breadcrumb"]').remove()

    const firstH1 = $('h1').first().text().replace(/\s+/g, ' ').trim()
    const extractedTitle = firstH1 || fallbackTitle

    const blocks: Array<Record<string, unknown>> = []
    let firstSubtitle = ''
    if (firstH1) {
        const h1El = $('h1').first()
        const nextP = h1El.nextAll('p').first().text().replace(/\s+/g, ' ').trim()
        if (nextP && nextP.length < 300) {
            firstSubtitle = nextP
            h1El.nextAll('p').first().remove()
        }
        h1El.remove()
    }

    // Якщо це сторінка з сіткою карток-переходів (напр. /entrants або /part-147),
    // імпортуємо її як охайний cardGrid без втрати карток, описів і посилань.
    const gridCards: Array<{
        title: string
        description?: string
        icon: string
        color: string
        href?: string
    }> = []
    $('div.grid').each((_, gridEl) => {
        if (gridCards.length > 0) return
        const children = $(gridEl).children()
        if (children.length < 2) return
        const parsed: typeof gridCards = []
        children.each((__, child) => {
            const tag = (child.tagName || '').toLowerCase()
            const href = tag === 'a' ? ($(child).attr('href') || '').trim() : ''
            const titleEl = $(child).find('[data-slot="card-title"], h3, h4, .text-lg').first()
            const title = titleEl.text().replace(/\s+/g, ' ').trim()
            const descEl = $(child).find('[data-slot="card-description"], p').first()
            const description = descEl.text().replace(/\s+/g, ' ').trim()
            if (title) {
                parsed.push({
                    title,
                    ...(description ? { description } : {}),
                    icon: 'FileText',
                    color: 'blue',
                    ...(href ? { href } : {}),
                })
            }
        })
        if (parsed.length >= 2) {
            gridCards.push(...parsed)
        }
    })

    const extraProse = $('p')
        .filter((_, el) => $(el).closest('div.grid').length === 0)
        .length

    if (gridCards.length >= 2 && extraProse <= 1) {
        return {
            extractedTitle,
            blocks: [
                {
                    blockType: 'cardGrid',
                    sectionIcon: 'Building2',
                    sectionColor: 'blue',
                    background: 'muted',
                    title: extractedTitle,
                    description: firstSubtitle || undefined,
                    columns: '3',
                    cards: gridCards,
                },
            ],
        }
    }

    blocks.push({
        blockType: 'hero',
        variant: 'gradient',
        accentColor: 'blue',
        badgeIcon: 'GraduationCap',
        title: extractedTitle,
        subtitle: firstSubtitle || undefined,
    })

    const seenTexts = new Set<string>()
    if (firstSubtitle) seenTexts.add(firstSubtitle)

    // Проходимо по змістовних вузлах у порядку документа
    $('h2, h3, p, ul, ol, table').each((_, el) => {
        const tag = (el.tagName || '').toLowerCase()

        // Пропускаємо вкладені елементи, які вже оброблені у списках/таблицях
        if (tag === 'p' && $(el).closest('li, td, th').length > 0) return

        if (tag === 'h2' || tag === 'h3') {
            const text = $(el).text().replace(/\s+/g, ' ').trim()
            if (!text || seenTexts.has(text)) return
            seenTexts.add(text)
            blocks.push({
                blockType: 'heading',
                level: tag === 'h3' ? 'h3' : 'h2',
                text,
            })
            return
        }

        if (tag === 'p') {
            const text = $(el).text().replace(/\s+/g, ' ').trim()
            if (!text || text.length < 3 || seenTexts.has(text)) return
            seenTexts.add(text)
            blocks.push({
                blockType: 'paragraph',
                content: lexicalParagraphs([text]),
            })
            return
        }

        if (tag === 'ul' || tag === 'ol') {
            const links: Array<{ label: string; href: string }> = []
            const items: string[] = []
            $(el)
                .children('li')
                .each((__, li) => {
                    const a = $(li).find('a[href]').first()
                    const text = $(li).text().replace(/\s+/g, ' ').trim()
                    if (!text || seenTexts.has(text)) return
                    seenTexts.add(text)
                    const href = a.attr('href')
                    if (href && !href.startsWith('#')) {
                        links.push({ label: text, href })
                    } else {
                        items.push(`• ${text}`)
                    }
                })

            if (links.length > 0) {
                blocks.push({
                    blockType: 'linkList',
                    links,
                })
            }
            if (items.length > 0) {
                blocks.push({
                    blockType: 'paragraph',
                    content: lexicalParagraphs(items),
                })
            }
            return
        }

        if (tag === 'table') {
            const rows: string[] = []
            $(el)
                .find('tr')
                .each((__, tr) => {
                    const cells: string[] = []
                    $(tr)
                        .find('th, td')
                        .each((___, cell) => {
                            const cText = $(cell).text().replace(/\s+/g, ' ').trim()
                            if (cText) cells.push(cText)
                        })
                    if (cells.length > 0) rows.push(cells.join(' — '))
                })
            if (rows.length > 0) {
                blocks.push({
                    blockType: 'paragraph',
                    content: lexicalParagraphs(rows),
                })
            }
        }
    })

    // Додатково збираємо окремі картки-посилання (напр. документи або підрозділи), яких не було в <ul>
    const standaloneLinks: Array<{ label: string; href: string }> = []
    const usedHrefs = new Set<string>()
    $('a[href]').each((_, a) => {
        const href = ($(a).attr('href') || '').trim()
        const label = $(a).text().replace(/\s+/g, ' ').trim()
        if (!href || href === '/' || href.startsWith('#') || usedHrefs.has(href)) return
        if (!label || label.length < 3 || label === 'Назад') return
        usedHrefs.add(href)
        standaloneLinks.push({ label: label.slice(0, 140), href })
    })

    if (standaloneLinks.length > 0 && !blocks.some((b) => b.blockType === 'linkList')) {
        blocks.push({
            blockType: 'linkList',
            title: 'Посилання та матеріали сторінки',
            links: standaloneLinks.slice(0, 30),
        })
    }

    if (blocks.length === 1) {
        blocks.push({
            blockType: 'paragraph',
            content: lexicalParagraphs([
                'Сторінку переведено в конструктор. Додайте або відредагуйте потрібні блоки в панелі ліворуч.',
            ]),
        })
    }

    return { extractedTitle, blocks: blocks.slice(0, 45) }
}

function getAdoptPreset(slug: string): {
    title: string
    blocks: Array<Record<string, unknown>>
} | null {
    if (slug === 'part-147/accommodation') {
        return {
            title: 'Розміщення слухачів PART-147',
            blocks: [
                {
                    blockType: 'hero',
                    variant: 'gradient',
                    badgeText: 'Організація PART-147',
                    badgeIcon: 'MapPin',
                    accentColor: 'blue',
                    title: 'Розміщення слухачів PART-147',
                    subtitle: 'Готель на території коледжу (гуртожиток № 10, перший поверх)',
                    ctaLabel: 'Повернутися до PART-147',
                    ctaHref: '/part-147',
                },
                {
                    blockType: 'infoBanner',
                    variant: 'info',
                    title: 'Розташування готелю — Гуртожиток № 10, перший поверх',
                    content: lexicalParagraphs([
                        'На території коледжу, на першому поверсі гуртожитку № 10, функціонує готель, де можуть розміщатися слухачі курсів Організації PART-147. Відстань від готелю до навчальних корпусів коледжу – близько 100 метрів.',
                    ]),
                },
                {
                    blockType: 'cardGrid',
                    sectionIcon: 'Bed',
                    sectionColor: 'blue',
                    background: 'transparent',
                    title: 'Типи номерів',
                    columns: '3',
                    cards: [
                        {
                            title: 'Одномісні',
                            description: 'Кімнати для одного слухача',
                            icon: 'Bed',
                            color: 'blue',
                        },
                        {
                            title: 'Двомісні',
                            description: 'Кімнати для двох слухачів',
                            icon: 'Bed',
                            color: 'green',
                        },
                        {
                            title: 'Тримісні',
                            description: 'Кімнати для трьох слухачів',
                            icon: 'Bed',
                            color: 'purple',
                        },
                    ],
                },
                {
                    blockType: 'cardGrid',
                    sectionIcon: 'Home',
                    sectionColor: 'blue',
                    background: 'muted',
                    title: 'Зручності та обладнання',
                    description: 'Все необхідне для комфортного проживання',
                    columns: '2',
                    cards: [
                        {
                            title: 'Спільні приміщення',
                            icon: 'Home',
                            color: 'orange',
                            bullets: [
                                { text: 'Кухня — власна кухня з побутовою технікою і посудом на кожні дві кімнати' },
                                { text: 'Санвузол — душова кабіна та бойлер на кожні дві кімнати' },
                            ],
                        },
                        {
                            title: 'У кімнатах',
                            icon: 'Bed',
                            color: 'green',
                            bullets: [
                                { text: 'Меблі — всі необхідні меблі для комфортного проживання' },
                                { text: 'Телевізор — деякі кімнати оснащені телевізорами' },
                            ],
                        },
                    ],
                },
                {
                    blockType: 'cardGrid',
                    sectionIcon: 'Clock',
                    sectionColor: 'blue',
                    background: 'transparent',
                    title: 'Вартість та умови',
                    columns: '2',
                    cards: [
                        {
                            title: 'Вартість проживання — 150 грн / добу',
                            description: 'За одного слухача за одну добу (доступні ціни)',
                            icon: 'DollarSign',
                            color: 'blue',
                        },
                        {
                            title: 'Заселення та виселення — гнучкий графік',
                            description: 'Поселення та виселення до готелю відбувається у будь-який час доби',
                            icon: 'Clock',
                            color: 'green',
                        },
                    ],
                },
                {
                    blockType: 'infoBanner',
                    variant: 'warning',
                    title: 'Важлива інформація',
                    content: lexicalParagraphs([
                        'Бронювання номерів: необхідно заздалегідь при подачі заявки на проходження підготовки.',
                        'Правила проживання: адміністрація коледжу залишає за собою право передчасного виселення із готелю слухача, що проходить підготовку в Організації PART-147, у разі порушення ним правил внутрішнього розпорядку коледжу.',
                    ]),
                },
                {
                    blockType: 'ctaBanner',
                    style: 'gradient',
                    align: 'center',
                    size: 'normal',
                    accentColor: 'blue',
                    title: 'Потрібна додаткова інформація?',
                    subtitle: 'Контактна інформація щодо поселення доступна на сторінці контактів',
                    buttons: [
                        {
                            label: 'Переглянути контакти',
                            href: '/part-147/contacts',
                            variant: 'solid',
                        },
                    ],
                },
            ],
        }
    }

    if (slug === 'part-147/staff') {
        const halfSubjects = Math.ceil(subjectsData.length / 2)
        const leftSubjects = subjectsData.slice(0, halfSubjects)
        const rightSubjects = subjectsData.slice(halfSubjects)
        const subjectRows = leftSubjects.map((s, idx) => {
            const leftCell = `${s.id} — ${s.name}`
            const right = rightSubjects[idx]
            const rightCell = right ? `${right.id} — ${right.name}` : ''
            return [leftCell, rightCell]
        })

        return {
            title: 'Кадровий склад Організації PART-147',
            blocks: [
                {
                    blockType: 'hero',
                    variant: 'gradient',
                    badgeText: 'Організація PART-147',
                    badgeIcon: 'Users',
                    accentColor: 'blue',
                    title: 'Кадровий склад Організації PART-147',
                    subtitle: 'Керівний склад, інструктори, екзаменатори та експерти з оцінювання практичних навичок',
                    ctaLabel: 'Повернутися до PART-147',
                    ctaHref: '/part-147',
                },
                {
                    blockType: 'mediaTextList',
                    title: 'КЕРІВНИЙ СКЛАД ОРГАНІЗАЦІЇ PART-147',
                    imagePosition: 'left',
                    imageFit: 'cover',
                    background: 'transparent',
                    items: [
                        {
                            externalUrl: '/staff/part-147/andrus.jpeg',
                            badge: 'Відповідальний керівник',
                            title: 'Анатолій Олександрович АНДРУСЕВИЧ',
                            subtitle: 'Начальник коледжу, доктор технічних наук, професор',
                            description: 'Відповідальний керівник Організації PART-147',
                        },
                        {
                            externalUrl: '/staff/part-147/vlas2.0.jpg',
                            badge: 'Керівник з якості',
                            title: 'Дмитро Петрович ВЛАСЕНКОВ',
                            subtitle: 'Заступник начальника коледжу з навчально-наукової роботи, викладач вищої категорії',
                            description: 'Керівник з якості Організації PART-147',
                        },
                        {
                            externalUrl: '/staff/part-147/sytnyk.jpeg',
                            badge: 'Теоретична підготовка',
                            title: 'Сергій Олександрович СИТНИК',
                            subtitle: 'Завідувач відділення «Експлуатація та ремонт авіатехніки», викладач вищої категорії',
                            description: 'Керівник з теоретичної підготовки Організації PART-147',
                        },
                        {
                            externalUrl: '/staff/part-147/baharev.jpeg',
                            badge: 'Практична підготовка',
                            title: 'Андрій Олександрович БАХАРЄВ',
                            subtitle: 'Завідувач навчальної (виробничої) практики коледжу, викладач вищої категорії',
                            description: 'Керівник з практичної підготовки Організації PART-147',
                        },
                        {
                            externalUrl: '/staff/part-147/kyslenko.jpeg',
                            badge: 'Проведення екзаменів',
                            title: 'Володимир Анатолійович КИСЛЕНКО',
                            subtitle: 'Керівник з проведення екзаменів Організації PART-147',
                        },
                    ],
                },
                {
                    blockType: 'dataTable',
                    title: 'ІНСТРУКТОРИ, ЕКЗАМЕНАТОРИ ТА ЕКСПЕРТИ З ОЦІНЮВАННЯ ПРАКТИЧНИХ НАВИЧОК',
                    background: 'muted',
                    headerColor: 'blue',
                    splitMultilineCells: true,
                    tableData: {
                        headers: instructorsHeaders.map((h) => h.name),
                        colWidths: ['6%', '22%', '14%', '58%'],
                        rows: instructorsData.map((item, i) => [
                            String(i + 1),
                            item.name,
                            item.positions.join('\n'),
                            item.competencies.join('\n'),
                        ]),
                    },
                },
                {
                    blockType: 'dataTable',
                    title: 'Перелік модулів підготовки PART-147',
                    background: 'transparent',
                    headerColor: 'indigo',
                    splitMultilineCells: false,
                    tableData: {
                        headers: ['Модулі (частина 1)', 'Модулі (частина 2)'],
                        colWidths: ['50%', '50%'],
                        rows: subjectRows,
                    },
                },
                {
                    blockType: 'infoBanner',
                    variant: 'info',
                    title: 'Примітка',
                    content: lexicalParagraphs([
                        'У таблиці під записом «B1» без цифрових індексів мається на увазі усі можливі підвиди доступні, згідно ліцензії організації PART-147 (В1.1,1.3).',
                        'Аналогічно для запису «B2» (В2). Інструктори з теоретичної підготовки з модулів які мають практичну частину є одночасно і інструкторами з практичної підготовки.',
                        ...subjectsNotes.map((n) => `• ${n.title}`),
                    ]),
                },
            ],
        }
    }

    if (slug === 'entrants/admission-commission') {
        return {
            title: 'Загальна інформація та контакти',
            blocks: [
                {
                    blockType: 'infoCards',
                    sectionIcon: 'User',
                    sectionColor: 'blue',
                    background: 'muted',
                    title: 'Загальна інформація та контакти',
                    description: '',
                    columns: '1',
                    align: 'center',
                    cardsData: [
                        {
                            title: 'Голова приймальної комісії',
                            color: 'blue',
                            primaryText:
                                'Анатолій Олександрович Андрусевич – начальник коледжу, доктор технічних наук, професор.',
                            mutedText: '2-й навчальний корпус, 2-й поверх, кабінет 2-205.',
                            phone: '(067) 824-14-14',
                            phoneNote: '(будні дні з 09.00 до 16.00)',
                        },
                        {
                            title: 'Заступник голови приймальної комісії',
                            color: 'blue',
                            primaryText:
                                'Дмитро Петрович Власенков – заступник начальника коледжу з навчально-наукової роботи.',
                            mutedText: '3-й навчальний корпус, 2-й поверх, кабінет 3-206.',
                            phone: '(067) 296-71-75',
                            phoneNote: '(будні дні з 09.00 до 16.00)',
                        },
                        {
                            title: 'Відповідальний секретар приймальної комісії',
                            color: 'blue',
                            primaryText:
                                'Красовська Людмила Андріївна — провідний фахівець з профорієнтації.',
                            mutedText: '3-й навчальний корпус, 2-й поверх, кабінет 3-203.',
                            phone: '(098) 053-90-50',
                            phoneNote: '(будні дні з 09:00 до 16:00)',
                        },
                        {
                            title: '',
                            icon: 'Mail',
                            color: 'blue',
                            primaryText: 'Електронна скринька приймальної комісії:',
                            email: 'vstup.aviacollege@gmail.com',
                        },
                        {
                            title: 'Як до нас дістатися:',
                            icon: 'MapPin',
                            color: 'blue',
                            mutedText: [
                                '**Від залізничного вокзалу «Кривий Ріг-Головний»:** маршрутне таксі № 205 (зупинка «Авіаколедж»)',
                                '**Від залізничного вокзалу «Кривий Ріг-Червона»:** маршрутне таксі № 295 або тролейбус № 24 (зупинка «Авіаколедж»)',
                                '**Від центрального автовокзалу:** маршрутне таксі № 295 або тролейбус № 24 (зупинка «Авіаколедж»)',
                            ].join('\n'),
                        },
                    ],
                },
                {
                    blockType: 'infoCards',
                    sectionIcon: 'Clock',
                    sectionColor: 'blue',
                    background: 'muted',
                    title: 'Графік роботи приймальної комісії',
                    description: '',
                    columns: '3',
                    align: 'center',
                    cardsData: [
                        {
                            title: 'До 30 червня 2025 року',
                            icon: 'Calendar',
                            color: 'blue',
                            align: 'left',
                            bullets: [
                                '**Пн-Пт:** з 09.00 до 14.00',
                                '**Сб-Нд** – вихідні дні',
                            ],
                        },
                        {
                            title: 'З 30 червня 2025 року',
                            icon: 'Calendar',
                            color: 'blue',
                            align: 'left',
                            bullets: [
                                '**Пн-Чт:** з 09.00 до 17.00',
                                '**Пт:** з 09.00 до 16.00',
                                '**Сб:** з 09.00 до 12.00',
                                '**Нд** – вихідний день',
                            ],
                        },
                        {
                            title: 'З 11 серпня 2025 року',
                            icon: 'Calendar',
                            color: 'blue',
                            align: 'left',
                            bullets: [
                                '**Пн-Пт:** з 09.00 до 14.00',
                                '**Сб-Нд** – вихідні дні',
                            ],
                        },
                    ],
                },
                {
                    blockType: 'infoCards',
                    sectionIcon: 'FileText',
                    sectionColor: 'blue',
                    background: 'muted',
                    title: 'Нормативно-правова база приймальної комісії',
                    description: '',
                    columns: '1',
                    align: 'center',
                    cardsData: [
                        {
                            color: 'blue',
                            links: [
                                {
                                    label: 'Положення та інструкції',
                                    href: '/documents',
                                    fullWidth: true,
                                },
                                {
                                    label: 'Програми вступних випробувань у формі індивідуальної усної співбесіди',
                                    href: '/documents',
                                    fullWidth: true,
                                },
                            ],
                        },
                    ],
                },
            ],
        }
    }

    return null
}

function buildStarterTemplate(
    template: 'landing' | 'standard' | 'blank' | 'documents',
    title: string,
    parentPath?: string,
): {
    layoutMode: 'landing' | 'standard'
    content: Array<Record<string, unknown>>
} {
    if (template === 'documents') {
        return {
            layoutMode: 'landing',
            content: [
                {
                    blockType: 'documentHub',
                    title,
                    description: 'Оберіть потрібний документ у списку ліворуч для перегляду.',
                    backLabel: 'Назад',
                    backHref: parentPath || '',
                    showSearch: true,
                    tree: [
                        {
                            id: 'folder-1',
                            title: 'Основні документи',
                            isFolder: true,
                            children: [],
                        },
                    ],
                },
            ],
        }
    }

    if (template === 'blank') {
        return { layoutMode: 'standard', content: [] }
    }

    if (template === 'landing') {
        return {
            layoutMode: 'landing',
            content: [
                {
                    blockType: 'hero',
                    variant: 'gradient',
                    accentColor: 'blue',
                    badgeIcon: 'GraduationCap',
                    title,
                    subtitle: 'Короткий підзаголовок нової сторінки — змініть його в конструкторі.',
                    ctaLabel: 'Контакти',
                    ctaHref: '/contacts',
                },
                {
                    blockType: 'cardGrid',
                    sectionIcon: 'Sparkles',
                    sectionColor: 'blue',
                    background: 'default',
                    title: 'Ключові напрямки',
                    columns: '3',
                    cards: [
                        {
                            title: 'Перший блок',
                            description: 'Опис першої картки. Натисніть у конструкторі, щоб змінити текст, іконку чи колір.',
                            icon: 'Award',
                            color: 'blue',
                        },
                        {
                            title: 'Другий блок',
                            description: 'Додайте посилання на документ або внутрішню сторінку коледжу.',
                            icon: 'BookOpen',
                            color: 'emerald',
                        },
                        {
                            title: 'Третій блок',
                            description: 'Керуйте кількістю колонок і карток без редагування коду.',
                            icon: 'ShieldCheck',
                            color: 'indigo',
                        },
                    ],
                },
                {
                    blockType: 'ctaBanner',
                    accentColor: 'blue',
                    title: 'Маєте додаткові запитання?',
                    subtitle: 'Звертайтесь до приймальної комісії або адміністрації коледжу.',
                    primaryLabel: 'Наші контакти',
                    primaryHref: '/contacts',
                },
            ],
        }
    }

    return {
        layoutMode: 'standard',
        content: [
            {
                blockType: 'paragraph',
                content: lexicalParagraphs([
                    `Ласкаво просимо на сторінку «${title}». Відредагуйте цей текст або додайте нові блоки (картки, статистику, банери, галерею, документи) у конструкторі.`,
                ]),
            },
            {
                blockType: 'infoBanner',
                variant: 'info',
                title: 'Корисна інформація',
                content: lexicalParagraphs([
                    'Ви можете перетягувати блоки місцями, зберігати чернетки та одразу бачити результат у режимі Live Preview.',
                ]),
            },
        ],
    }
}

export async function POST(req: NextRequest) {
    try {
        const payload = await getPayload({ config })
        const { user } = await payload.auth({ headers: req.headers })
        if (!user) {
            return NextResponse.json({ error: 'Необхідна авторизація адміністратора (/admin)' }, { status: 401 })
        }

        const body = (await req.json()) as {
            mode?: 'create' | 'adopt'
            title?: string
            slug?: string
            path?: string
            htmlSnippet?: string
            template?: 'landing' | 'standard' | 'blank' | 'documents'
            parentPath?: string
            publishNow?: boolean
            addToNav?: boolean
            navLabel?: string
        }

        const mode = body.mode ?? 'create'

        if (mode === 'adopt') {
            const slug = pathnameToPageSlug(body.path || '/')
            const existing = await payload.find({
                collection: 'articles',
                where: { slug: { equals: slug } },
                limit: 1,
                draft: true,
            })

            if (existing.docs[0]) {
                return NextResponse.json({
                    id: existing.docs[0].id,
                    slug,
                    href: pageSlugToHref(slug),
                    editUrl: `/admin/collections/articles/${existing.docs[0].id}`,
                    visualEditUrl: `${pageSlugToHref(slug)}?edit=true`,
                    alreadyExisted: true,
                })
            }

            const fallbackTitle = (body.title || slug).replace(/\s*\|\s*.*$/, '').trim() || slug
            const preset = getAdoptPreset(slug)
            const { extractedTitle, blocks } = preset
                ? { extractedTitle: preset.title, blocks: preset.blocks }
                : body.htmlSnippet
                  ? extractBlocksFromHtml(body.htmlSnippet, fallbackTitle)
                  : {
                        extractedTitle: fallbackTitle,
                        blocks: buildStarterTemplate('standard', fallbackTitle).content,
                    }

            const created = await payload.create({
                collection: 'articles',
                data: {
                    title: extractedTitle,
                    slug,
                    layoutMode: 'landing',
                    content: blocks,
                    // Створюємо як чернетку, щоб публічна сторінка не змінилась до моменту публікації редактором!
                    _status: body.publishNow ? 'published' : 'draft',
                },
                draft: !body.publishNow,
            })

            invalidateServerCache(`page:${String(created.slug)}`)
            return NextResponse.json({
                id: created.id,
                slug: created.slug,
                href: pageSlugToHref(String(created.slug)),
                editUrl: `/admin/collections/articles/${created.id}`,
                visualEditUrl: `${pageSlugToHref(String(created.slug))}?edit=true`,
            })
        }

        // mode === 'create'
        const title = (body.title || '').trim()
        if (!title) {
            return NextResponse.json({ error: 'Вкажіть назву сторінки' }, { status: 400 })
        }

        const slug = normalizePageSlug(body.slug?.trim() ? body.slug : title)
        if (!slug) {
            return NextResponse.json({ error: 'Некоректний URL-шлях (slug)' }, { status: 400 })
        }

        const existing = await payload.find({
            collection: 'articles',
            where: { slug: { equals: slug } },
            limit: 1,
            draft: true,
        })

        if (existing.docs[0]) {
            return NextResponse.json(
                {
                    error: `Сторінка зі шляхом «${pageSlugToHref(slug)}» вже існує`,
                    existingEditUrl: `/admin/collections/articles/${existing.docs[0].id}`,
                },
                { status: 409 },
            )
        }

        const starter = buildStarterTemplate(body.template ?? 'landing', title, body.parentPath)
        const publishNow = body.publishNow ?? true

        const created = await payload.create({
            collection: 'articles',
            data: {
                title,
                slug,
                layoutMode: starter.layoutMode,
                content: starter.content,
                _status: publishNow ? 'published' : 'draft',
            },
            draft: !publishNow,
        })

        if (body.addToNav) {
            try {
                const nav = await payload.findGlobal({ slug: 'navigation', depth: 0 })
                const currentItems = Array.isArray(nav?.items) ? nav.items : []
                // Якщо global navigation ще був порожнім (використовувався статичний fallback),
                // спочатку переносимо базові пункти меню, щоб вони не зникли!
                const { links: fallbackLinks } = await import('@/lib/navigation')
                const baseItems =
                    currentItems.length > 0
                        ? currentItems
                        : fallbackLinks.map((l) => ({
                              label: l.label,
                              type: 'url' as const,
                              url: l.href,
                          }))

                await payload.updateGlobal({
                    slug: 'navigation',
                    data: {
                        items: [
                            ...baseItems,
                            {
                                label: (body.navLabel || title).trim(),
                                type: 'page',
                                page: created.id,
                            },
                        ],
                    },
                })
            } catch (navErr) {
                console.error('[quick-create updateGlobal navigation]', navErr)
            }
        }

        invalidateServerCache(`page:${String(created.slug)}`)
        invalidateServerCache('nav:')
        return NextResponse.json({
            id: created.id,
            slug: created.slug,
            href: pageSlugToHref(String(created.slug)),
            editUrl: `/admin/collections/articles/${created.id}`,
            visualEditUrl: `${pageSlugToHref(String(created.slug))}?edit=true`,
        })
    } catch (err) {
        console.error('[POST /api/page-builder/quick-create]', err)
        return NextResponse.json({ error: 'Помилка створення сторінки' }, { status: 500 })
    }
}
