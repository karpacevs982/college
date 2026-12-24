import type { Block } from 'payload'

export const Paragraph: Block = {
    slug: 'paragraph',
    labels: {
        singular: 'Параграф',
        plural: 'Параграфи',
    },
    fields: [
        {
            name: 'content',
            type: 'richText',
            required: true,
        },
        {
            name: 'sideActionsData',
            type: 'textarea',
            label: 'Бічні кнопки / посилання (JSON)',
            admin: {
                description:
                    'Кнопки, документи, новини або переходи ліворуч/праворуч з обтіканням тексту.',
            },
        },
    ],
}
