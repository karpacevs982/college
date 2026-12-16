import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS } from './shared-options'

export const Hero: Block = {
    slug: 'hero',
    labels: {
        singular: 'Героблок (банер)',
        plural: 'Героблоки',
    },
    fields: [
        {
            name: 'variant',
            type: 'select',
            label: 'Вигляд',
            defaultValue: 'gradient',
            required: true,
            options: [
                { label: 'Повноекранний (як на Головній)', value: 'fullscreen' },
                { label: 'Градієнт на всю ширину (як Про нас)', value: 'gradient' },
                { label: 'Фонове зображення', value: 'image' },
                { label: 'Мінімалістичний (у контейнері)', value: 'minimal' },
            ],
        },
        {
            name: 'badgeText',
            type: 'text',
            label: 'Надзаголовок (бейдж)',
            admin: {
                description: 'Напр. «Криворізький фаховий коледж · КАІ / НАУ»',
            },
        },
        {
            name: 'badgeIcon',
            type: 'select',
            label: 'Іконка секції / бейджа',
            options: ICON_OPTIONS,
        },
        {
            name: 'title',
            type: 'text',
            label: 'Заголовок (H1)',
        },
        {
            name: 'subtitle',
            type: 'textarea',
            label: 'Підзаголовок',
        },
        {
            name: 'accentColor',
            type: 'select',
            label: 'Колір-акцент',
            defaultValue: 'blue',
            options: COLOR_OPTIONS,
            admin: {
                description: 'Для вигляду «Градієнт» або «Мінімалістичний».',
                condition: (_, siblingData) =>
                    siblingData?.variant === 'gradient' || siblingData?.variant === 'minimal',
            },
        },
        {
            name: 'backgroundImage',
            type: 'upload',
            relationTo: 'media',
            label: 'Фонове зображення (з Медіа)',
            admin: {
                condition: (_, siblingData) =>
                    siblingData?.variant === 'image' || siblingData?.variant === 'fullscreen',
            },
        },
        {
            name: 'externalImageUrl',
            type: 'text',
            label: 'Або шлях до фото (напр. /hero-contact-us.webp)',
            admin: {
                description: 'Використовується, якщо не вибрано файл із Медіа.',
                condition: (_, siblingData) =>
                    siblingData?.variant === 'image' || siblingData?.variant === 'fullscreen',
            },
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'ctaLabel',
                    type: 'text',
                    label: 'Основна кнопка — текст',
                },
                {
                    name: 'ctaHref',
                    type: 'text',
                    label: 'Основна кнопка — посилання',
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'secondaryCtaLabel',
                    type: 'text',
                    label: 'Друга кнопка — текст',
                },
                {
                    name: 'secondaryCtaHref',
                    type: 'text',
                    label: 'Друга кнопка — посилання',
                },
            ],
        },
        {
            name: 'badges',
            type: 'array',
            label: 'Плашки-мітки під описом',
            labels: { singular: 'Мітка', plural: 'Мітки' },
            admin: {
                description: 'Напр. «8 місяців навчання», «До 10 додаткових балів».',
            },
            fields: [
                {
                    name: 'text',
                    type: 'text',
                    required: true,
                    label: 'Текст мітки',
                },
            ],
        },
        {
            name: 'highlights',
            type: 'array',
            label: 'Картки-акценти внизу банера',
            labels: { singular: 'Акцент', plural: 'Акценти' },
            maxRows: 4,
            admin: {
                description: 'Скляні картки внизу повноекранного банера (до 4 шт.).',
                condition: (_, siblingData) => siblingData?.variant === 'fullscreen',
            },
            fields: [
                {
                    name: 'value',
                    type: 'text',
                    required: true,
                    label: 'Значення (напр. з 1951)',
                },
                {
                    name: 'label',
                    type: 'text',
                    required: true,
                    label: 'Підпис',
                },
            ],
        },
    ],
}
