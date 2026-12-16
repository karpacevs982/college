import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const StatsCounter: Block = {
    slug: 'statsCounter',
    labels: {
        singular: 'Статистика (лічильники)',
        plural: 'Статистика (лічильники)',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'variant',
                    type: 'select',
                    label: 'Стиль відображення',
                    defaultValue: 'strip',
                    required: true,
                    options: [
                        { label: 'Стрічка показників (на всю ширину)', value: 'strip' },
                        { label: 'Картки з лічильниками', value: 'cards' },
                    ],
                },
                {
                    name: 'accentColor',
                    type: 'select',
                    label: 'Колір цифр',
                    defaultValue: 'blue',
                    options: COLOR_OPTIONS,
                },
                {
                    name: 'background',
                    type: 'select',
                    label: 'Фон секції',
                    defaultValue: 'default',
                    options: SECTION_BG_OPTIONS,
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'sectionIcon',
                    type: 'select',
                    label: 'Іконка заголовка (необов’язково)',
                    options: ICON_OPTIONS,
                },
                {
                    name: 'title',
                    type: 'text',
                    label: 'Заголовок секції (необов’язково)',
                },
            ],
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Текст під лічильниками (необов’язково)',
        },
        {
            name: 'items',
            type: 'array',
            label: 'Показники',
            labels: { singular: 'Показник', plural: 'Показники' },
            minRows: 1,
            maxRows: 8,
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'prefix',
                            type: 'text',
                            label: 'Префікс (до числа)',
                        },
                        {
                            name: 'value',
                            type: 'number',
                            required: true,
                            label: 'Число',
                        },
                        {
                            name: 'suffix',
                            type: 'text',
                            label: 'Суфікс (напр. + або %)',
                        },
                    ],
                },
                {
                    name: 'label',
                    type: 'text',
                    required: true,
                    label: 'Підпис (напр. Випускників)',
                },
            ],
        },
    ],
}
