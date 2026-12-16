import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const ContactsSection: Block = {
    slug: 'contactsSection',
    labels: {
        singular: 'Контакти підрозділів',
        plural: 'Контакти підрозділів',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'sectionIcon',
                    type: 'select',
                    defaultValue: 'Phone',
                    label: 'Іконка заголовка',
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
            defaultValue: 'Контакти',
            label: 'Заголовок секції',
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Опис під заголовком',
        },
        {
            name: 'departments',
            type: 'array',
            label: 'Картки підрозділів',
            labels: { singular: 'Підрозділ', plural: 'Підрозділи' },
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'title',
                            type: 'text',
                            required: true,
                            label: 'Назва підрозділу',
                        },
                        {
                            name: 'icon',
                            type: 'select',
                            defaultValue: 'Users',
                            label: 'Іконка',
                            options: ICON_OPTIONS,
                        },
                        {
                            name: 'color',
                            type: 'select',
                            defaultValue: 'blue',
                            label: 'Колір',
                            options: COLOR_OPTIONS,
                        },
                    ],
                },
                {
                    name: 'entries',
                    type: 'array',
                    label: 'Контактні особи / пункти',
                    labels: { singular: 'Запис', plural: 'Записи' },
                    fields: [
                        {
                            name: 'role',
                            type: 'text',
                            label: 'Посада / відділ',
                        },
                        {
                            name: 'person',
                            type: 'text',
                            label: 'П.І.Б.',
                        },
                        {
                            name: 'note',
                            type: 'text',
                            label: 'Додаткова примітка',
                        },
                        {
                            type: 'row',
                            fields: [
                                {
                                    name: 'phone',
                                    type: 'text',
                                    label: 'Телефон',
                                },
                                {
                                    name: 'email',
                                    type: 'text',
                                    label: 'Email',
                                },
                            ],
                        },
                    ],
                },
                {
                    name: 'footerNote',
                    type: 'textarea',
                    label: 'Текст внизу картки',
                },
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'ctaLabel',
                            type: 'text',
                            label: 'Кнопка — текст',
                        },
                        {
                            name: 'ctaHref',
                            type: 'text',
                            label: 'Кнопка — посилання (mailto: або URL)',
                        },
                    ],
                },
            ],
        },
        {
            name: 'showAddressBlock',
            type: 'checkbox',
            defaultValue: true,
            label: 'Показувати блок повної адреси та графіку роботи коледжу внизу',
        },
    ],
}
