import type { Block } from 'payload'

import { SECTION_BG_OPTIONS } from './shared-options'

export const MediaTextList: Block = {
    slug: 'mediaTextList',
    labels: {
        singular: 'Фото + текст (список)',
        plural: 'Фото + текст',
    },
    fields: [
        {
            name: 'title',
            type: 'text',
            label: 'Заголовок секції',
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Підзаголовок / опис',
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'imagePosition',
                    type: 'select',
                    label: 'Позиція фото',
                    defaultValue: 'left',
                    options: [
                        { label: 'Фото ліворуч', value: 'left' },
                        { label: 'Фото праворуч', value: 'right' },
                    ],
                },
                {
                    name: 'imageFit',
                    type: 'select',
                    label: 'Формат фото',
                    defaultValue: 'cover',
                    options: [
                        { label: 'Портрет / заповнити (3:4)', value: 'cover' },
                        { label: 'Без обрізки (як є)', value: 'contain' },
                    ],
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
            name: 'items',
            type: 'array',
            required: true,
            minRows: 1,
            label: 'Записи',
            labels: {
                singular: 'Запис',
                plural: 'Записи',
            },
            fields: [
                {
                    name: 'media',
                    type: 'upload',
                    relationTo: 'media',
                    label: 'Фотографія',
                },
                {
                    name: 'externalUrl',
                    type: 'text',
                    label: 'Або посилання на фото (URL / шлях)',
                },
                {
                    name: 'badge',
                    type: 'text',
                    label: 'Посада / мітка',
                },
                {
                    name: 'title',
                    type: 'text',
                    required: true,
                    label: 'Заголовок / ПІБ',
                },
                {
                    name: 'subtitle',
                    type: 'text',
                    label: 'Звання / підзаголовок',
                },
                {
                    name: 'description',
                    type: 'textarea',
                    label: 'Текст / опис',
                },
            ],
        },
    ],
}
