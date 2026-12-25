export type VisualBlock = Record<string, unknown> & { blockType: string }

export type BlockCategory = 'sections' | 'content' | 'dynamic'

export type BlockTemplate = {
    blockType: string
    label: string
    description: string
    icon: string
    category: BlockCategory
    createDefault: () => VisualBlock
}

function makeLexicalTextNode(text: string, format = 0) {
    return {
        type: 'text',
        text,
        format,
        version: 1,
        detail: 0,
        mode: 'normal',
        style: '',
    }
}

function parseInlineToLexicalNodes(line: string) {
    if (!line) return []
    const nodes: ReturnType<typeof makeLexicalTextNode>[] = []
    const tokenRe = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*[^*\n]+?\*)/g
    let lastIdx = 0
    let m: RegExpExecArray | null

    while ((m = tokenRe.exec(line)) !== null) {
        if (m.index > lastIdx) {
            nodes.push(makeLexicalTextNode(line.slice(lastIdx, m.index), 0))
        }
        const token = m[0]
        if (token.startsWith('**') && token.endsWith('**')) {
            nodes.push(makeLexicalTextNode(token.slice(2, -2), 1))
        } else if (token.startsWith('__') && token.endsWith('__')) {
            nodes.push(makeLexicalTextNode(token.slice(2, -2), 8))
        } else if (token.startsWith('*') && token.endsWith('*')) {
            nodes.push(makeLexicalTextNode(token.slice(1, -1), 2))
        }
        lastIdx = m.index + token.length
    }

    if (lastIdx < line.length) {
        nodes.push(makeLexicalTextNode(line.slice(lastIdx), 0))
    }

    return nodes
}

function makeParagraphNode(line: string) {
    return {
        type: 'paragraph',
        children: parseInlineToLexicalNodes(line),
        direction: 'ltr',
        format: '',
        indent: 0,
        textFormat: 0,
        textStyle: '',
        version: 1,
    }
}

function makeListNode(listType: 'bullet' | 'number', items: string[]) {
    return {
        type: 'list',
        listType,
        tag: listType === 'bullet' ? 'ul' : 'ol',
        start: 1,
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 1,
        children: items.map((itemText, idx) => ({
            type: 'listitem',
            value: idx + 1,
            checked: undefined,
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
            children: parseInlineToLexicalNodes(itemText),
        })),
    }
}

export function plainTextToLexical(text: string) {
    const rawLines = text.split(/\r?\n/)
    const children: Array<ReturnType<typeof makeParagraphNode> | ReturnType<typeof makeListNode>> = []

    let i = 0
    while (i < rawLines.length) {
        const line = rawLines[i]
        const trimmedStart = line.trimStart()
        const bulletMatch = trimmedStart.match(/^[•\-*]\s+(.*)$/)
        const numberMatch = trimmedStart.match(/^\d+[.)]\s+(.*)$/)

        if (bulletMatch && !trimmedStart.startsWith('**')) {
            const listItems: string[] = []
            while (i < rawLines.length) {
                const t = rawLines[i].trimStart()
                const bm = t.match(/^[•\-*]\s+(.*)$/)
                if (!bm || t.startsWith('**')) break
                listItems.push(bm[1].trim())
                i++
            }
            children.push(makeListNode('bullet', listItems))
            continue
        }

        if (numberMatch) {
            const listItems: string[] = []
            while (i < rawLines.length) {
                const nm = rawLines[i].trimStart().match(/^\d+[.)]\s+(.*)$/)
                if (!nm) break
                listItems.push(nm[1].trim())
                i++
            }
            children.push(makeListNode('number', listItems))
            continue
        }

        children.push(makeParagraphNode(line))
        i++
    }

    if (children.length === 0) {
        children.push(makeParagraphNode(''))
    }

    return {
        root: {
            type: 'root',
            children,
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
        },
    }
}

