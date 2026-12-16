import type { Block } from 'payload'

import { ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const ExpandableCards: Block = {
    slug: 'expandableCards',
    labels: {
        singular: 'Розкладні картки (підрозділи)',
        plural: 'Розкладні картки',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'title',
                    type: 'text',
                    label: 'Заголовок секції (необов’язково)',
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
            name: 'description',
            type: 'textarea',
            label: 'Опис секції (необов’язково)',
        },
        {
            name: 'categories',
            type: 'array',
            label: 'Картки підрозділів',
            labels: { singular: 'Картка', plural: 'Картки' },
            minRows: 1,
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'title',
                            type: 'text',
                            required: true,
                            label: 'Назва картки',
                        },
                        {
                            name: 'icon',
                            type: 'select',
                            defaultValue: 'Calendar',
                            label: 'Іконка',
                            options: ICON_OPTIONS,
                        },
                    ],
                },
                {
                    name: 'description',
                    type: 'textarea',
                    label: 'Короткий опис усередині картки',
                },
                {
                    name: 'defaultExpanded',
                    type: 'checkbox',
                    defaultValue: false,
                    label: 'Розгорнута за замовчуванням',
                },
                {
                    name: 'links',
                    type: 'array',
                    label: 'Підрозділи / посилання всередині картки',
                    labels: { singular: 'Підрозділ', plural: 'Підрозділи' },
                    fields: [
                        {
                            type: 'row',
                            fields: [
                                {
                                    name: 'title',
                                    type: 'text',
                                    required: true,
                                    label: 'Назва пункту',
                                },
                                {
                                    name: 'href',
                                    type: 'text',
                                    required: true,
                                    label: 'Посилання або /documents/ID',
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
}
