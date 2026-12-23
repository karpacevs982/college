<div align="center">

<img src="public/part-147-logo.jpg" alt="Aviation College" width="120" />

# Aviation College (КРФКНУ«КАІ»)

**Офіційний сайт авіаційного коледжу — Next.js 16, React 19, PayloadCMS 3, SQLite, візуальний конструктор сторінок та CI/CD на AWS EC2.**

<br />

[![Next.js](https://img.shields.io/badge/Next.js-16.2.6-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![PayloadCMS](https://img.shields.io/badge/Payload-3.84-000000?style=for-the-badge&logo=payloadcms&logoColor=white)](https://payloadcms.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![SQLite](https://img.shields.io/badge/SQLite-libsql-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org)
[![Caddy](https://img.shields.io/badge/Caddy-HTTPS-1F88C0?style=for-the-badge&logo=caddy&logoColor=white)](https://caddyserver.com)
[![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)](https://github.com/features/actions)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docs.docker.com/compose/)

<br />

<img src="public/hero-home.webp" alt="Aviation College" width="100%" />

<br />
<br />

### 🛠️ Наповнюєте сайт контентом, а не пишете код?

**[⬇️ Перейти одразу до інструкції «Робота з адміністрування сайту»](#робота-з-адміністрування-сайту)**

</div>

---

## Зміст

- [Огляд](#огляд)
- [Ключові можливості та оптимізації](#ключові-можливості-та-оптимізації)
- [Технологічний стек](#технологічний-стек)
- [Архітектура](#архітектура)
- [Сховище контенту](#сховище-контенту)
- [Швидкий старт](#швидкий-старт)
- [Структура проєкту](#структура-проєкту)
- [Змінні середовища](#змінні-середовища)
- [Скрипти](#скрипти)
- [**Робота з адміністрування сайту**](#робота-з-адміністрування-сайту) 👈
- [Деплой (AWS EC2 + GitHub Actions)](#деплой-aws-ec2--github-actions)
- [Статус проєкту](#статус-проєкту)

---

## Огляд

Корпоративний сайт Криворізького фахового коледжу Національного університету «Київський авіаційний інститут» із публічними розділами, вбудованою CMS та візуальним конструктором сторінок прямо на сайті.

| Розділ | Опис |
|---|---|
| **Головна та CMS-сторінки** | Повноширинні та контентні сторінки на базі `articles` (page-builder) із візуальним редактором `?edit=true` |
| **Новини** | `/news` + `/news/:id` — повністю з PayloadCMS (включно з імпортом `.docx`, `.pdf`, `.pptx`) |
| **Новини бібліотеки** | Окремий динамічний блок, що автоматично підтягує новини з тегом `бібліотека` |
| **Документи** | `/documents` + `/documents/:id` — PDF та Office-документи в PayloadCMS із мобільним переглядом |
| **Курси / Короткострокові курси / Part-147** | Спеціальності, освітні програми та короткострокові курси (з імпортером із `kk.nau.edu.ua`) |
| **Абітурієнтам / Студентам / Викладачам** | Навігаційні розділи з підтримкою перевизначення через конструктор |
| **Старі статті** | `/article/:id` — 302-redirect на `/documents/:id` для мігрованих PDF, інакше legacy HTML-рендер |
| **Адмін** | `/admin` (PayloadCMS) + нижня панель адміністратора прямо на сторінках сайту |

<div align="center">
  <img src="public/avia-park.jpg" alt="Avia Park" width="48%" />
  &nbsp;
  <img src="public/online-lab.png" alt="Online Lab" width="48%" />
</div>

---

## Ключові можливості та оптимізації

### 🧩 Візуальний конструктор сторінок (`?edit=true`)
- Редагування, перестановка, дублювання та видалення блоків прямо на сторінці.
- Створення нових сторінок і видалення непотрібних в 1 клік (головна `home` захищена від видалення).
- Вбудовані адаптивні пресети без втрати верстки (наприклад, `/part-147/staff`, `/entrants/admission-commission`).
- Автоматичний імпорт короткострокових курсів із `http://kk.nau.edu.ua/` на сторінку `/korotkostrokovi-kursi`.

### 🧱 Бібліотека блоків (`src/blocks/`)
- **Героблок (`hero`)** — 4 варіанти (`fullscreen`, `gradient`, `image`, `minimal`), **слайдшоу з кількох фонових фото**, **необмежена кількість кнопок** із індивідуальною кастомізацією (стиль, колір, розмір, іконка, порядок) та **довільна кількість нижніх плашок**.
- **Сітка карток (`cardGrid`)** — вибір іконки секції та карток (список відсортовано за алфавітом), **вибіркове об’єднання сусідніх карток (🔗)** в одну широку картку, **режим акордеона на кожну окрему картку** з внутрішніми записами (файл / новина / посилання).
- **Інформаційні картки (`infoCards`)** — структуровані картки з текстом, телефонами, посиланнями та вирівнюванням.
- **Таблиця (`dataTable`)** — для **сторінок і новин**, із регулюванням ширини колонок та багаторядковими комірками.
- **Кнопки з посиланням (`buttonGroup`)** — для **сторінок і новин**.
- **Текстовий блок (`paragraph`)** — міні-редактор форматування (`B`, `I`, `U`, марковані та нумеровані списки) зі стабільним курсором та великим вікном редагування.
- **Акордеон FAQ (`accordionFaq`)** — підтримка записів без обов’язкового посилання.
- **Динамічна вітрина (`dynamicShowcase`)** — курси, останні новини коледжу та окремий блок **«Новини бібліотеки»** (`widget: 'libraryNews'`).
- А також: `documentHub`, `sidebarDirectory`, `expandableCards`, `mediaTextList`, `featureSplit`, `statsCounter`, `ctaBanner`, `contactsSection`, `testimonials`, `partnersStrip`, `infoBanner`, `gallery`, `image`, `youtube`, `linkList`, `linkListRef`, `heading`.

### 🎛️ Хедер, футер та новини без коду
- **Налаштування хедера (`HeaderMenuEditor`)** — редагування **логотипа** (завантаження фото або URL + скидання), **назви**, **підпису** та порядку пунктів меню (drag-and-drop) із живим попереднім переглядом.
- **Налаштування футера (`FooterEditorModal`)** — контакти, навігація, соцмережі, ресурси та копірайт.
- **Редактор новин (`NewsVisualEditor` + `/admin`)**:
  - Імпорт із **Word (`.docx`)**, **PDF (`.pdf`)** та **PowerPoint (`.pptx`)**.
  - **3-рівневий рендер презентацій `.pptx`** (`src/lib/news-import.ts`): PowerPoint COM (Windows) → LibreOffice + `pdftoppm` (Linux/сервер) → **XML-композитор по шарах (`z-order`)**, що коректно зберігає всі вставлені зображення, позиції (`xfrm`), групи (`grpSp`), обрізки (`srcRect`), повороти/віддзеркалення, фігури-заплатки та текстові блоки.
  - Чекбокс **«Дублювати в «Новини бібліотеки»»** (`duplicateToLibrary`) — доступний **і в `/admin/collections/news`, і у візуальному редакторі новин**, синхронізований із тегом `бібліотека`.

### ⚡ Продуктивність і UX
- **Серверний TTL-кеш** (`src/lib/server-cache.ts`) із дедуплікацією запитів для меню, футера, опублікованих сторінок і курсів + миттєвий `invalidateServerCache()` при будь-якому збереженні через API або `/admin`.
- **Оптимізований бандл іконок** (`src/lib/icon-registry.ts`) замість `import * as LucideIcons` + `optimizePackageImports` у `next.config.ts`.
- **Ледаче завантаження адмінки** (`dynamic import`) для візуального конструктора, модалок хедера/футера та припинення зайвих запитів `/api/page-builder/status` для гостей.
- **Оптимізація зображень та стиснення**: підключено `sharp` у `payload.config.ts`, увімкнено `compress: true`, формати `image/avif` і `image/webp`, `minimumCacheTTL: 86400`.
- **Плавна поява блоків** (`GlobalScrollReveal` + `.site-reveal`, зі звільненням GPU-шару `will-change: auto` після анімації) та ледаче завантаження слайдів у `HeroBackgroundSlideshow` із паузою при неактивній вкладці.
- **Адаптивний інтерфейс і єдина сітка відступів**: узгоджені контейнери (`px-4 sm:px-6 lg:px-8`), повна ширина сітки карток на великих екранах, коректні правила `@layer base` у `globals.css` (Tailwind v4) та мобільний перегляд PDF.

---

## Технологічний стек

<table>
<tr>
  <td><b>Frontend</b></td>
  <td>Next.js 16.2.6 (App Router) · React 19 · TypeScript 5 · Tailwind CSS 4 · Radix UI · lucide-react</td>
</tr>
<tr>
  <td><b>CMS</b></td>
  <td>PayloadCMS 3.84 (embedded) · Lexical editor · SQLite (libsql) · uk + en locales</td>
</tr>
<tr>
  <td><b>Backend / API</b></td>
  <td>Server Components · Route Handlers · <code>/api/page-builder/*</code> · Payload Local API · <code>mysql2</code> (legacy-фолбек)</td>
</tr>
<tr>
  <td><b>Обробка медіа / файлів</b></td>
  <td><code>sharp</code> (ресайз / композитинг слайдів) · <code>jszip</code> · <code>mammoth</code> · <code>pdfjs-dist</code> · <code>cheerio</code> · <code>xlsx</code></td>
</tr>
<tr>
  <td><b>Edge / Reverse Proxy</b></td>
  <td>Caddy (автоматичний HTTPS / Let's Encrypt на AWS EC2) · опційно nginx у Docker Compose</td>
</tr>
<tr>
  <td><b>CI/CD та хостинг</b></td>
  <td>GitHub Actions (білд на 7 GB RAM) → AWS EC2 (Ubuntu, PM2 <code>college-site</code>) · автосинхронізація схеми SQLite</td>
</tr>
</table>

---

## Архітектура

```mermaid
flowchart LR
    Dev([GitHub push main]) -->|CI Build .next<br/>7 GB RAM| GHA[GitHub Actions]
    GHA -->|SCP .next + SSH<br/>sync-sqlite-schema| EC2

    Browser([Browser]) -->|HTTPS :443| Caddy[Caddy Reverse Proxy]
    subgraph EC2[AWS EC2 - Ubuntu / PM2]
        Caddy -->|proxy :3000| Next[Next.js 16 + PayloadCMS<br/>PM2: college-site]
        Next -->|TTL cache| Cache[(In-memory Server Cache)]
        Next -->|read/write| Sqlite[(SQLite<br/>data/payload/cms.sqlite)]
        Next -.->|media / docs| Uploads[(data/uploads)]
    end

    classDef ci fill:#2088FF,stroke:#1256a8,color:#fff
    classDef edge fill:#1F88C0,stroke:#125578,color:#fff
    classDef app fill:#000,stroke:#000,color:#fff
    classDef sql fill:#003B57,stroke:#001a26,color:#fff
    classDef vol fill:#f5deb3,stroke:#8b7355,color:#000

    class GHA ci
    class Caddy edge
    class Next app
    class Sqlite sql
    class Cache sql
    class Uploads vol
```

**Ключові потоки:**

1. **Сторінки (Page Builder)** — `articles` у Payload SQLite; рендеряться через `CmsPageView` → `BlocksRenderer`. Вхід із `?edit=true` для авторизованого адміна відкриває `VisualPageBuilder`.
2. **Новини** — `/news`, `/news/:id` і блоки `latestNews` / `libraryNews` читають колекцію `news` (`src/collections/News.ts`).
3. **Документи** — `/documents` і `/documents/:id` читають колекцію `documents` (`src/collections/Documents.ts`).
4. **Навігація та футер** — Payload globals `navigation` (`brandTitle`, `brandSubtitle`, `logoUrl`, `items`) і `footer`.
5. **Кешування** — меню, футер, опубліковані сторінки та курси кешуються в `src/lib/server-cache.ts` і миттєво оновлюються при правках.
6. **Legacy `/article/:id`** — 302-redirect на `/documents/:newId` за `legacyId`, або фолбек на HTML-рендер (якщо налаштований MySQL).

---

## Сховище контенту

| Тип | Сховище | Шлях / колекція |
|---|---|---|
| Сторінки (page-builder) | Payload SQLite | колекція `articles` |
| Новини (вкл. бібліотеку) | Payload SQLite | колекція `news`, тег `бібліотека`, картинки у `/uploads/news-images/` |
| Документи (PDF / Office) | Payload SQLite + диск | колекція `documents`, файли у `/uploads/payload/documents/` |
| Освітні програми (курси) | Payload SQLite | колекція `courses` |
| Дерева документів | Payload SQLite | колекції `document-trees`, `tree-nodes` |
| Меню і логотип хедера / футер | Payload SQLite | globals `navigation`, `footer` |
| Медіа | Payload SQLite + диск | колекція `media` |
| Legacy HTML-статті | MySQL (опційно) | `articles_v2` (фолбек для `/article/:id`) |

---

## Швидкий старт

### Передумови

- Node.js **22+**
- npm

### Локальний запуск

```bash
git clone https://github.com/karpacevs982/college.git
cd college
npm install
cp .env.example .env
# відредагувати .env — вказати PAYLOAD_SECRET та DATABASE_URI
node scripts/sync-sqlite-schema.mjs
npm run dev
```

Відкриваєш:

- Сайт: <http://localhost:3000>
- Адмінка: <http://localhost:3000/admin> (перший адмін створюється при першому вході)

> [!TIP]
> Файл `.env` ігнорується через `.gitignore` (`.env*`). Не комітьте секрети, токени чи SSH-ключі (`.pem`) у репозиторій.

---

## Структура проєкту

```text
aviation-college/
├── .github/workflows/
│   └── deploy.yml                  # CI/CD: білд на GitHub → деплой на AWS EC2 + sync SQLite + PM2
├── scripts/
│   └── sync-sqlite-schema.mjs      # Ідемпотентна синхронізація таблиць і колонок SQLite
├── src/
│   ├── app/
│   │   ├── (frontend)/             # Публічні роути сайту (globals.css, layout.tsx, сторінки)
│   │   ├── (payload)/              # PayloadCMS /admin та /api/payload
│   │   └── api/
│   │       ├── page-builder/       # API для візуального конструктора, хедера, футера, новин, імпорту
│   │       ├── documents/          # Завантаження / перегляд документів
│   │       └── news/               # Публічний REST для стрічки новин
│   ├── blocks/                     # 25+ Payload-блоків (Hero, CardGrid, InfoCards, DataTable, ButtonGroup…)
│   ├── collections/                # Articles, News, Documents, Courses, Media, LinkLists, TreeNodes, Users
│   ├── globals/                    # Navigation (логотип, назва, підпис, меню), Footer
│   ├── components/
│   │   ├── cms/                    # CmsPageView, AdminBar, HeaderMenuEditor, FooterEditorModal, NewsVisualEditor
│   │   │   └── visual-builder/     # VisualPageBuilder, BlockEditorDrawer, BlockPickerModal, RichTextMiniEditor
│   │   ├── common/                 # GlobalScrollReveal, Header, Footer, ExpandableNavigation, NewsCard…
│   │   ├── layout/                 # Header, Footer, MobileMenuDrawer
│   │   └── news/                   # BlocksRenderer, NewsGalleryBlock
│   ├── lib/
│   │   ├── server-cache.ts         # TTL-кеш + інвалідація
│   │   ├── icon-registry.ts        # Легкий реєстр lucide-іконок
│   │   ├── hero-buttons.ts         # Хелпер кастомізованих кнопок героблока
│   │   ├── card-grid-merge.ts      # Об’єднання карток і режим акордеона
│   │   ├── news-import.ts          # Імпорт .docx / .pdf / .pptx (3-рівневий рендер слайдів)
│   │   ├── get-navigation.ts       # Завантаження хедера (бренд + меню)
│   │   ├── get-footer.ts           # Завантаження футера
│   │   ├── payload-news.ts         # Запити новин (із фільтром за тегом)
│   │   ├── payload-courses.ts      # Запити курсів
│   │   └── pages.ts                # Запити сторінок + dynamicData
│   └── scripts/migration/          # Історичні скрипти міграції даних
├── services/files-api/             # Express API для legacy /api/articles/:id/file
├── data/                           # SQLite БД та uploads (у .gitignore)
├── next.config.ts                  # AVIF/WebP, compress, optimizePackageImports
├── payload.config.ts               # Конфігурація PayloadCMS (з підключеним sharp)
├── docker-compose.yml              # Опційний Docker Compose стек
└── Dockerfile
```

---

## Змінні середовища

Див. [`.env.example`](./.env.example) та [`.env.production.example`](./.env.production.example).

| Змінна | Приклад | Опис |
|---|---|---|
| `PAYLOAD_SECRET` | `<random secret>` | Секрет Payload для підпису сесій (обов’язково). |
| `DATABASE_URI` | `file:./data/payload/cms.sqlite` | Шлях до файлу SQLite. |
| `UPLOAD_MODE` | `local` | Локальна роздача файлів із `UPLOADS_DIR`. |
| `UPLOADS_DIR` | `./data/uploads` | Каталог завантажених файлів і зображень. |
| `MYSQL_*` | — | Опційно, лише для legacy HTML-сторінок (`/article/:id`). |
| `FILES_API_URL` | — | Опційно, для legacy `/api/articles/:id/file`. |

---

## Скрипти

| Команда | Що робить |
|---|---|
| `npm run dev` | Запуск dev-сервера на `:3000`. |
| `npm run build` | Production-білд Next.js. |
| `npm run start` | Запуск production-сервера (`next start`). |
| `npm run lint` | Перевірка ESLint. |
| `node scripts/sync-sqlite-schema.mjs` | Ідемпотентне створення/оновлення таблиць і колонок у SQLite. |
| `node node_modules/typescript/bin/tsc --noEmit` | Перевірка типів TypeScript. |

---

## Робота з адміністрування сайту

> Цей розділ — для контент-редакторів і адміністраторів. Весь контент редагується без коду.

### Як зайти в адмінку

1. Відкрийте **`/admin`** (на сайті — `https://coleggeee.duckdns.org/admin`, локально — `http://localhost:3000/admin`).
2. Увійдіть за email і паролем.
3. Після входу на всіх сторінках сайту знизу з’явиться **панель адміністратора** (кнопки редагування сторінки, хедера, футера, новин, створення/видалення сторінок).

### Візуальний конструктор сторінок (`?edit=true`)

Натисніть **«Редагувати на сторінці»** у нижній панелі (або додайте `?edit=true` до URL). У режимі редагування доступно:

- **Додати блок** у будь-якому місці сторінки, переміщувати (`↑` / `↓`), дублювати або видаляти.
- **Героблок (банер):** завантаження кількох фонових фото (циклічне слайдшоу з налаштуванням інтервалу), **додавання будь-якої кількості кнопок** (текст, посилання, стиль, колір, розмір, іконка, порядок) та **довільна кількість нижніх плашок**.
- **Сітка карток:** вибір іконки (список за алфавітом), **об’єднання сусідніх карток кнопкою 🔗**, окремий чекбокс **акордеона** для кожної картки з можливістю додавати всередину файли, новини або записи.
- **Текстовий блок:** виділення тексту (`B`, `I`, `U`), марковані та нумеровані списки.
- **Таблиці та кнопки:** зручне редагування таблиць із налаштуванням ширини колонок і блоків кнопок із посиланнями.
- **Новини бібліотеки:** окремий блок у виборі блоків, який автоматично виводить новини з тегом `бібліотека`.
- **Видалення сторінки:** кнопка **«Видалити»** у панелі адміністратора або конструкторі (головну `home` видалити не можна).

### Налаштування хедера та футера

- **Хедер** — кнопка в панелі адміністратора відкриває вікно **«Налаштування хедера»**: зміна **логотипа** (завантаження фото / URL / скидання), **назви**, **підпису** та перетягування пунктів меню (drag-and-drop) із живим попереднім переглядом.
- **Футер** — кнопка редагування футера дозволяє оновити контакти, посилання, соцмережі та текст копірайту.

### Новини та «Новини бібліотеки»

Новини можна створювати та редагувати як у **`/admin` → Новини**, так і через **візуальний редактор новин**:

- **Імпорт файлів:** `.docx`, `.pdf` або презентацій `.pptx` (автоматично конвертуються в картинки слайдів із збереженням шарів).
- **Галочка «Дублювати в «Новини бібліотеки»»:**
  - В **`/admin`** знаходиться одразу під розділом **«Теги»**.
  - У **візуальному редакторі новин** — під полем «Теги (через кому)».
  - При ввімкненні автоматично додається тег `бібліотека`, і новина з’являється одночасно в загальній стрічці та в блоці **«Новини бібліотеки»**.
- Підтримуються таблиці з шириною колонок, кнопки з посиланнями, форматування тексту, галереї та YouTube-відео.

### Документи (PDF) та користувачі

- **Документи:** **Документи → Create New** (назва, PDF-файл, категорії, дата публікації). Поле **Legacy ID** не змінюйте вручну — воно забезпечує редиректи зі старих посилань `/article/:id`.
- **Користувачі:** **Користувачі → Create New** для додавання нових редакторів.

---

## Деплой (AWS EC2 + GitHub Actions)

Прод-сайт працює на **AWS EC2 (Ubuntu)** за адресою **`https://coleggeee.duckdns.org`** (HTTPS через **Caddy**, процес додатку керується через **PM2** під ім’ям `college-site`).

Кожен `git push` у гілку `main` автоматично запускає workflow [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml):

1. Checkout коду та встановлення Node.js 22 на раннері GitHub (7 GB RAM — щоб не перевантажувати пам’ять сервера).
2. `npm ci` та `npm run build` із формуванням архіву `next-build.tar.gz`.
3. Завантаження готового `.next` на AWS EC2 через SCP (`appleboy/scp-action`).
4. Підключення по SSH (`appleboy/ssh-action`):
   - `git pull origin main`
   - `npm install`
   - розпакування свіжої `.next`
   - `node scripts/sync-sqlite-schema.mjs` (автоматичне додавання нових таблиць/колонок у БД)
   - `pm2 restart college-site` + `pm2 save`.

**Необхідні GitHub Secrets** (Settings → Secrets and variables → Actions):
- `EC2_HOST` — публічний IP або домен EC2
- `EC2_USER` — SSH-користувач (напр. `ubuntu`)
- `EC2_SSH_KEY` — приватний SSH-ключ для підключення до інстансу

> [!NOTE]
> У репозиторії також збережено `docker-compose.yml` і `Dockerfile` для альтернативного Docker-запуску (nginx + mysql + files-api).

---

## Статус проєкту

| Етап | Стан |
|---|---|
| Next.js 16 + PayloadCMS 3.84 + SQLite | ✅ |
| Домен + HTTPS (Caddy + DuckDNS) | ✅ |
| CI/CD GitHub Actions → AWS EC2 (PM2) | ✅ |
| Автосинхронізація схеми SQLite (`sync-sqlite-schema.mjs`) | ✅ |
| Візуальний конструктор сторінок (`?edit=true`) | ✅ |
| Героблок зі слайдшоу, кастомними кнопками та плашками | ✅ |
| Сітка карток (іконки, об’єднання 🔗, акордеон) | ✅ |
| Таблиці (з шириною колонок) та кнопки для сторінок і новин | ✅ |
| Інформаційні картки + плавна поява блоків по сайту | ✅ |
| Редагування логотипа, назви та підпису в хедері | ✅ |
| Блок «Новини бібліотеки» + галочка дублювання в адмінці й редакторі | ✅ |
| Оновлений 3-рівневий рендер `.pptx` (з XML-композитором по шарах) | ✅ |
| Оптимізація продуктивності (кеш, реєстр іконок, lazy-load, `sharp`, AVIF/WebP) | ✅ |
| Видалення шкідливих файлів `init` та очищення конфігів | ✅ |
| Мобільна адаптація та перегляд PDF | ✅ |
| Вирівняна сітка відступів і повна ширина карток | ✅ |

---

<div align="center">
  <sub>Built with care — Next.js 16 · React 19 · PayloadCMS 3 · TypeScript 5 · Caddy · AWS EC2</sub>
</div>