export function lexicalToPlainText(value: unknown): string {
    if (!value || typeof value !== 'object') return ''
    const root = (value as { root?: { children?: unknown[] } }).root
    if (!root || !Array.isArray(root.children)) return ''

    const extractInline = (node: unknown): string => {
        if (!node || typeof node !== 'object') return ''
        const n = node as { text?: string; format?: number; type?: string; children?: unknown[] }
        if (n.type === 'linebreak') return '\n'
        if (typeof n.text === 'string') {
            let txt = n.text
            const fmt = typeof n.format === 'number' ? n.format : 0
            if (fmt & 8) txt = `__${txt}__`
            if (fmt & 2) txt = `*${txt}*`
            if (fmt & 1) txt = `**${txt}**`
            return txt
        }
        if (Array.isArray(n.children)) return n.children.map(extractInline).join('')
        return ''
    }

    const lines: string[] = []
    for (const child of root.children) {
        if (!child || typeof child !== 'object') continue
        const c = child as { type?: string; listType?: string; tag?: string; children?: unknown[] }
        if (c.type === 'list' && Array.isArray(c.children)) {
            const isOrdered = c.listType === 'number' || c.tag === 'ol'
            c.children.forEach((li, idx) => {
                const txt = extractInline(li).trim()
                lines.push(isOrdered ? `${idx + 1}. ${txt}` : `• ${txt}`)
            })
        } else {
            lines.push(extractInline(child))
        }
    }

    // Прибираємо єдиний порожній абзац за замовчуванням, щоб поле було чистим
    if (lines.length === 1 && lines[0] === '') return ''
    return lines.join('\n')
}

export const BLOCK_CATEGORIES: Array<{ id: BlockCategory; label: string }> = [
    { id: 'sections', label: 'Секції та банери' },
    { id: 'content', label: 'Контент і списки' },
    { id: 'dynamic', label: 'Брендові та динамічні' },
]

