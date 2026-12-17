import type { Block } from 'payload'

import { COLOR_OPTIONS } from './shared-options'

export const ButtonGroup: Block = {
    slug: 'buttonGroup',
    labels: {
        singular: 'Кнопки з посиланням',
        plural: 'Кнопки з посиланням',
    },
    fields: [
        {
            name: 'align',
            type: 'select',
            label: 'Вирівнювання',
            defaultValue: 'center',
            options: [
                { label: 'Ліворуч', value: 'left' },
                { label: 'По центру', value: 'center' },
                { label: 'Праворуч', value: 'right' },
            ],
        },
        {
            name: 'buttons',
            type: 'array',
            minRows: 1,
            label: 'Кнопки',
            labels: { singular: 'Кнопка', plural: 'Кнопки' },
            fields: [
                {
                    name: 'label',
                    type: 'text',
                    required: true,
                    label: 'Напис на кнопці',
                },
                {
                    name: 'href',
                    type: 'text',
                    required: true,
                    label: 'Посилання (URL або шлях)',
                },
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'color',
                            type: 'select',
                            label: 'Колір',
                            defaultValue: 'blue',
                            options: COLOR_OPTIONS,
                        },
                        {
                            name: 'variant',
                            type: 'select',
                            label: 'Стиль',
                            defaultValue: 'solid',
                            options: [
                                { label: 'Залита', value: 'solid' },
                                { label: 'Контурна', value: 'outline' },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
}
