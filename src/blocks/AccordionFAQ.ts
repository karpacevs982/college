import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const AccordionFAQ: Block = {
    slug: 'accordionFaq',
    labels: {
        singular: 'Акордеон (списки / розкладні розділи)',
        plural: 'Акордеони',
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
                    name: 'accentColor',
                    type: 'select',
                    defaultValue: 'blue',
                    label: 'Колір іконки',
                    options: COLOR_OPTIONS,
                },
                {
                    name: 'background',
                    type: 'select',
                    defaultValue: 'transparent',
                    label: 'Фон секції',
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
            label: 'Підзаголовок',
        },
        {
            name: 'items',
            type: 'array',
            label: 'Пункти акордеона',
            labels: { singular: 'Пункт', plural: 'Пункти' },
            minRows: 1,
            fields: [
                {
                    name: 'question',
                    type: 'text',
                    required: true,
                    label: 'Заголовок пункту / розділу',
                },
                {
                    name: 'defaultOpen',
                    type: 'checkbox',
                    defaultValue: false,
                    label: 'Відкритий за замовчуванням',
                },
                {
                    name: 'links',
                    type: 'array',
                    label: 'Записи (документи, новини, посилання)',
                    labels: { singular: 'Запис', plural: 'Записи' },
                    fields: [
                        {
                            name: 'label',
                            type: 'text',
                            required: true,
                            label: 'Назва запису',
                        },
                        {
                            name: 'href',
                            type: 'text',
                            required: false,
                            label: 'Посилання (необов’язково)',
                        },
                        {
                            name: 'kind',
                            type: 'select',
                            defaultValue: 'link',
                            label: 'Тип запису',
                            options: [
                                { label: 'Посилання / сторінка', value: 'link' },
                                { label: 'Документ', value: 'document' },
                                { label: 'Новина', value: 'news' },
                            ],
                        },
                    ],
                },
                {
                    name: 'answer',
                    type: 'richText',
                    required: false,
                    label: 'Додатковий текст (необов’язково)',
                },
            ],
        },
    ],
}
