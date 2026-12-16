import type { Block } from 'payload'

import { COLOR_OPTIONS, ICON_OPTIONS, SECTION_BG_OPTIONS } from './shared-options'

export const FeatureSplit: Block = {
    slug: 'featureSplit',
    labels: {
        singular: 'Переваги (текст + фото)',
        plural: 'Переваги (текст + фото)',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'badgeText',
                    type: 'text',
                    label: 'Бейдж над заголовком',
                },
                {
                    name: 'badgeIcon',
                    type: 'select',
                    label: 'Іконка бейджа',
                    options: ICON_OPTIONS,
                },
                {
                    name: 'accentColor',
                    type: 'select',
                    label: 'Колір акцентів',
                    defaultValue: 'blue',
                    options: COLOR_OPTIONS,
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'imagePosition',
                    type: 'select',
                    label: 'Розташування фото',
                    defaultValue: 'right',
                    options: [
                        { label: 'Праворуч', value: 'right' },
                        { label: 'Ліворуч', value: 'left' },
                    ],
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
            name: 'title',
            type: 'text',
            required: true,
            label: 'Заголовок',
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Опис',
        },
        {
            name: 'bullets',
            type: 'array',
            label: 'Перелік переваг (з галочками)',
            labels: { singular: 'Пункт', plural: 'Пункти' },
            fields: [
                {
                    name: 'text',
                    type: 'text',
                    required: true,
                    label: 'Текст пункту',
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'ctaLabel',
                    type: 'text',
                    label: 'Текст кнопки',
                },
                {
                    name: 'ctaHref',
                    type: 'text',
                    label: 'Посилання кнопки',
                },
            ],
        },
        {
            name: 'images',
            type: 'array',
            label: 'Фотографії (1 фото або колаж до 4 фото)',
            labels: { singular: 'Фото', plural: 'Фото' },
            maxRows: 4,
            fields: [
                {
                    name: 'media',
                    type: 'upload',
                    relationTo: 'media',
                    label: 'Зображення з Медіа',
                },
                {
                    name: 'externalUrl',
                    type: 'text',
                    label: 'Або шлях до фото (напр. /avia-park.jpg)',
                },
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'alt',
                            type: 'text',
                            label: 'Підпис (alt)',
                        },
                        {
                            name: 'bgColor',
                            type: 'text',
                            label: 'Фон картки (необов’язково, напр. #0D8044)',
                        },
                        {
                            name: 'fit',
                            type: 'select',
                            label: 'Масштабування',
                            defaultValue: 'cover',
                            options: [
                                { label: 'Заповнити (cover)', value: 'cover' },
                                { label: 'Вмістити цілком (contain)', value: 'contain' },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
}
