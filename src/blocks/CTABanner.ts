import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS } from './shared-options'

export const CTABanner: Block = {
    slug: 'ctaBanner',
    labels: {
        singular: 'CTA-банер (заклик до дії)',
        plural: 'CTA-банери',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'style',
                    type: 'select',
                    label: 'Оформлення',
                    defaultValue: 'gradient',
                    options: [
                        { label: 'Градієнт на всю ширину', value: 'gradient' },
                        { label: 'Скруглена картка у контейнері', value: 'card' },
                        { label: 'Темний банер на всю ширину', value: 'dark' },
                    ],
                },
                {
                    name: 'accentColor',
                    type: 'select',
                    label: 'Колір фону',
                    defaultValue: 'blue',
                    options: COLOR_OPTIONS,
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'align',
                    type: 'select',
                    label: 'Вирівнювання',
                    defaultValue: 'center',
                    options: [
                        { label: 'По центру', value: 'center' },
                        { label: 'Ліворуч', value: 'left' },
                    ],
                },
                {
                    name: 'size',
                    type: 'select',
                    label: 'Висота банера',
                    defaultValue: 'normal',
                    options: [
                        { label: 'Компактний', value: 'compact' },
                        { label: 'Звичайний', value: 'normal' },
                        { label: 'Великий', value: 'large' },
                    ],
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'icon',
                    type: 'select',
                    label: 'Іконка зверху (необов’язково)',
                    options: ICON_OPTIONS,
                },
                {
                    name: 'badgeText',
                    type: 'text',
                    label: 'Бейдж над заголовком (необов’язково)',
                },
            ],
        },
        {
            name: 'title',
            type: 'text',
            required: true,
            label: 'Заголовок',
        },
        {
            name: 'subtitle',
            type: 'textarea',
            label: 'Підзаголовок / текст',
        },
        {
            name: 'buttons',
            type: 'array',
            label: 'Кнопки дій',
            labels: { singular: 'Кнопка', plural: 'Кнопки' },
            fields: [
                {
                    name: 'label',
                    type: 'text',
                    required: true,
                    label: 'Текст кнопки',
                },
                {
                    name: 'href',
                    type: 'text',
                    required: true,
                    label: 'Посилання (URL, mailto:, tel:)',
                },
                {
                    name: 'variant',
                    type: 'select',
                    defaultValue: 'solid',
                    label: 'Стиль кнопки',
                    options: [
                        { label: 'Біла (основна)', value: 'solid' },
                        { label: 'Прозора з рамкою', value: 'outline' },
                        { label: 'Темна', value: 'dark' },
                    ],
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'primaryLabel',
                    type: 'text',
                    label: 'Основна кнопка — текст',
                },
                {
                    name: 'primaryHref',
                    type: 'text',
                    label: 'Основна кнопка — посилання',
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'secondaryLabel',
                    type: 'text',
                    label: 'Друга кнопка — текст',
                },
                {
                    name: 'secondaryHref',
                    type: 'text',
                    label: 'Друга кнопка — посилання',
                },
            ],
        },
    ],
}
