import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@libsql/client'

function readDatabaseUri() {
    if (process.env.DATABASE_URI) {
        return process.env.DATABASE_URI
    }
    const envPath = path.resolve(process.cwd(), '.env')
    if (fs.existsSync(envPath)) {
        const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
        for (const raw of lines) {
            const line = raw.trim()
            if (!line || line.startsWith('#')) continue
            const eq = line.indexOf('=')
            if (eq === -1) continue
            const key = line.slice(0, eq).trim()
            let val = line.slice(eq + 1).trim()
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.slice(1, -1)
            }
            if (key === 'DATABASE_URI' && val) {
                return val
            }
        }
    }
    return 'file:./data/payload/cms.sqlite'
}

const dbUrl = readDatabaseUri()
const filePath = dbUrl.startsWith('file:') ? path.resolve(process.cwd(), dbUrl.slice(5)) : null

if (filePath && !fs.existsSync(filePath)) {
    console.log(`[sync-sqlite-schema] Файл БД ще не існує (${filePath}) — пропуск.`)
    process.exit(0)
}

const db = createClient({ url: dbUrl })

const createStatements = [
    // Hero background slideshow
    `CREATE TABLE IF NOT EXISTS articles_blocks_hero_background_images (
        _order integer NOT NULL,
        _parent_id text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        media_id integer,
        external_url text,
        FOREIGN KEY (media_id) REFERENCES media(id) ON UPDATE no action ON DELETE set null,
        FOREIGN KEY (_parent_id) REFERENCES articles_blocks_hero(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _articles_v_blocks_hero_background_images (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        media_id integer,
        external_url text,
        _uuid text,
        FOREIGN KEY (media_id) REFERENCES media(id) ON UPDATE no action ON DELETE set null,
        FOREIGN KEY (_parent_id) REFERENCES _articles_v_blocks_hero(id) ON UPDATE no action ON DELETE cascade
    )`,

    // MediaTextList block
    `CREATE TABLE IF NOT EXISTS articles_blocks_media_text_list (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        title text,
        description text,
        image_position text DEFAULT 'left',
        image_fit text DEFAULT 'cover',
        background text DEFAULT 'transparent',
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES articles(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS articles_blocks_media_text_list_items (
        _order integer NOT NULL,
        _parent_id text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        media_id integer,
        external_url text,
        badge text,
        title text,
        subtitle text,
        description text,
        FOREIGN KEY (media_id) REFERENCES media(id) ON UPDATE no action ON DELETE set null,
        FOREIGN KEY (_parent_id) REFERENCES articles_blocks_media_text_list(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _articles_v_blocks_media_text_list (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        title text,
        description text,
        image_position text DEFAULT 'left',
        image_fit text DEFAULT 'cover',
        background text DEFAULT 'transparent',
        _uuid text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES _articles_v(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _articles_v_blocks_media_text_list_items (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        media_id integer,
        external_url text,
        badge text,
        title text,
        subtitle text,
        description text,
        _uuid text,
        FOREIGN KEY (media_id) REFERENCES media(id) ON UPDATE no action ON DELETE set null,
        FOREIGN KEY (_parent_id) REFERENCES _articles_v_blocks_media_text_list(id) ON UPDATE no action ON DELETE cascade
    )`,

    // DataTable block
    `CREATE TABLE IF NOT EXISTS articles_blocks_data_table (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        title text,
        description text,
        background text DEFAULT 'transparent',
        header_color text DEFAULT 'blue',
        split_multiline_cells integer DEFAULT true,
        table_data text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES articles(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _articles_v_blocks_data_table (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        title text,
        description text,
        background text DEFAULT 'transparent',
        header_color text DEFAULT 'blue',
        split_multiline_cells integer DEFAULT true,
        table_data text,
        _uuid text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES _articles_v(id) ON UPDATE no action ON DELETE cascade
    )`,

    // Indexes for DataTable
    `CREATE INDEX IF NOT EXISTS articles_blocks_data_table_order_idx ON articles_blocks_data_table (_order)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_data_table_parent_id_idx ON articles_blocks_data_table (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_data_table_path_idx ON articles_blocks_data_table (_path)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_data_table_order_idx ON _articles_v_blocks_data_table (_order)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_data_table_parent_id_idx ON _articles_v_blocks_data_table (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_data_table_path_idx ON _articles_v_blocks_data_table (_path)`,

    // ButtonGroup block (Articles + News)
    `CREATE TABLE IF NOT EXISTS articles_blocks_button_group (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        align text DEFAULT 'center',
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES articles(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS articles_blocks_button_group_buttons (
        _order integer NOT NULL,
        _parent_id text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        label text,
        href text,
        color text DEFAULT 'blue',
        variant text DEFAULT 'solid',
        FOREIGN KEY (_parent_id) REFERENCES articles_blocks_button_group(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _articles_v_blocks_button_group (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        align text DEFAULT 'center',
        _uuid text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES _articles_v(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _articles_v_blocks_button_group_buttons (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        label text,
        href text,
        color text DEFAULT 'blue',
        variant text DEFAULT 'solid',
        _uuid text,
        FOREIGN KEY (_parent_id) REFERENCES _articles_v_blocks_button_group(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS news_blocks_button_group (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        align text DEFAULT 'center',
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES news(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS news_blocks_button_group_buttons (
        _order integer NOT NULL,
        _parent_id text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        label text,
        href text,
        color text DEFAULT 'blue',
        variant text DEFAULT 'solid',
        FOREIGN KEY (_parent_id) REFERENCES news_blocks_button_group(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _news_v_blocks_button_group (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        align text DEFAULT 'center',
        _uuid text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES _news_v(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _news_v_blocks_button_group_buttons (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        label text,
        href text,
        color text DEFAULT 'blue',
        variant text DEFAULT 'solid',
        _uuid text,
        FOREIGN KEY (_parent_id) REFERENCES _news_v_blocks_button_group(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_button_group_order_idx ON articles_blocks_button_group (_order)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_button_group_parent_id_idx ON articles_blocks_button_group (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_button_group_path_idx ON articles_blocks_button_group (_path)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_button_group_buttons_order_idx ON articles_blocks_button_group_buttons (_order)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_button_group_buttons_parent_id_idx ON articles_blocks_button_group_buttons (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_button_group_order_idx ON _articles_v_blocks_button_group (_order)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_button_group_parent_id_idx ON _articles_v_blocks_button_group (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_button_group_path_idx ON _articles_v_blocks_button_group (_path)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_button_group_buttons_order_idx ON _articles_v_blocks_button_group_buttons (_order)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_button_group_buttons_parent_id_idx ON _articles_v_blocks_button_group_buttons (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS news_blocks_button_group_order_idx ON news_blocks_button_group (_order)`,
    `CREATE INDEX IF NOT EXISTS news_blocks_button_group_parent_id_idx ON news_blocks_button_group (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS news_blocks_button_group_path_idx ON news_blocks_button_group (_path)`,
    `CREATE INDEX IF NOT EXISTS news_blocks_button_group_buttons_order_idx ON news_blocks_button_group_buttons (_order)`,
    `CREATE INDEX IF NOT EXISTS news_blocks_button_group_buttons_parent_id_idx ON news_blocks_button_group_buttons (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_button_group_order_idx ON _news_v_blocks_button_group (_order)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_button_group_parent_id_idx ON _news_v_blocks_button_group (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_button_group_path_idx ON _news_v_blocks_button_group (_path)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_button_group_buttons_order_idx ON _news_v_blocks_button_group_buttons (_order)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_button_group_buttons_parent_id_idx ON _news_v_blocks_button_group_buttons (_parent_id)`,

    // DataTable block for News
    `CREATE TABLE IF NOT EXISTS news_blocks_data_table (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        title text,
        description text,
        background text DEFAULT 'transparent',
        header_color text DEFAULT 'blue',
        split_multiline_cells integer DEFAULT true,
        table_data text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES news(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _news_v_blocks_data_table (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        title text,
        description text,
        background text DEFAULT 'transparent',
        header_color text DEFAULT 'blue',
        split_multiline_cells integer DEFAULT true,
        table_data text,
        _uuid text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES _news_v(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE INDEX IF NOT EXISTS news_blocks_data_table_order_idx ON news_blocks_data_table (_order)`,
    `CREATE INDEX IF NOT EXISTS news_blocks_data_table_parent_id_idx ON news_blocks_data_table (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS news_blocks_data_table_path_idx ON news_blocks_data_table (_path)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_data_table_order_idx ON _news_v_blocks_data_table (_order)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_data_table_parent_id_idx ON _news_v_blocks_data_table (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS _news_v_blocks_data_table_path_idx ON _news_v_blocks_data_table (_path)`,

    // InfoCards block for Articles
    `CREATE TABLE IF NOT EXISTS articles_blocks_info_cards (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id text PRIMARY KEY NOT NULL,
        section_icon text,
        section_color text DEFAULT 'blue',
        background text DEFAULT 'transparent',
        title text,
        description text,
        columns text DEFAULT '1',
        align text DEFAULT 'center',
        cards_data text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES articles(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE TABLE IF NOT EXISTS _articles_v_blocks_info_cards (
        _order integer NOT NULL,
        _parent_id integer NOT NULL,
        _path text NOT NULL,
        id integer PRIMARY KEY NOT NULL,
        section_icon text,
        section_color text DEFAULT 'blue',
        background text DEFAULT 'transparent',
        title text,
        description text,
        columns text DEFAULT '1',
        align text DEFAULT 'center',
        cards_data text,
        _uuid text,
        block_name text,
        FOREIGN KEY (_parent_id) REFERENCES _articles_v(id) ON UPDATE no action ON DELETE cascade
    )`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_info_cards_order_idx ON articles_blocks_info_cards (_order)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_info_cards_parent_id_idx ON articles_blocks_info_cards (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS articles_blocks_info_cards_path_idx ON articles_blocks_info_cards (_path)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_info_cards_order_idx ON _articles_v_blocks_info_cards (_order)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_info_cards_parent_id_idx ON _articles_v_blocks_info_cards (_parent_id)`,
    `CREATE INDEX IF NOT EXISTS _articles_v_blocks_info_cards_path_idx ON _articles_v_blocks_info_cards (_path)`,
]

const alterStatements = [
    `ALTER TABLE articles_blocks_hero ADD COLUMN slide_interval numeric DEFAULT 5`,
    `ALTER TABLE _articles_v_blocks_hero ADD COLUMN slide_interval numeric DEFAULT 5`,
    `ALTER TABLE articles_blocks_sidebar_directory_tabs ADD COLUMN href text`,
    `ALTER TABLE _articles_v_blocks_sidebar_directory_tabs ADD COLUMN href text`,
    `ALTER TABLE navigation ADD COLUMN brand_title text`,
    `ALTER TABLE navigation ADD COLUMN brand_subtitle text`,
    `ALTER TABLE navigation ADD COLUMN logo_url text`,
    `ALTER TABLE articles_blocks_hero ADD COLUMN buttons_data text`,
    `ALTER TABLE _articles_v_blocks_hero ADD COLUMN buttons_data text`,
    `ALTER TABLE news ADD COLUMN duplicate_to_library integer DEFAULT 0`,
    `ALTER TABLE _news_v ADD COLUMN version_duplicate_to_library integer DEFAULT 0`,
    `ALTER TABLE articles_blocks_paragraph ADD COLUMN side_actions_data text`,
    `ALTER TABLE _articles_v_blocks_paragraph ADD COLUMN side_actions_data text`,
    `ALTER TABLE news_blocks_paragraph ADD COLUMN side_actions_data text`,
    `ALTER TABLE _news_v_blocks_paragraph ADD COLUMN side_actions_data text`,
]

for (const sql of createStatements) {
    await db.execute(sql)
}

for (const sql of alterStatements) {
    try {
        await db.execute(sql)
    } catch (err) {
        const msg = String(err?.message || err)
        if (!msg.includes('duplicate column')) {
            throw err
        }
    }
}

console.log('[sync-sqlite-schema] Схема SQLite синхронізована успішно.')
