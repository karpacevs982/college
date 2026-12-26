import path from 'path'
import { fileURLToPath } from 'url'
import type { CollectionConfig } from 'payload'
import { getDocumentCategoryOptions } from '../lib/document-categories'
import { archiveExistingDocumentFile } from '../lib/document-archive'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export const Documents: CollectionConfig = {
    slug: 'documents',
    labels: {
        singular: 'Документ',
        plural: 'Документи',
    },
    access: {
        read: () => true,
    },
    hooks: {
        beforeOperation: [
            async ({ args, operation, req }) => {
                if (operation !== 'update') return args
                const incomingFile = req?.file || (args as { file?: unknown }).file
                if (!incomingFile) return args

                const docId = (args as { id?: number | string }).id
                if (docId == null) return args

                try {
                    const existing = (await req.payload.findByID({
                        collection: 'documents',
                        id: docId,
                        depth: 0,
                        overrideAccess: true,
                    })) as unknown as { filename?: string | null } | null

                    if (existing?.filename) {
                        await archiveExistingDocumentFile(docId, existing.filename)
                    }
                } catch (err) {
                    console.error('[Documents.beforeOperation] failed to archive previous file:', err)
                }

                return args
            },
        ],
    },
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'category', 'publishedAt'],
        group: 'Файли та документи',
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
                description: 'Оригінальний old_id з articles_v2 (заповнюється лише при міграції).',
            },
        },
        {
            name: 'title',
            type: 'text',
            required: true,
            label: 'Назва',
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Короткий опис',
        },
        {
            name: 'category',
            type: 'select',
            hasMany: true,
            required: true,
            index: true,
            label: 'Категорії',
            options: getDocumentCategoryOptions(),
        },
        {
            name: 'subcategory',
            type: 'text',
            label: 'Підкатегорія (legacy hub titles)',
            index: true,
            admin: {
                description: 'Оригінальні назви розділів зі старого сайту, через "; ". Для пошуку.',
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
                    pickerAppearance: 'dayOnly',
                    displayFormat: 'dd.MM.yyyy',
                },
            },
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
        {
            name: 'archiveVersions',
            type: 'ui',
            admin: {
                components: {
                    Field: '@/components/cms/AdminDocumentArchiveField#AdminDocumentArchiveField',
                },
            },
        },
    ],
    upload: {
        staticDir: process.env.UPLOADS_DIR
            ? path.join(process.env.UPLOADS_DIR, 'payload/documents')
            : path.resolve(dirname, '../../data/uploads/payload/documents'),
        mimeTypes: [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ],
    },
}
