import type { Block } from 'payload'

import { SECTION_BG_OPTIONS } from './shared-options'

const isNewsWidget = (_: unknown, siblingData?: Record<string, unknown>) =>
    siblingData?.widget === 'latestNews' ||
    siblingData?.widget === 'libraryNews' ||
    siblingData?.widget === 'untaggedNews'

export const DynamicShowcase: Block = {
    slug: 'dynamicShowcase',
    labels: {
        singular: 'Динамічна вітрина (Курси / Новини)',
        plural: 'Динамічні вітрини',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'widget',
                    type: 'select',
                    required: true,
                    defaultValue: 'courses',
                    label: 'Що відображати',
                    options: [
                        { label: 'Каталог спеціальностей та освітніх програм', value: 'courses' },
                        { label: 'Стрічка останніх новин коледжу', value: 'latestNews' },
                        { label: 'Новини бібліотеки (тег «library»)', value: 'libraryNews' },
                        { label: 'Новини без тегів', value: 'untaggedNews' },
                    ],
                },
                {
                    name: 'background',
                    type: 'select',
                    defaultValue: 'muted',
                    label: 'Фон секції',
                    options: SECTION_BG_OPTIONS,
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'badgeText',
                    type: 'text',
                    label: 'Бейдж над заголовком (для новин)',
                    defaultValue: 'Події коледжу',
                    admin: {
                        condition: isNewsWidget,
                    },
                },
                {
                    name: 'limit',
                    type: 'number',
                    defaultValue: 4,
                    min: 1,
                    max: 12,
                    label: 'Кількість новин',
                    admin: {
                        condition: isNewsWidget,
                    },
                },
            ],
        },
        {
            name: 'title',
            type: 'text',
            label: 'Заголовок секції (для новин)',
            defaultValue: 'Останні новини',
            admin: {
                condition: isNewsWidget,
            },
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'ctaLabel',
                    type: 'text',
                    defaultValue: 'Всі новини',
                    label: 'Кнопка — текст',
                    admin: {
                        condition: isNewsWidget,
                    },
                },
                {
                    name: 'ctaHref',
                    type: 'text',
                    defaultValue: '/news',
                    label: 'Кнопка — посилання',
                    admin: {
                        condition: isNewsWidget,
                    },
                },
            ],
        },
    ],
}
