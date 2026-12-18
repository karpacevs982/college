import type { CollectionConfig } from 'payload'

import { AccordionFAQ } from '../blocks/AccordionFAQ'
import { ButtonGroup } from '../blocks/ButtonGroup'
import { CardGrid } from '../blocks/CardGrid'
import { ContactsSection } from '../blocks/ContactsSection'
import { CTABanner } from '../blocks/CTABanner'
import { DataTable } from '../blocks/DataTable'
import { DocumentHub } from '../blocks/DocumentHub'
import { DynamicShowcase } from '../blocks/DynamicShowcase'
import { ExpandableCards } from '../blocks/ExpandableCards'
import { FeatureSplit } from '../blocks/FeatureSplit'
import { Gallery } from '../blocks/Gallery'
import { Heading } from '../blocks/Heading'
import { Hero } from '../blocks/Hero'
import { ImageBlock } from '../blocks/ImageBlock'
import { InfoBanner } from '../blocks/InfoBanner'
import { InfoCards } from '../blocks/InfoCards'
import { LinkList } from '../blocks/LinkList'
import { LinkListRef } from '../blocks/LinkListRef'
import { MediaTextList } from '../blocks/MediaTextList'
import { Paragraph } from '../blocks/Paragraph'
import { PartnersStrip } from '../blocks/PartnersStrip'
import { SidebarDirectory } from '../blocks/SidebarDirectory'
import { StatsCounter } from '../blocks/StatsCounter'
import { Testimonials } from '../blocks/Testimonials'
import { Youtube } from '../blocks/Youtube'
import { normalizePageSlug } from '../lib/page-slug'

// Колекція "Сторінки" — універсальний no-code page-builder для всього сайту.
// Slug колекції лишається 'articles' для сумісності з БД та LinkLists.targetArticle.
// Підтримує Головну сторінку (slug: 'home' -> '/') та вкладені URL (напр. 'students/new-page' -> '/students/new-page').
export const Articles: CollectionConfig = {
    slug: 'articles',
    labels: {
        singular: 'Сторінка',
        plural: 'Сторінки',
    },
    access: {
        read: () => true,
    },
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'slug', 'layoutMode', '_status'],
        group: 'Контент',
    },
    versions: {
        drafts: true,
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
                description: 'Оригінальний old_id з articles_v2 (заповнюється тільки при міграції).',
            },
        },
        {
            name: 'layoutMode',
            type: 'select',
            defaultValue: 'standard',
            required: true,
            label: 'Макет сторінки',
            options: [
                { label: 'Стандартна сторінка (крихти + авто-заголовок)', value: 'standard' },
                { label: 'Лендінг / На всю ширину (секції від краю до краю)', value: 'landing' },
            ],
            admin: {
                position: 'sidebar',
                description: '«Лендінг» — для Головної, «Про нас» та повноширинних сторінок без хлібних крихт.',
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
            label: 'URL-шлях (Slug)',
            admin: {
                description:
                    'Для Головної вкажіть "home" (або "/"). Можна створювати вкладені шляхи: напр. "about-us" або "students/new-page". Якщо пусто — згенерується із заголовка.',
            },
            hooks: {
                beforeValidate: [
                    ({ value, data }) => {
                        if (value && typeof value === 'string' && value.trim()) {
                            return normalizePageSlug(value)
                        }
                        if (data?.title) return normalizePageSlug(String(data.title))
                        return value
                    },
                ],
            },
        },
        {
            name: 'parent',
            type: 'relationship',
            relationTo: 'articles',
            hasMany: false,
            label: 'Батьківська сторінка',
            admin: {
                position: 'sidebar',
                description: 'Необовʼязково. Для хлібних крихт (breadcrumbs) на стандартних сторінках.',
            },
        },
        {
            name: 'excerpt',
            type: 'textarea',
            label: 'Короткий опис',
        },
        {
            name: 'coverImage',
            type: 'upload',
            relationTo: 'media',
            label: 'Головне зображення',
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
            name: 'publishedAt',
            type: 'date',
            label: 'Дата публікації',
            defaultValue: () => new Date(),
            admin: {
                position: 'sidebar',
                date: {
                    pickerAppearance: 'dayAndTime',
                    displayFormat: 'dd.MM.yyyy HH:mm',
                },
            },
        },
        {
            name: 'content',
            type: 'blocks',
            label: 'Контент сторінки (блоки)',
            blocks: [
                Hero,
                DocumentHub,
                SidebarDirectory,
                ExpandableCards,
                StatsCounter,
                FeatureSplit,
                CardGrid,
                CTABanner,
                DynamicShowcase,
                ContactsSection,
                Testimonials,
                PartnersStrip,
                AccordionFAQ,
                MediaTextList,
                DataTable,
                InfoCards,
                ButtonGroup,
                Heading,
                Paragraph,
                InfoBanner,
                ImageBlock,
                Gallery,
                Youtube,
                LinkList,
                LinkListRef,
            ],
        },
        {
            name: 'seo',
            type: 'group',
            label: 'SEO',
            admin: {
                position: 'sidebar',
            },
            fields: [
                {
                    name: 'metaTitle',
                    type: 'text',
                    label: 'Meta title',
                    admin: {
                        description: 'Якщо пусто — використається заголовок сторінки.',
                    },
                },
                {
                    name: 'metaDescription',
                    type: 'textarea',
                    label: 'Meta description',
                },
            ],
        },
    ],
}
