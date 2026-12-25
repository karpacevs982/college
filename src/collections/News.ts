import type { CollectionConfig } from 'payload'

import { ButtonGroup } from '../blocks/ButtonGroup'
import { DataTable } from '../blocks/DataTable'
import { Gallery } from '../blocks/Gallery'
import { Heading } from '../blocks/Heading'
import { ImageBlock } from '../blocks/ImageBlock'
import { LinkList } from '../blocks/LinkList'
import { Paragraph } from '../blocks/Paragraph'
import { Youtube } from '../blocks/Youtube'
import { invalidateServerCache } from '../lib/server-cache'

function slugify(input: string): string {
    return input
        .toLowerCase()
        .trim()
        .replace(/['"`]/g, '')
        .replace(/[^a-z0-9Ѐ-ӿ]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

function unwrapMediaId(value: unknown): number | null {
    if (value == null) return null
    if (typeof value === 'object' && 'id' in value) {
        const n = Number((value as { id?: unknown }).id)
        return Number.isFinite(n) && n > 0 ? n : null
    }
    const n = Number(value)
    return Number.isFinite(n) && n > 0 ? n : null
}

function extractNewsMediaIds(data: Record<string, unknown> | undefined): number[] {
    if (!data) return []
    const ids = new Set<number>()

    const coverId = unwrapMediaId(data.coverImage)
    if (coverId) ids.add(coverId)

    const content = data.content
    if (Array.isArray(content)) {
        for (const raw of content) {
            if (!raw || typeof raw !== 'object') continue
            const block = raw as Record<string, unknown>
            if (block.blockType === 'image') {
                const id = unwrapMediaId(block.media)
                if (id) ids.add(id)
            } else if (block.blockType === 'gallery' && Array.isArray(block.images)) {
                for (const item of block.images) {
                    if (!item || typeof item !== 'object') continue
                    const id = unwrapMediaId((item as Record<string, unknown>).media)
                    if (id) ids.add(id)
                }
            }
        }
    }

    return Array.from(ids)
}

export const News: CollectionConfig = {
    slug: 'news',
    labels: {
        singular: 'Новина',
        plural: 'Новини',
    },
    access: {
        read: () => true,
    },
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'publishedAt', '_status'],
        group: 'Контент',
    },
    versions: {
        drafts: true,
    },
    hooks: {
        beforeChange: [
            ({ data, originalDoc }) => {
                if (!data || typeof data !== 'object') return data
                const isLibTag = (t: string) => /^(library|бібліотека|библиотека)$/i.test(t.trim())
                const rawTags = Array.isArray(data.tags)
                    ? (data.tags as Array<{ tag?: string | null }>)
                    : []
                const hasLib = rawTags.some((item) => isLibTag(String(item?.tag ?? '')))
                const prevChecked = Boolean(
                    (originalDoc as { duplicateToLibrary?: boolean } | undefined)?.duplicateToLibrary,
                )

                if (data.duplicateToLibrary === true) {
                    if (!hasLib) {
                        data.tags = [...rawTags, { tag: 'library' }]
                    }
                } else if (data.duplicateToLibrary === false && prevChecked) {
                    data.tags = rawTags.filter((item) => !isLibTag(String(item?.tag ?? '')))
                } else if (data.duplicateToLibrary === undefined && hasLib) {
                    data.duplicateToLibrary = true
                }

                return data
            },
        ],
        afterChange: [
            () => {
                invalidateServerCache('pages:')
            },
        ],
        afterDelete: [
            () => {
                invalidateServerCache('pages:')
            },
        ],
    },
    fields: [
        {
            name: 'legacyId',
            type: 'number',
            unique: true,
            index: true,
            label: 'Legacy ID',
            admin: {
                position: 'sidebar',
                readOnly: true,
                description: 'Оригінальний ID новини зі старої системи (заповнюється тільки при міграції).',
            },
        },
        {
            name: 'fileImporter',
            type: 'ui',
            admin: {
                components: {
                    Field: '@/components/cms/AdminNewsImportField#AdminNewsImportField',
                },
            },
        },
        {
            name: 'title',
            type: 'text',
            required: true,
            label: 'Заголовок',
        },
        {
            name: 'slug',
            type: 'text',
            required: true,
            unique: true,
            index: true,
            label: 'Slug',
            admin: {
                description: 'URL-частина: /news/<slug>. Якщо лишити пустим — згенерується із заголовка.',
            },
            hooks: {
                beforeValidate: [
                    ({ value, data }) => {
                        if (value && typeof value === 'string' && value.trim()) return value
                        if (data?.title) return slugify(String(data.title))
                        return value
                    },
                ],
            },
        },
        {
            name: 'excerpt',
            type: 'textarea',
            label: 'Короткий опис',
        },
        {
            name: 'tags',
            type: 'array',
            label: 'Теги',
            labels: { singular: 'Тег', plural: 'Теги' },
            fields: [
                {
                    name: 'tag',
                    type: 'text',
                    required: true,
                },
            ],
        },
        {
            name: 'duplicateToLibrary',
            type: 'checkbox',
            defaultValue: false,
            label: 'Дублювати в «Новини бібліотеки»',
            admin: {
                description:
                    'При збереженні автоматично додається тег «library» — новина з’явиться і в загальній стрічці, і в блоці «Новини бібліотеки».',
            },
        },
        {
            name: 'publishedAt',
            type: 'date',
            required: true,
            label: 'Дата публікації',
            defaultValue: () => new Date(),
            admin: {
                date: {
                    pickerAppearance: 'dayAndTime',
                    displayFormat: 'dd.MM.yyyy HH:mm',
                },
            },
        },
        {
            name: 'coverImage',
            type: 'upload',
            relationTo: 'media',
            label: 'Зображення банера',
            admin: {
                description:
                    'Використовується лише як обкладинка/банер у списку новин (всередині відкритої новини не показується).',
            },
            filterOptions: ({ data }) => {
                const ids = extractNewsMediaIds(data as Record<string, unknown> | undefined)
                if (ids.length === 0) return true
                return {
                    id: {
                        in: ids,
                    },
                }
            },
        },
        {
            name: 'content',
            type: 'blocks',
            label: 'Контент',
            blocks: [Paragraph, Heading, ImageBlock, Gallery, Youtube, LinkList, ButtonGroup, DataTable],
        },
        {
            name: 'usageTracker',
            type: 'ui',
            admin: {
                components: {
                    Field: '@/components/cms/AdminUsageField#AdminUsageField',
                },
            },
        },
    ],
}
