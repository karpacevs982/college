import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const InfoCards: Block = {
    slug: 'infoCards',
    labels: {
        singular: 'Інфо-картки',
        plural: 'Інфо-картки',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'sectionIcon',
                    type: 'select',
                    label: 'Іконка заголовка',
                    options: ICON_OPTIONS,
                },
                {
                    name: 'sectionColor',
                    type: 'select',
                    label: 'Колір іконки',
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
            label: 'Підзаголовок секції',
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'columns',
                    type: 'select',
                    label: 'Колонок',
                    defaultValue: '1',
                    options: [
                        { label: '1 колонка (по центру)', value: '1' },
                        { label: '2 колонки', value: '2' },
                        { label: '3 колонки', value: '3' },
                    ],
                },
                {
                    name: 'align',
                    type: 'select',
                    label: 'Вирівнювання секції',
                    defaultValue: 'center',
                    options: [
                        { label: 'Ліворуч', value: 'left' },
                        { label: 'По центру', value: 'center' },
                        { label: 'Праворуч', value: 'right' },
                    ],
                },
            ],
        },
        {
            name: 'cardsData',
            type: 'json',
            label: 'Картки (JSON)',
        },
    ],
}
