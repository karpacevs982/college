import type { GlobalConfig } from 'payload'

// Головне меню сайту (хедер + мобільна шухляда). No-code: редактор керує пунктами
// в адмінці. Пласка структура (без дропдаунів) — як поточний хедер.
export const Navigation: GlobalConfig = {
    slug: 'navigation',
    label: 'Навігація (меню)',
    admin: {
        group: 'Налаштування сайту',
    },
    access: {
        read: () => true,
    },
    fields: [
        {
            name: 'brandTitle',
            type: 'text',
            label: 'Назва в хедері',
            defaultValue: 'КРФКНУ"КАІ"',
        },
        {
            name: 'brandSubtitle',
            type: 'text',
            label: 'Підпис під назвою',
            defaultValue: 'ВСП КРФК НАУ · з 1951 року',
        },
        {
            name: 'logoUrl',
            type: 'text',
            label: 'URL логотипу',
            defaultValue: '/logo-minimal.png',
        },
        {
            name: 'items',
            type: 'array',
            label: 'Пункти меню',
            labels: { singular: 'Пункт', plural: 'Пункти' },
            fields: [
                {
                    name: 'label',
                    type: 'text',
                    required: true,
                    label: 'Назва',
                },
                {
                    name: 'type',
                    type: 'select',
                    required: true,
                    defaultValue: 'url',
                    label: 'Тип',
                    options: [
                        { label: 'Сторінка коледжу (page-builder)', value: 'page' },
                        { label: 'URL / шлях', value: 'url' },
                    ],
                },
                {
                    name: 'page',
                    type: 'relationship',
                    relationTo: 'articles',
                    hasMany: false,
                    label: 'Сторінка',
                    admin: {
                        condition: (_data, sibling) => sibling?.type === 'page',
                    },
                },
                {
                    name: 'url',
                    type: 'text',
                    label: 'URL / шлях',
                    admin: {
                        description: 'Внутрішній шлях (напр. /students) або зовнішній https://...',
                        condition: (_data, sibling) => sibling?.type === 'url',
                    },
                },
            ],
        },
    ],
}
