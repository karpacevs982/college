import type { Block } from 'payload'

import { ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const SidebarDirectory: Block = {
    slug: 'sidebarDirectory',
    labels: {
        singular: 'Бокові вкладки (розділи)',
        plural: 'Бокові вкладки',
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
            name: 'showSearch',
            type: 'checkbox',
            defaultValue: true,
            label: 'Показувати рядок пошуку по вкладках і матеріалах',
        },
        {
            name: 'tabs',
            type: 'array',
            label: 'Вкладки (розділи)',
            labels: { singular: 'Вкладка', plural: 'Вкладки' },
            minRows: 1,
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'title',
                            type: 'text',
                            required: true,
                            label: 'Назва вкладки',
                        },
                        {
                            name: 'icon',
                            type: 'select',
                            defaultValue: 'Folder',
                            label: 'Іконка',
                            options: ICON_OPTIONS,
                        },
                        {
                            name: 'badge',
                            type: 'text',
                            label: 'Бейдж (необов’язково)',
                        },
                    ],
                },
                {
                    name: 'description',
                    type: 'textarea',
                    label: 'Короткий опис вкладки',
                },
                {
                    name: 'href',
                    type: 'text',
                    label: 'Перехід на сторінку при натисканні (необов’язково)',
                    admin: {
                        description:
                            'Якщо заповнено — клік по вкладці одразу відкриє цю сторінку (напр. /about-us/administration).',
                    },
                },
                {
                    name: 'items',
                    type: 'array',
                    label: 'Підрозділи / посилання / файли',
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
                                    name: 'tag',
                                    type: 'text',
                                    label: 'Тег (напр. ОПП, PDF)',
                                },
                            ],
                        },
                        {
                            name: 'description',
                            type: 'textarea',
                            label: 'Короткий опис (необов’язково)',
                        },
                        {
                            name: 'href',
                            type: 'text',
                            label: 'Посилання або /documents/ID',
                        },
                        {
                            name: 'subLinks',
                            type: 'array',
                            label: 'Вкладені файли / посилання (3-й рівень)',
                            labels: { singular: 'Файл / посилання', plural: 'Файли / посилання' },
                            fields: [
                                {
                                    type: 'row',
                                    fields: [
                                        {
                                            name: 'label',
                                            type: 'text',
                                            required: true,
                                            label: 'Назва файлу або посилання',
                                        },
                                        {
                                            name: 'href',
                                            type: 'text',
                                            required: true,
                                            label: 'URL або /documents/ID',
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
}
