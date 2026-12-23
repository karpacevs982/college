import path from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import { buildConfig } from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { uk } from '@payloadcms/translations/languages/uk'

import { Articles } from './src/collections/Articles'
import { Courses } from './src/collections/Courses'
import { Documents } from './src/collections/Documents'
import { DocumentTrees } from './src/collections/DocumentTrees'
import { LinkLists } from './src/collections/LinkLists'
import { Media } from './src/collections/Media'
import { News } from './src/collections/News'
import { TreeNodes } from './src/collections/TreeNodes'
import { Users } from './src/collections/Users'
import { Footer } from './src/globals/Footer'
import { Navigation } from './src/globals/Navigation'
import { pageSlugToHref } from './src/lib/page-slug'

const dirname = path.dirname(fileURLToPath(import.meta.url))

// Вибір адаптера за схемою DATABASE_URI: postgres:// → Postgres, інакше SQLite.
// Так відкат на SQLite = просто зміна env (DATABASE_URI=file:...), без реверту коду.
const databaseUri = process.env.DATABASE_URI || 'file:./data/payload/cms.sqlite'
const isPostgres = /^postgres(ql)?:\/\//.test(databaseUri)

const db = isPostgres
    ? postgresAdapter({
          pool: { connectionString: databaseUri },
      })
    : sqliteAdapter({
          client: { url: databaseUri },
          push: true,
      })

export default buildConfig({
    secret: process.env.PAYLOAD_SECRET || 'CHANGE_ME_BEFORE_PROD',
    admin: {
        user: Users.slug,
        suppressHydrationWarning: true,
        components: {
            beforeNavLinks: ['@/components/cms/AdminNavSiteLink#AdminNavSiteLink'],
            afterNavLinks: ['@/components/cms/AdminNavSiteLink#AdminNavFooter'],
            beforeDashboard: ['@/components/cms/AdminSiteHub#AdminSiteHub'],
        },
        livePreview: {
            // Відносний URL → працює і в dev, і на проді без env. Можна задати
            // NEXT_PUBLIC_SERVER_URL, щоб зробити абсолютним.
            url: ({ data }) => {
                const path = pageSlugToHref(typeof data?.slug === 'string' ? data.slug : '')
                return `${process.env.NEXT_PUBLIC_SERVER_URL || ''}${path}?preview=true`
            },
            collections: ['articles'],
            breakpoints: [
                { label: 'Телефон', name: 'mobile', width: 390, height: 844 },
                { label: 'Планшет', name: 'tablet', width: 768, height: 1024 },
                { label: 'Десктоп', name: 'desktop', width: 1440, height: 900 },
            ],
        },
    },
    i18n: {
        supportedLanguages: { uk, en },
        fallbackLanguage: 'uk',
    },
    collections: [News, Articles, Courses, Documents, Media, DocumentTrees, TreeNodes, LinkLists, Users],
    globals: [Navigation, Footer],
    editor: lexicalEditor({}),
    sharp,
    db,
    typescript: {
        outputFile: path.resolve(dirname, 'src/payload-types.ts'),
    },
    routes: {
        api: '/api/payload',
        admin: '/admin',
    },
})
