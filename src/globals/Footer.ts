import type { GlobalConfig } from 'payload'

export const Footer: GlobalConfig = {
    slug: 'footer',
    label: 'Футер (підвал сайту)',
    admin: {
        group: 'Налаштування сайту',
    },
    access: {
        read: () => true,
    },
    fields: [
        {
            name: 'brandName',
            type: 'text',
            label: 'Назва бренду',
            defaultValue: 'КРФКНУ"КАІ"',
        },
        {
            name: 'tagline',
            type: 'text',
            label: 'Слоган під назвою',
            defaultValue: 'Надаємо освіту в галузі авіації з 1951 року.',
        },
        {
            name: 'socials',
            type: 'array',
            label: 'Соціальні мережі',
            labels: { singular: 'Соцмережа', plural: 'Соцмережі' },
            defaultValue: [
                { platform: 'instagram', href: 'https://www.instagram.com/kk_nau/' },
                { platform: 'facebook', href: 'https://www.facebook.com/kknauofficial/?rf=1794013074244809' },
                { platform: 'youtube', href: 'https://www.youtube.com/channel/UCLWVYkhjvjMsyAwofwPY_zQ' },
                { platform: 'telegram', href: 'https://t.me/kk_nau' },
            ],
            fields: [
                {
                    name: 'platform',
                    type: 'select',
                    required: true,
                    defaultValue: 'instagram',
                    label: 'Платформа',
                    options: [
                        { label: 'Instagram', value: 'instagram' },
                        { label: 'Facebook', value: 'facebook' },
                        { label: 'YouTube', value: 'youtube' },
                        { label: 'Telegram', value: 'telegram' },
                    ],
                },
                {
                    name: 'href',
                    type: 'text',
                    required: true,
                    label: 'Посилання',
                },
            ],
        },
        {
            name: 'navTitle',
            type: 'text',
            label: 'Заголовок колонки навігації',
            defaultValue: 'Навігація',
        },
        {
            name: 'useHeaderNav',
            type: 'checkbox',
            label: 'Синхронізувати навігацію з меню хедера',
            defaultValue: true,
        },
        {
            name: 'navLinks',
            type: 'array',
            label: 'Пункти навігації у футері (якщо не синхронізовано з хедером)',
            labels: { singular: 'Посилання', plural: 'Посилання' },
            admin: {
                condition: (_data, sibling) => !sibling?.useHeaderNav,
            },
            fields: [
                {
                    name: 'label',
                    type: 'text',
                    required: true,
                    label: 'Назва',
                },
                {
                    name: 'href',
                    type: 'text',
                    required: true,
                    label: 'URL / шлях',
                },
            ],
        },
        {
            name: 'resourcesTitle',
            type: 'text',
            label: 'Заголовок колонки ресурсів',
            defaultValue: 'Ресурси',
        },
        {
            name: 'resources',
            type: 'array',
            label: 'Ресурси',
            labels: { singular: 'Ресурс', plural: 'Ресурси' },
            defaultValue: [
                { label: 'Вступ', href: '/admitions' },
                { label: 'Оплата навчання', href: '/students/tuition-fees' },
                { label: 'Стипендії', href: '/students/social-scholarships' },
                { label: 'Розклад занять', href: '/students/schedule' },
                { label: 'Документи', href: '/documents' },
            ],
            fields: [
                {
                    name: 'label',
                    type: 'text',
                    required: true,
                    label: 'Назва',
                },
                {
                    name: 'href',
                    type: 'text',
                    required: true,
                    label: 'URL / шлях',
                },
            ],
        },
        {
            name: 'contactsTitle',
            type: 'text',
            label: 'Заголовок колонки контактів',
            defaultValue: 'Контакти',
        },
        {
            name: 'addressLine1',
            type: 'text',
            label: 'Адреса (рядок 1)',
            defaultValue: 'вулиця Олега Антонова, 1',
        },
        {
            name: 'addressLine2',
            type: 'text',
            label: 'Адреса (рядок 2)',
            defaultValue: 'Кривий Ріг, 50024',
        },
        {
            name: 'addressUrl',
            type: 'text',
            label: 'Посилання на карту',
            defaultValue: 'https://maps.app.goo.gl/UzDMeywUZNE1dkKv5',
        },
        {
            name: 'email',
            type: 'text',
            label: 'Email',
            defaultValue: 'pochta@krfk.kai.edu.ua',
        },
        {
            name: 'phone',
            type: 'text',
            label: 'Телефон',
            defaultValue: '067-824-14-14',
        },
        {
            name: 'copyrightText',
            type: 'textarea',
            label: 'Текст копірайту (внизу після року)',
            defaultValue:
                'Криворізький фаховий коледж державного некомерційного підприємства «Державний університет «Київський авіаційний інститут»',
        },
    ],
}
