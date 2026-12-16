import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const CardGrid: Block = {
    slug: 'cardGrid',
    labels: {
        singular: 'Сітка карток',
        plural: 'Сітки карток',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'sectionIcon',
                    type: 'select',
                    label: 'Іконка заголовка секції',
                    options: ICON_OPTIONS,
                },
                {
                    name: 'sectionColor',
                    type: 'select',
                    label: 'Колір іконки секції',
                    defaultValue: 'blue',
                    options: COLOR_OPTIONS,
                },
                {
                    name: 'background',
                    type: 'select',
                    label: 'Фон секції',
                    defaultValue: 'transparent',
                    options: SECTION_BG_OPTIONS,
                },
            ],
        },
        {
            name: 'title',
            type: 'text',
            label: 'Заголовок секції',
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Опис секції',
        },
        {
            name: 'columns',
            type: 'select',
            label: 'Колонок',
            defaultValue: '3',
            options: [
                { label: '1 (на всю ширину блоку)', value: '1' },
                { label: '2', value: '2' },
                { label: '3', value: '3' },
                { label: '4', value: '4' },
            ],
        },
        {
            name: 'cards',
            type: 'array',
            label: 'Картки',
            labels: { singular: 'Картка', plural: 'Картки' },
            minRows: 1,
            fields: [
                {
                    name: 'title',
                    type: 'text',
                    required: true,
                    label: 'Заголовок',
                },
                {
                    name: 'description',
                    type: 'textarea',
                    label: 'Опис',
                },
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'icon',
                            type: 'select',
                            label: 'Іконка',
                            options: ICON_OPTIONS,
                        },
                        {
                            name: 'color',
                            type: 'select',
                            label: 'Колір',
                            defaultValue: 'blue',
                            options: COLOR_OPTIONS,
                        },
                    ],
                },
                {
                    name: 'bullets',
                    type: 'array',
                    label: 'Пункти списку (необов’язково)',
                    labels: { singular: 'Пункт', plural: 'Пункти' },
                    fields: [
                        {
                            name: 'text',
                            type: 'text',
                            required: true,
                            label: 'Текст пункту',
                        },
                    ],
                },
                {
                    name: 'href',
                    type: 'text',
                    label: 'Посилання',
                    admin: {
                        description: 'Необов’язково. Напр. /documents/12 або https://...',
                    },
                },
            ],
        },
    ],
}
