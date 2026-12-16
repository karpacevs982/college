import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const Testimonials: Block = {
    slug: 'testimonials',
    labels: {
        singular: 'Відгуки / Історії успіху',
        plural: 'Відгуки / Історії успіху',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'badgeText',
                    type: 'text',
                    defaultValue: 'Випускники',
                    label: 'Бейдж над заголовком',
                },
                {
                    name: 'badgeIcon',
                    type: 'select',
                    defaultValue: 'Users',
                    label: 'Іконка бейджа',
                    options: ICON_OPTIONS,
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
            name: 'title',
            type: 'text',
            required: true,
            defaultValue: 'Історії успіху наших випускників',
            label: 'Заголовок',
        },
        {
            name: 'subtitle',
            type: 'textarea',
            label: 'Підзаголовок',
        },
        {
            name: 'items',
            type: 'array',
            label: 'Відгуки',
            labels: { singular: 'Відгук', plural: 'Відгуки' },
            minRows: 1,
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'name',
                            type: 'text',
                            required: true,
                            label: "Ім'я та прізвище",
                        },
                        {
                            name: 'initials',
                            type: 'text',
                            label: 'Ініціали (напр. ІТ)',
                        },
                        {
                            name: 'color',
                            type: 'select',
                            defaultValue: 'blue',
                            label: 'Колір аватара',
                            options: COLOR_OPTIONS,
                        },
                    ],
                },
                {
                    name: 'role',
                    type: 'text',
                    label: 'Спеціальність / посада',
                },
                {
                    name: 'quote',
                    type: 'textarea',
                    required: true,
                    label: 'Текст відгуку',
                },
            ],
        },
    ],
}