export const BLOCK_TEMPLATES: BlockTemplate[] = [
    {
        blockType: 'documentHub',
        label: 'Сторінка документів (як «Вступ 2025»)',
        description: 'Папки ліворуч + перегляд PDF, Word, Excel та PowerPoint праворуч',
        icon: 'FolderOpen',
        category: 'sections',
        createDefault: () => ({
            blockType: 'documentHub',
            title: 'Документи розділу',
            description: 'Оберіть потрібний документ у списку ліворуч для перегляду.',
            backLabel: 'Назад',
            backHref: '',
            showSearch: true,
            tree: [
                {
                    id: 'folder-1',
                    title: 'Основні документи',
                    isFolder: true,
                    children: [],
                },
            ],
        }),
    },
    {
        blockType: 'sidebarDirectory',
        label: 'Бокові вкладки (розділи)',
        description: 'Меню розділів ліворуч + підрозділи, програми та файли праворуч (без спливаючих вікон)',
        icon: 'PanelLeft',
        category: 'sections',
        createDefault: () => ({
            blockType: 'sidebarDirectory',
            title: 'Коледж',
            description: 'Оберіть потрібний розділ у меню ліворуч, щоб переглянути підрозділи та документи',
            background: 'muted',
            showSearch: true,
            tabs: [
                {
                    title: 'Акредитація',
                    icon: 'Award',
                    badge: 'Освітні програми',
                    description: 'Відомості про самооцінювання та сертифікати акредитації освітніх програм коледжу.',
                    items: [
                        {
                            title: 'ОП Менеджмент транспорту та логістики',
                            tag: 'ОП',
                            description: 'Освітня програма та матеріали акредитації',
                            href: '/courses',
                        },
                        {
                            title: 'ОПП Авіоніка',
                            tag: 'ОПП',
                            description: 'Освітньо-професійна програма',
                            href: '/courses',
                        },
                        {
                            title: 'ОПП Електрозабезпечення промислових підприємств та цивільних споруд',
                            tag: 'ОПП',
                            description: 'Освітньо-професійна програма',
                            href: '/courses',
                        },
                        {
                            title: 'ОПП Комп’ютерна інженерія',
                            tag: 'ОПП',
                            description: 'Освітньо-професійна програма',
                            href: '/courses',
                        },
                        {
                            title: 'ОПП Інженерія програмного забезпечення',
                            tag: 'ОПП',
                            description: 'Освітньо-професійна програма',
                            href: '/courses',
                        },
                    ],
                },
                {
                    title: 'До 75-річчя коледжу',
                    icon: 'Sparkles',
                    badge: 'Ювілей',
                    description: 'Історичні матеріали, заходи та події до ювілею коледжу.',
                    items: [
                        {
                            title: 'Історія та досягнення коледжу',
                            description: 'Понад 70 років підготовки авіаційних фахівців',
                            href: '/about-us',
                        },
                    ],
                },
                {
                    title: 'Загальна інформація',
                    icon: 'Info',
                    description: 'Основні відомості про заклад освіти, ліцензії та установчі документи.',
                    items: [
                        {
                            title: 'Про коледж',
                            description: 'Загальна характеристика, база та напрями підготовки',
                            href: '/about-us',
                        },
                    ],
                },
                {
                    title: 'Адміністрація коледжу',
                    icon: 'Users',
                    description: 'Керівництво коледжу, приймальна та контакти підрозділів.',
                    items: [
                        {
                            title: 'Контакти адміністрації',
                            description: 'Телефони, електронна пошта та графік прийому',
                            href: '/contacts',
                        },
                    ],
                },
                {
                    title: 'Структура коледжу',
                    icon: 'Building2',
                    description: 'Відділення, циклові комісії, навчальні та структурні підрозділи.',
                    items: [
                        {
                            title: 'Відділення та підрозділи',
                            description: 'Оберіть документ або додайте вкладені файли в конструкторі',
                            href: '/documents',
                        },
                    ],
                },
                {
                    title: 'Нормативні документи та положення',
                    icon: 'FileText',
                    description: 'Положення, накази, регламенти та офіційні документи коледжу.',
                    items: [
                        {
                            title: 'База документів коледжу',
                            tag: 'PDF',
                            description: 'Усі нормативні акти та положення',
                            href: '/documents',
                        },
                    ],
                },
            ],
        }),
    },
    {
        blockType: 'expandableCards',
        label: 'Розкладні картки (підрозділи)',
        description: 'Картки з іконкою, лічильником підрозділів та випадаючим списком посилань/файлів',
        icon: 'FolderOpen',
        category: 'sections',
        createDefault: () => ({
            blockType: 'expandableCards',
            title: '',
            description: '',
            background: 'muted',
            categories: [
                {
                    title: 'Розклад та графіки',
                    description: 'Розклади занять, екзаменів, консультацій та графік освітнього процесу',
                    icon: 'Calendar',
                    defaultExpanded: true,
                    links: [
                        { title: 'Розклад занять', href: '/students/schedule' },
                        { title: 'Графік освітнього процесу', href: '/students/educational-process' },
                        { title: 'Графік консультацій', href: '/students/consultations' },
                        { title: 'Розклад екзаменів', href: '/students/exams' },
                    ],
                },
            ],
        }),
    },
    {
        blockType: 'cardGrid',
        label: 'Сітка карток',
        description: 'Картки з іконками, заголовками та посиланнями (як у розділі «Викладачам»)',
        icon: 'LayoutGrid',
        category: 'sections',
        createDefault: () => ({
            blockType: 'cardGrid',
            sectionIcon: 'BookOpen',
            sectionColor: 'blue',
            background: 'muted',
            title: 'Новий розділ',
            description: 'Короткий опис розділу',
            columns: '3',
            cards: [
                {
                    title: 'Перша картка',
                    description: 'Опис першої картки або розділу',
                    icon: 'Award',
                    color: 'blue',
                    href: '',
                },
                {
                    title: 'Друга картка',
                    description: 'Опис другої картки або документа',
                    icon: 'FileText',
                    color: 'indigo',
                    href: '',
                },
                {
                    title: 'Третя картка',
                    description: 'Натисніть на картку, щоб змінити її текст чи посилання',
                    icon: 'GraduationCap',
                    color: 'sky',
                    href: '',
                },
            ],
        }),
    },
    {
        blockType: 'hero',
        label: 'Героблок (банер)',
        description: 'Великий верхній банер із заголовком, описом, фоном та кнопками',
        icon: 'Sparkles',
        category: 'sections',
        createDefault: () => ({
            blockType: 'hero',
            variant: 'gradient',
            accentColor: 'blue',
            badgeIcon: 'GraduationCap',
            title: 'Заголовок сторінки',
            subtitle: 'Короткий опис сторінки або важлива інформація для відвідувачів',
            ctaLabel: 'Дізнатися більше',
            ctaHref: '/contacts',
        }),
    },
    {
        blockType: 'statsCounter',
        label: 'Статистика (лічильники)',
        description: 'Анімовані цифри та показники коледжу в рядок або картками',
        icon: 'BarChart3',
        category: 'sections',
        createDefault: () => ({
            blockType: 'statsCounter',
            variant: 'strip',
            accentColor: 'blue',
            background: 'default',
            items: [
                { value: 70, suffix: '+', label: 'Років досвіду' },
                { value: 100, suffix: '%', label: 'Практична підготовка' },
                { value: 13, label: 'Спеціальностей' },
                { value: 45, suffix: '+', label: 'Країн світу' },
            ],
        }),
    },
    {
        blockType: 'featureSplit',
        label: 'Переваги (текст + фото)',
        description: 'Дві колонки: опис зі списком галочок та фотографія або колаж',
        icon: 'Columns2',
        category: 'sections',
        createDefault: () => ({
            blockType: 'featureSplit',
            badgeText: 'Переваги',
            badgeIcon: 'CheckCircle2',
            accentColor: 'blue',
            imagePosition: 'right',
            background: 'default',
            title: 'Чому обирають наш коледж',
            description: 'Сучасна матеріальна база, досвідчені викладачі та практика на реальній техніці.',
            bullets: [
                { text: 'Державний диплом та міжнародні стандарти' },
                { text: 'Практика на авіаційно-технічній базі' },
                { text: 'Підтримка студентів та стипендії' },
            ],
            ctaLabel: 'Детальніше',
            ctaHref: '/about-us',
            images: [{ externalUrl: '/avia-park.jpg', alt: 'Авіаційна база', fit: 'cover' }],
        }),
    },
    {
        blockType: 'ctaBanner',
        label: 'CTA-банер (заклик)',
        description: 'Яскравий градієнтний блок з налаштуванням стилю та кнопками за потреби',
        icon: 'Megaphone',
        category: 'sections',
        createDefault: () => ({
            blockType: 'ctaBanner',
            style: 'gradient',
            align: 'center',
            size: 'normal',
            accentColor: 'blue',
            icon: '',
            badgeText: '',
            title: 'Заголовок банера',
            subtitle: 'Короткий опис або важлива інформація для відвідувачів.',
            buttons: [],
        }),
    },
    {
        blockType: 'contactsSection',
        label: 'Контакти підрозділів',
        description: 'Картки з телефонами, email, відповідальними особами та адресою',
        icon: 'Phone',
        category: 'sections',
        createDefault: () => ({
            blockType: 'contactsSection',
            sectionIcon: 'Phone',
            background: 'muted',
            title: 'Контакти',
            description: 'Звертайтесь до наших підрозділів за вказаними контактами.',
            showAddressBlock: true,
            departments: [
                {
                    title: 'Приймальна комісія',
                    icon: 'GraduationCap',
                    color: 'blue',
                    entries: [
                        {
                            role: 'Консультації для абітурієнтів',
                            phone: '067-296-71-75',
                            email: 'vstup.aviacollege@gmail.com',
                        },
                    ],
                },
            ],
        }),
    },
    {
        blockType: 'mediaTextList',
        label: 'Фото + текст (картки / персонал)',
        description: 'Зображення ліворуч та текст праворуч — для адміністрації, викладачів або описів',
        icon: 'Contact',
        category: 'content',
        createDefault: () => ({
            blockType: 'mediaTextList',
            title: '',
            description: '',
            imagePosition: 'left',
            imageFit: 'cover',
            background: 'transparent',
            items: [
                {
                    badge: 'Начальник коледжу',
                    title: 'Прізвище Імʼя По батькові',
                    subtitle: 'Науковий ступінь, вчене звання',
                    description: '',
                    externalUrl: '',
                },
            ],
        }),
    },
    {
        blockType: 'dataTable',
        label: 'Таблиця',
        description: 'Довільна таблиця з колонками, рядками та підрядками всередині клітинок',
        icon: 'ClipboardList',
        category: 'content',
        createDefault: () => ({
            blockType: 'dataTable',
            title: 'Нова таблиця',
            description: '',
            background: 'transparent',
            headerColor: 'blue',
            splitMultilineCells: true,
            tableData: {
                headers: ['№', 'Назва / ПІБ', 'Посада / Опис'],
                rows: [
                    ['1', 'Приклад рядка 1', 'Опис 1'],
                    ['2', 'Приклад рядка 2', 'Пункт А\nПункт Б'],
                ],
            },
        }),
    },
    {
        blockType: 'infoCards',
        label: 'Інфо-картки (контакти / графік)',
        description: 'Картки з вирівнюванням, основним/приглушеним текстом, телефоном, email, списком і кнопками',
        icon: 'Contact',
        category: 'content',
        createDefault: () => ({
            blockType: 'infoCards',
            sectionIcon: 'User',
            sectionColor: 'blue',
            background: 'transparent',
            title: 'Загальна інформація',
            description: '',
            columns: '1',
            align: 'center',
            cardsData: [
                {
                    title: 'Відповідальна особа',
                    icon: '',
                    color: 'blue',
                    primaryText: 'Прізвище Імʼя По батькові — посада або роль.',
                    mutedText: 'Корпус, кабінет або додатковий підпис',
                    phone: '(067) 000-00-00',
                    phoneNote: '(будні дні з 09.00 до 16.00)',
                    email: '',
                    bullets: [],
                    links: [],
                },
            ],
        }),
    },
    {
        blockType: 'heading',
        label: 'Заголовок',
        description: 'Підзаголовок секції (H2, H3 або H4)',
        icon: 'Heading2',
        category: 'content',
        createDefault: () => ({
            blockType: 'heading',
            level: 'h2',
            text: 'Новий заголовок',
        }),
    },
    {
        blockType: 'paragraph',
        label: 'Текстовий блок',
        description: 'Абзаци тексту для статей, правил та описів',
        icon: 'AlignLeft',
        category: 'content',
        createDefault: () => ({
            blockType: 'paragraph',
            content: plainTextToLexical(
                'Введіть основний текст блоку. Кожен новий рядок стане окремим абзацом.',
            ),
        }),
    },
    {
        blockType: 'infoBanner',
        label: 'Інфо-банер / Увага',
        description: 'Виділена рамка для оголошень, попереджень або порад',
        icon: 'Info',
        category: 'content',
        createDefault: () => ({
            blockType: 'infoBanner',
            variant: 'info',
            title: 'Важлива інформація',
            content: plainTextToLexical('Зверніть увагу на оновлення графіку або вимог.'),
        }),
    },
    {
        blockType: 'accordionFaq',
        label: 'Акордеон (списки документів, новин, FAQ)',
        description: 'Розкладні розділи із записами: документи, новини, посилання або текст',
        icon: 'ListCollapse',
        category: 'content',
        createDefault: () => ({
            blockType: 'accordionFaq',
            sectionIcon: 'ListCollapse',
            accentColor: 'blue',
            background: 'transparent',
            title: 'Тематичні матеріали',
            items: [
                {
                    question: 'Новий розділ 2025',
                    defaultOpen: true,
                    links: [
                        { label: 'База документів коледжу', href: '/documents', kind: 'document' },
                        { label: 'Останні новини коледжу', href: '/news', kind: 'news' },
                    ],
                },
                {
                    question: 'Додатковий розділ',
                    defaultOpen: false,
                    links: [],
                },
            ],
        }),
    },
    {
        blockType: 'linkList',
        label: 'Список посилань / PDF',
        description: 'Охайний перелік посилань на документи, файли чи інші сторінки',
        icon: 'Link',
        category: 'content',
        createDefault: () => ({
            blockType: 'linkList',
            title: 'Корисні документи та посилання',
            links: [
                { label: 'Положення / документ 1', href: '/documents' },
                { label: 'Контакти коледжу', href: '/contacts' },
            ],
        }),
    },
    {
        blockType: 'buttonGroup',
        label: 'Кнопки з посиланням',
        description: 'Одна або кілька кнопок із довільним написом і посиланням',
        icon: 'ExternalLink',
        category: 'content',
        createDefault: () => ({
            blockType: 'buttonGroup',
            align: 'center',
            buttons: [
                {
                    label: 'Перейти',
                    href: 'https://',
                    color: 'blue',
                    variant: 'solid',
                },
            ],
        }),
    },
    {
        blockType: 'image',
        label: 'Зображення',
        description: 'Окреме фото з підписом',
        icon: 'Image',
        category: 'content',
        createDefault: () => ({
            blockType: 'image',
            externalUrl: '/avia-park.jpg',
            caption: 'Підпис до фотографії',
        }),
    },
    {
        blockType: 'youtube',
        label: 'YouTube відео',
        description: 'Вбудований відеоплеєр за посиланням YouTube',
        icon: 'Youtube',
        category: 'content',
        createDefault: () => ({
            blockType: 'youtube',
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            caption: 'Відеопрезентація',
        }),
    },
    {
        blockType: 'dynamicShowcase',
        label: 'Вітрина (Курси / Новини)',
        description: 'Автоматично підтягує актуальні спеціальності або останні новини з бази',
        icon: 'Newspaper',
        category: 'dynamic',
        createDefault: () => ({
            blockType: 'dynamicShowcase',
            widget: 'latestNews',
            background: 'muted',
            badgeText: 'Події коледжу',
            title: 'Останні новини',
            ctaLabel: 'Всі новини',
            ctaHref: '/news',
            limit: 4,
        }),
    },
    {
        blockType: 'dynamicShowcase',
        label: 'Новини бібліотеки',
        description: 'Автоматично відображає новини з тегом «library»',
        icon: 'BookOpen',
        category: 'dynamic',
        createDefault: () => ({
            blockType: 'dynamicShowcase',
            widget: 'libraryNews',
            background: 'muted',
            badgeText: 'Бібліотека',
            title: 'Новини бібліотеки',
            ctaLabel: 'Всі новини',
            ctaHref: '/news?tag=library',
            limit: 6,
        }),
    },
    {
        blockType: 'dynamicShowcase',
        label: 'Новини без тегів',
        description: 'Автоматично відображає новини, у яких не вказано жодного тегу',
        icon: 'Newspaper',
        category: 'dynamic',
        createDefault: () => ({
            blockType: 'dynamicShowcase',
            widget: 'untaggedNews',
            background: 'muted',
            badgeText: 'Події коледжу',
            title: 'Новини без тегів',
            ctaLabel: 'Всі новини',
            ctaHref: '/news?tag=untagged',
            limit: 6,
        }),
    },
    {
        blockType: 'testimonials',
        label: 'Відгуки випускників',
        description: 'Картки з історіями успіху студентів та випускників',
        icon: 'Quote',
        category: 'dynamic',
        createDefault: () => ({
            blockType: 'testimonials',
            badgeText: 'Випускники',
            badgeIcon: 'Users',
            background: 'muted',
            title: 'Історії успіху',
            items: [
                {
                    name: 'Іван Тараненко',
                    initials: 'ІТ',
                    role: 'Авіаелектронік',
                    color: 'blue',
                    quote: 'Навчання в коледжі дало мені міцну базу та впевнений старт у професії.',
                },
            ],
        }),
    },
    {
        blockType: 'partnersStrip',
        label: 'Партнери та акредитація',
        description: 'Стрічка з назвами та посиланнями на партнерів коледжу',
        icon: 'ShieldCheck',
        category: 'dynamic',
        createDefault: () => ({
            blockType: 'partnersStrip',
            badgeText: 'Акредитація та партнери',
            badgeIcon: 'ShieldCheck',
            items: [
                { label: 'Державний університет «КАІ»' },
                { label: 'EASA Part-147', href: '/part-147' },
            ],
        }),
    },
]

export function getBlockLabel(blockType: string): string {
    const found = BLOCK_TEMPLATES.find((t) => t.blockType === blockType)
    if (found) return found.label
    if (blockType === 'gallery') return 'Галерея фото'
    if (blockType === 'linkListRef') return 'Список із колекції'
    return blockType
}
