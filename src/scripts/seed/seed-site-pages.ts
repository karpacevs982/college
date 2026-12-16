/**
 * Ідемпотентний seed основних сторінок сайту у page-builder (колекція 'articles'):
 * - home (/)
 * - about-us (/about-us)
 * - contacts (/contacts)
 * - admitions (/admitions)
 *
 * Запуск: node --env-file=.env node_modules/tsx/dist/cli.mjs src/scripts/seed/seed-site-pages.ts
 */

import { getPayload } from 'payload'
import config from '../../../payload.config'

function richParagraphs(paragraphs: string[]) {
    return {
        root: {
            type: 'root',
            children: paragraphs.map((text) => ({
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

type SeedPage = {
    slug: string
    title: string
    layoutMode: 'landing' | 'standard'
    excerpt?: string
    content: Array<Record<string, unknown>>
}

const PAGES: SeedPage[] = [
    {
        slug: 'home',
        title: 'Головна сторінка — КРФКНУ"КАІ"',
        layoutMode: 'landing',
        excerpt: 'Криворізький фаховий коледж КАІ / НАУ',
        content: [
            {
                blockType: 'hero',
                variant: 'fullscreen',
                title: '',
                subtitle:
                    'Криворізький фаховий коледж\nНаціонального університету «Київський авіаційний інститут»\n---\nKryvyi Rih Professional College\nof National University «Kyiv Aviation Institute»',
                externalImageUrl: '/hero-contact-us.webp',
                ctaLabel: 'Дізнатися більше',
                ctaHref: '/about-us',
                secondaryCtaLabel: 'Контакти',
                secondaryCtaHref: '/contacts',
                highlights: [
                    { value: 'з 1951', label: 'Року готуємо авіафахівців' },
                    { value: 'Part-147', label: 'Сертифікована підготовка' },
                    { value: 'Бюджет', label: 'Державні місця та стипендії' },
                    { value: 'Онлайн + база', label: 'Теорія та жива практика' },
                ],
            },
            {
                blockType: 'dynamicShowcase',
                widget: 'courses',
                background: 'default',
            },
            {
                blockType: 'dynamicShowcase',
                widget: 'latestNews',
                background: 'muted',
                badgeText: 'Події коледжу',
                title: 'Останні новини',
                ctaLabel: 'Всі новини',
                ctaHref: '/news',
                limit: 4,
            },
            {
                blockType: 'featureSplit',
                badgeText: 'Навчальний процес',
                badgeIcon: 'MapPin',
                accentColor: 'blue',
                imagePosition: 'right',
                background: 'default',
                title: 'Авіаційна освіта, яка не зупиняється',
                description:
                    'Попри часткове знищення інфраструктури внаслідок ракетного удару, коледж продовжує підготовку авіаційних фахівців. Ми поєднуємо дистанційне навчання з практикою на авіаційно-технічній базі, забезпечуючи студентам гідну освіту навіть у надскладних умовах.',
                bullets: [
                    { text: 'Онлайн-навчання через Google Classroom та цифрові ресурси' },
                    { text: 'Практика на авіаційній технічній базі коледжу' },
                    { text: 'Супровід досвідченими викладачами з багаторічним досвідом' },
                    { text: 'Підтримка студентів у воєнний час — стипендії, гнучкі умови' },
                    { text: 'Виховання незламного покоління авіаційних спеціалістів' },
                ],
                ctaLabel: 'Дізнатися більше',
                ctaHref: '/about-us',
                images: [
                    { externalUrl: '/google-class.png', alt: 'Google Classroom', bgColor: '#0D8044', fit: 'contain' },
                    { externalUrl: '/avia-park.jpg', alt: 'Технічна база', fit: 'cover' },
                    { externalUrl: '/part-147-logo.jpg', alt: 'Part-147', fit: 'cover' },
                    { externalUrl: '/online-lab.png', alt: 'Онлайн лабораторія', fit: 'cover' },
                ],
            },
            {
                blockType: 'testimonials',
                badgeText: 'Випускники',
                badgeIcon: 'Users',
                background: 'muted',
                title: 'Історії успіху наших випускників',
                subtitle:
                    'Наші випускники знайшли собі роботу в найбільших авіакомпаніях та організаціях по всьому світу.',
                items: [
                    {
                        name: 'Іван Тараненко',
                        initials: 'ІТ',
                        role: 'Авіаелектронік',
                        color: 'blue',
                        quote:
                            "Навчання на практиці та зв'язки з промисловістю в коледжі дозволили мені перейти до роботи моєї мрії.",
                    },
                    {
                        name: 'Олександр Мазур',
                        initials: 'ОМ',
                        role: 'IT-спеціаліст',
                        color: 'indigo',
                        quote:
                            'Технічні знання та практичний досвід, які я отримав, дали мені конкурентну перевагу на ринку праці.',
                    },
                    {
                        name: 'Олена Сидоровчук',
                        initials: 'ОС',
                        role: 'Менеджер авіаційних операцій',
                        color: 'sky',
                        quote:
                            'Програма керування авіацією надала мені навички та впевненість для успішного керування авіаційними операціями.',
                    },
                ],
            },
            {
                blockType: 'ctaBanner',
                accentColor: 'blue',
                title: "Готові запустити свою авіаційну кар'єру?",
                subtitle:
                    "Зараз відкрито набір на наступний семестр. Зробіть перший крок до своєї майбутньої авіаційної кар'єри.",
                primaryLabel: 'Записатися',
                primaryHref: 'mailto:vstup.aviacollege@gmail.com',
                secondaryLabel: 'Вступникам',
                secondaryHref: '/entrants',
            },
            {
                blockType: 'partnersStrip',
                badgeText: 'Акредитація та партнери',
                badgeIcon: 'ShieldCheck',
                items: [
                    { label: 'Державний університет «КАІ»' },
                    { label: 'EASA Part-147', href: '/part-147' },
                    { label: 'Державіаслужба України' },
                    { label: 'Авіакомпанії-партнери' },
                    { label: 'Міжнародні програми обміну' },
                ],
            },
        ],
    },
    {
        slug: 'about-us',
        title: 'Про коледж',
        layoutMode: 'landing',
        excerpt: 'Понад 70 років досконалості в авіаційній освіті.',
        content: [
            {
                blockType: 'hero',
                variant: 'gradient',
                accentColor: 'blue',
                badgeIcon: 'GraduationCap',
                title: 'Криворізький Фаховий Коледж КАІ',
                subtitle: 'Понад 70 років досконалості в авіаційній освіті. Готуємо професіоналів для неба.',
            },
            {
                blockType: 'statsCounter',
                variant: 'strip',
                accentColor: 'blue',
                background: 'default',
                items: [
                    { value: 35000, suffix: '+', label: 'Випускників' },
                    { value: 45, suffix: '+', label: 'Країн світу' },
                    { value: 106, label: 'Викладачів' },
                    { value: 13, label: 'Повітряних суден' },
                ],
            },
            {
                blockType: 'cardGrid',
                sectionIcon: 'Calendar',
                sectionColor: 'blue',
                background: 'muted',
                title: 'Історія та місія',
                description:
                    'Історія коледжу бере початок з червня 1951 року. За роки свого існування коледж став сучасним закладом освіти і підготував понад 35 тисяч фахівців, які працюють більш як у 45 країнах світу.',
                columns: '1',
                cards: [
                    {
                        title: 'Місце розташування',
                        description: '50024, Дніпропетровська область, м. Кривий Ріг, вул. Олега Антонова, 1',
                        icon: 'MapPin',
                        color: 'blue',
                    },
                    {
                        title: 'Розвиток освіти',
                        description:
                            'Основним завданням розвитку освіти у Криворізькому фаховому коледжі стає виведення її на рівень державних і міжнародних стандартів, досягнення якісно нового рівня підготовки авіаційних фахівців.',
                        icon: 'Award',
                        color: 'indigo',
                    },
                ],
            },
            {
                blockType: 'statsCounter',
                variant: 'cards',
                sectionIcon: 'Users',
                accentColor: 'green',
                background: 'default',
                title: 'Викладацький склад',
                description:
                    'Освітній процес у коледжі здійснюють 106 штатних та позаштатних викладачів. Залучаються викладачі Київського авіаційного інституту та інших закладів вищої освіти, а також фахівці-практики.',
                items: [
                    { value: 4, label: 'Доктори наук' },
                    { value: 20, label: 'Кандидати наук' },
                    { value: 63, label: 'Вища категорія' },
                ],
            },
            {
                blockType: 'cardGrid',
                sectionIcon: 'Building2',
                sectionColor: 'purple',
                background: 'muted',
                title: 'Інфраструктура (23 лабораторії · 311 комп’ютерів · 23 га території)',
                columns: '2',
                cards: [
                    {
                        title: 'Навчальні корпуси',
                        description: '5 корпусів з 51 аудиторією, 14 кабінетами та 39 лабораторіями',
                        icon: 'Building2',
                        color: 'purple',
                    },
                    {
                        title: 'Авіаційна техніка',
                        description: '13 повітряних суден на власній авіаційно-технічній базі',
                        icon: 'Plane',
                        color: 'purple',
                    },
                    {
                        title: "Спортивні об'єкти",
                        description: '2 спортзали, стадіон, баскетбольна та волейбольна площадки',
                        icon: 'Trophy',
                        color: 'purple',
                    },
                    {
                        title: 'Бібліотека',
                        description: 'Понад 147 480 томів літератури та електронні ресурси',
                        icon: 'BookOpen',
                        color: 'purple',
                    },
                ],
            },
            {
                blockType: 'cardGrid',
                sectionIcon: 'Music',
                sectionColor: 'orange',
                background: 'default',
                title: 'Студентське життя',
                description:
                    'На території коледжу розташований Студентський палац та клуб «Авіатор», творчі колективи, духовий оркестр та 10 спортивних секцій.',
                columns: '2',
                cards: [
                    {
                        title: 'Гуртожитки',
                        description: '4 гуртожитки зі 100% забезпеченням житлом',
                        icon: 'Home',
                        color: 'orange',
                    },
                    {
                        title: 'Харчування',
                        description: 'Їдальня на 900 місць та 2 буфети',
                        icon: 'Utensils',
                        color: 'orange',
                    },
                    {
                        title: 'Культура',
                        description: 'Студентський палац, клуб «Авіатор», творчі колективи',
                        icon: 'Music',
                        color: 'orange',
                    },
                    {
                        title: 'Інтернет',
                        description: 'Wi-Fi по всій території, Google Workspace',
                        icon: 'Wifi',
                        color: 'orange',
                    },
                ],
            },
            {
                blockType: 'ctaBanner',
                accentColor: 'blue',
                icon: 'GraduationCap',
                title: 'Наше покликання',
                subtitle:
                    'Основним із завдань колективу коледжу є формування професійно-важливих компетентностей фахівців, які сприяють успішному виконанню фахової діяльності та конкурентоспроможності на світовому ринку праці.',
                primaryLabel: 'Спеціальності',
                primaryHref: '/courses',
                secondaryLabel: 'Контакти',
                secondaryHref: '/contacts',
            },
        ],
    },
    {
        slug: 'contacts',
        title: 'Контакти',
        layoutMode: 'landing',
        excerpt: 'Контакти підрозділів та приймальної комісії коледжу.',
        content: [
            {
                blockType: 'contactsSection',
                sectionIcon: 'Phone',
                background: 'muted',
                title: 'Контакти',
                description:
                    'Із запитаннями, пропозиціями та скаргами можна звернутись заповнивши електронну форму для звернень або скористатися контактами нижче.',
                showAddressBlock: true,
                departments: [
                    {
                        title: 'Адміністрація коледжу',
                        icon: 'Users',
                        color: 'blue',
                        entries: [
                            {
                                role: 'Начальник коледжу',
                                person: 'Анатолій Олександрович Андрусевич',
                                phone: '067-824-14-14',
                            },
                            {
                                role: 'Приймальна начальника',
                                phone: '067-824-14-14',
                                email: 'pochta@krfk.kai.edu.ua',
                            },
                        ],
                    },
                    {
                        title: 'Приймальна комісія',
                        icon: 'GraduationCap',
                        color: 'blue',
                        entries: [
                            {
                                role: 'Заступник начальника коледжу з навчально-наукової роботи',
                                person: 'Дмитро Петрович Власенков',
                                note: 'Заступник голови приймальної комісії',
                                phone: '067-296-71-75',
                                email: 'vstup.aviacollege@gmail.com',
                            },
                        ],
                        footerNote: 'Приймальна комісія та підготовчі курси для вступу до коледжу',
                    },
                    {
                        title: 'Навчальний відділ',
                        icon: 'Award',
                        color: 'blue',
                        entries: [
                            {
                                role: 'Заступник начальника коледжу з навчально-методичної роботи',
                                person: 'Галина Володимирівна Даниліна',
                                phone: '068-109-11-58',
                                email: 'uchebotdel@kk.nau.edu.ua',
                            },
                        ],
                    },
                    {
                        title: 'Відділ кадрів',
                        icon: 'Users',
                        color: 'blue',
                        entries: [
                            {
                                role: 'Помічник начальника коледжу з кадрової роботи',
                                person: 'Андрій Сергійович Рекало',
                                phone: '068-428-07-90',
                                email: 'ok@kk.nau.edu.ua',
                            },
                        ],
                    },
                    {
                        title: 'Організація PART-147',
                        icon: 'Shield',
                        color: 'blue',
                        entries: [
                            {
                                role: 'Керівник з якості Організації PART-147',
                                person: 'Дмитро Петрович Власенков',
                                phone: '067-296-71-75',
                            },
                        ],
                    },
                    {
                        title: 'Електронні звернення',
                        icon: 'Mail',
                        color: 'blue',
                        entries: [],
                        footerNote:
                            'Для подачі запитань, пропозицій та скарг скористайтеся електронною формою звернень.',
                        ctaLabel: 'Заповнити форму звернення',
                        ctaHref: 'mailto:vstup.aviacollege@gmail.com',
                    },
                ],
            },
        ],
    },
    {
        slug: 'admitions',
        title: 'Підготовчі курси 2026',
        layoutMode: 'landing',
        excerpt: 'Підготовчі курси для учнів 9-х класів для вступу до коледжу.',
        content: [
            {
                blockType: 'hero',
                variant: 'gradient',
                accentColor: 'blue',
                badgeIcon: 'GraduationCap',
                title: 'Підготовчі курси 2026',
                subtitle:
                    'Запрошуємо учнів 9-тих класів на підготовчі курси для вступу до коледжу у 2026 році',
                badges: [
                    { text: '8 місяців навчання' },
                    { text: 'До 10 додаткових балів' },
                    { text: 'Змішана форма' },
                ],
                ctaLabel: 'Зареєструватись онлайн',
                ctaHref:
                    'https://docs.google.com/forms/d/e/1FAIpQLSf70UNr0UeYDBLI2z4HvXHh090fv3yQjQgr-Nz76bC9T3os6w/viewform?usp=dialog',
            },
            {
                blockType: 'statsCounter',
                variant: 'strip',
                accentColor: 'blue',
                background: 'default',
                items: [
                    { value: 8, label: 'Місяців навчання' },
                    { value: 10, suffix: '+', label: 'Додаткових балів' },
                    { value: 3500, label: 'Вартість (грн)' },
                    { value: 2, label: 'Предмети' },
                ],
            },
            {
                blockType: 'cardGrid',
                sectionIcon: 'BookOpen',
                sectionColor: 'blue',
                background: 'muted',
                title: 'Деталі курсу',
                columns: '2',
                cards: [
                    {
                        title: 'Тривалість курсів',
                        description: '8 місяців – з жовтня по травень (початок червня)',
                        icon: 'Calendar',
                        color: 'blue',
                    },
                    {
                        title: 'Предмети курсів',
                        description:
                            'Українська мова та математика – входять до програми вступних випробувань незалежно від спеціальності',
                        icon: 'BookOpen',
                        color: 'green',
                    },
                    {
                        title: 'Випускні екзамени',
                        description:
                            'За результатами тестування слухачі курсів можуть отримати до 10 додаткових балів при вступі',
                        icon: 'Award',
                        color: 'purple',
                    },
                    {
                        title: 'Форма навчання',
                        description:
                            'Змішана – онлайн узимку та офлайн з березня (для іногородніх зберігається онлайн-форма)',
                        icon: 'Laptop',
                        color: 'orange',
                    },
                ],
            },
            {
                blockType: 'cardGrid',
                sectionIcon: 'Clock',
                sectionColor: 'green',
                background: 'default',
                title: 'Розклад та вартість',
                columns: '2',
                cards: [
                    {
                        title: 'Розклад занять',
                        icon: 'Clock',
                        color: 'green',
                        bullets: [
                            { text: 'Щосуботи з 09:00 до 12:00' },
                            { text: 'Зручний графік для школярів' },
                        ],
                    },
                    {
                        title: 'Вартість навчання',
                        icon: 'DollarSign',
                        color: 'blue',
                        bullets: [
                            { text: '3500 грн за весь курс навчання' },
                            { text: 'Можлива оплата частинами' },
                        ],
                    },
                ],
            },
            {
                blockType: 'infoBanner',
                variant: 'info',
                title: 'Як записатися через Viber',
                content: richParagraphs([
                    'Надішліть повідомлення у Viber на номер 067-296-71-75 із зазначенням: 1) телефону та П.І.Б. слухача курсів; 2) телефону та П.І.Б. одного з батьків (законного представника).',
                ]),
            },
            {
                blockType: 'ctaBanner',
                accentColor: 'blue',
                icon: 'Phone',
                title: 'Потрібна додаткова інформація?',
                subtitle: 'За детальною інформацією звертайтесь за номером телефону 067-296-71-75 або реєструйтесь онлайн.',
                primaryLabel: 'Зареєструватись онлайн',
                primaryHref:
                    'https://docs.google.com/forms/d/e/1FAIpQLSf70UNr0UeYDBLI2z4HvXHh090fv3yQjQgr-Nz76bC9T3os6w/viewform?usp=dialog',
                secondaryLabel: 'Зателефонувати 067-296-71-75',
                secondaryHref: 'tel:+380672967175',
            },
        ],
    },
]

async function main() {
    const payload = await getPayload({ config })

    for (const page of PAGES) {
        const existing = await payload.find({
            collection: 'articles',
            where: { slug: { equals: page.slug } },
            limit: 1,
            draft: true,
        })

        const data = {
            title: page.title,
            slug: page.slug,
            layoutMode: page.layoutMode,
            excerpt: page.excerpt,
            content: page.content,
            _status: 'published' as const,
        }

        if (existing.docs[0]) {
            await payload.update({
                collection: 'articles',
                id: existing.docs[0].id,
                data,
            })
            console.log(`✓ Оновлено сторінку [${page.slug}] (#${existing.docs[0].id})`)
        } else {
            const created = await payload.create({
                collection: 'articles',
                data,
            })
            console.log(`✓ Створено сторінку [${page.slug}] (#${created.id})`)
        }
    }

    process.exit(0)
}

main().catch((err) => {
    console.error(err)
    process.exit(1)
})
