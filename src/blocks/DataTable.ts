import type { Block } from 'payload'

import { COLOR_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const DataTable: Block = {
    slug: 'dataTable',
    labels: {
        singular: 'Таблиця',
        plural: 'Таблиці',
    },
    fields: [
        {
            name: 'title',
            type: 'text',
            label: 'Заголовок таблиці',
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Опис / підзаголовок',
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'background',
                    type: 'select',
                    label: 'Фон секції',
                    defaultValue: 'transparent',
                    options: SECTION_BG_OPTIONS,
                },
                {
                    name: 'headerColor',
                    type: 'select',
                    label: 'Колір шапки таблиці',
                    defaultValue: 'blue',
                    options: COLOR_OPTIONS,
                },
            ],
        },
        {
            name: 'splitMultilineCells',
            type: 'checkbox',
            defaultValue: true,
            label: 'Розділяти рядки всередині клітинки лінією (Enter = новий підрядок)',
        },
        {
            name: 'tableData',
            type: 'json',
            label: 'Дані таблиці (JSON: { headers, rows })',
        },
    ],
}
