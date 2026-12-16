import type { Block } from 'payload'

import { ICON_OPTIONS } from './shared-options'

export const PartnersStrip: Block = {
    slug: 'partnersStrip',
    labels: {
        singular: 'Партнери та акредитація',
        plural: 'Партнери та акредитація',
    },
    fields: [
        {
            type: 'row',
            fields: [
                {
                    name: 'badgeText',
                    type: 'text',
                    defaultValue: 'Акредитація та партнери',
                    label: 'Заголовок стрічки',
                },
                {
                    name: 'badgeIcon',
                    type: 'select',
                    defaultValue: 'ShieldCheck',
                    label: 'Іконка',
                    options: ICON_OPTIONS,
                },
            ],
        },
        {
            name: 'items',
            type: 'array',
            label: 'Партнери / організації',
            labels: { singular: 'Партнер', plural: 'Партнери' },
            minRows: 1,
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'label',
                            type: 'text',
                            required: true,
                            label: 'Назва',
                        },
                        {
                            name: 'href',
                            type: 'text',
                            label: 'Посилання (необов’язково)',
                        },
                    ],
                },
            ],
        },
    ],
}
