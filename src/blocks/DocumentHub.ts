import type { Block } from 'payload'

export const DocumentHub: Block = {
    slug: 'documentHub',
    labels: {
        singular: 'Сторінка документів (папки + перегляд)',
        plural: 'Сторінки документів',
    },
    fields: [
        {
            name: 'title',
            type: 'text',
            label: 'Заголовок сторінки',
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Короткий опис',
        },
        {
            name: 'backLabel',
            type: 'text',
            defaultValue: 'Назад',
            label: 'Текст кнопки «Назад»',
        },
        {
            name: 'backHref',
            type: 'text',
            label: 'Посилання кнопки «Назад»',
        },
        {
            name: 'showSearch',
            type: 'checkbox',
            defaultValue: true,
            label: 'Показувати пошук по документах',
        },
        {
            name: 'tree',
            type: 'json',
            label: 'Багаторівневе дерево папок і документів',
        },
        {
            name: 'folders',
            type: 'array',
            label: 'Папки з документами',
            labels: { singular: 'Папка', plural: 'Папки' },
            fields: [
                {
                    name: 'title',
                    type: 'text',
                    required: true,
                    label: 'Назва папки',
                },
                {
                    name: 'defaultOpen',
                    type: 'checkbox',
                    defaultValue: true,
                    label: 'Відкрита за замовчуванням',
                },
                {
                    name: 'items',
                    type: 'array',
                    label: 'Документи в папці',
                    labels: { singular: 'Документ', plural: 'Документи' },
                    fields: [
                        {
                            name: 'title',
                            type: 'text',
                            required: true,
                            label: 'Назва документа',
                        },
                        {
                            name: 'href',
                            type: 'text',
                            required: true,
                            label: 'Посилання на документ',
                        },
                        {
                            name: 'tag',
                            type: 'text',
                            label: 'Формат / бейдж (PDF, Word, Excel, PPT)',
                        },
                    ],
                },
            ],
        },
    ],
}
