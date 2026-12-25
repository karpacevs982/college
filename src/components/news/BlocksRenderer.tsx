import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
    Info,
    AlertTriangle,
    CheckCircle2,
    ChevronDown,
    ArrowUpRight,
    ArrowRight,
    FileText,
    ExternalLink,
    Link2,
    Newspaper,
    Pencil,
    Phone,
    Mail,
    Plane,
    Plus,
    Quote,
    ShieldCheck,
    User,
    Users,
    type LucideIcon,
} from 'lucide-react'
import { RichText } from '@payloadcms/richtext-lexical/react'

import { cleanDisplayCaption } from '@/lib/clean-caption'
import { getColorClasses } from '@/lib/cms-colors'
import { getIconByName } from '@/lib/icon-registry'
import { groupMergedCards, isCardAccordion, parseCardBullet } from '@/lib/card-grid-merge'
import { parseHeroButtons, type HeroButtonColor, type HeroButtonSize, type HeroButtonStyle } from '@/lib/hero-buttons'
import { normalizeInternalHref } from '@/lib/normalize-internal-href'
import {
    parseParagraphSideConfig,
    type ParagraphSideActionColor,
    type ParagraphSideActionKind,
    type ParagraphSideActionStyle,
} from '@/lib/paragraph-side-actions'
import type { LinkList, LinkListItem } from '@/lib/link-lists'
import type { PageDynamicData } from '@/lib/pages'
import { AnimatedCounter } from '@/components/animated-counter'
import { DocumentHubBlock, type DocumentHubFolder } from '@/components/cms/DocumentHubBlock'
import { ExpandableCardsBlock, type ExpandableCategoryItem } from '@/components/cms/ExpandableCardsBlock'
import { HeroBackgroundSlideshow } from '@/components/cms/HeroBackgroundSlideshow'
import { SidebarDirectoryBlock, type SidebarTabItem } from '@/components/cms/SidebarDirectoryBlock'
import { NewsGalleryBlock, type ResolvedGalleryImage } from '@/components/news/NewsGalleryBlock'
import Courses from '@/components/Home/Courses/Courses'
import { NewsCard } from '@/components/common/NewsCard/NewsCard'
import AdressBlock from '@/components/common/AdressBlock/AdressBlock'
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card'

type MediaObject = {
    id?: number
    url?: string
    alt?: string
    width?: number
    height?: number
    filename?: string
}

type CardData = {
    title: string
    description?: string
    icon?: string
    color?: string
    bullets?: Array<{ text: string }>
    href?: string
}

type Block =
    | { blockType: 'paragraph'; content: unknown; sideActionsData?: string | null }
    | { blockType: 'heading'; text: string; level: 'h2' | 'h3' | 'h4' }
    | { blockType: 'image'; media?: MediaObject | number | string | null; externalUrl?: string; caption?: string }
    | { blockType: 'gallery'; images: Array<{ media?: MediaObject | number | string | null; externalUrl?: string; caption?: string }> }
    | { blockType: 'youtube'; url: string; caption?: string }
    | { blockType: 'linkList'; title?: string; links: Array<{ label: string; href: string }> }
    | {
          blockType: 'hero'
          variant: 'fullscreen' | 'gradient' | 'image' | 'minimal'
          badgeText?: string
          badgeIcon?: string
          title?: string
          subtitle?: string
          accentColor?: string
          backgroundImage?: MediaObject | number | string | null
          externalImageUrl?: string
          backgroundImages?: Array<{
              media?: MediaObject | number | string | null
              externalUrl?: string
          }>
          slideInterval?: number
          ctaLabel?: string
          ctaHref?: string
          secondaryCtaLabel?: string
          secondaryCtaHref?: string
          buttonsData?: string | null
          badges?: Array<{ text: string }>
          highlights?: Array<{ value: string; label: string }>
      }
    | {
          blockType: 'documentHub'
          title?: string
          description?: string
          backLabel?: string
          backHref?: string
          showSearch?: boolean
          tree?: unknown
          folders?: DocumentHubFolder[]
      }
    | {
          blockType: 'sidebarDirectory'
          title?: string
          description?: string
          background?: 'default' | 'muted' | 'transparent'
          showSearch?: boolean
          tabs?: SidebarTabItem[]
      }
    | {
          blockType: 'expandableCards'
          title?: string
          description?: string
          background?: 'default' | 'muted' | 'transparent'
          categories?: ExpandableCategoryItem[]
      }
    | {
          blockType: 'cardGrid'
          blockName?: string | null
          sectionIcon?: string
          sectionColor?: string
          background?: 'default' | 'muted' | 'transparent'
          title?: string
          description?: string
          columns?: '1' | '2' | '3' | '4'
          cards: CardData[]
      }
    | {
          blockType: 'statsCounter'
          variant?: 'strip' | 'cards'
          accentColor?: string
          background?: 'default' | 'muted' | 'transparent'
          sectionIcon?: string
          title?: string
          description?: string
          items: Array<{ prefix?: string; value: number; suffix?: string; label: string }>
      }
    | {
          blockType: 'featureSplit'
          badgeText?: string
          badgeIcon?: string
          accentColor?: string
          imagePosition?: 'right' | 'left'
          background?: 'default' | 'muted' | 'transparent'
          title: string
          description?: string
          bullets?: Array<{ text: string }>
          ctaLabel?: string
          ctaHref?: string
          images?: Array<{
              media?: MediaObject | number | string | null
              externalUrl?: string
              alt?: string
              bgColor?: string
              fit?: 'cover' | 'contain'
          }>
      }
    | {
          blockType: 'ctaBanner'
          style?: 'gradient' | 'card' | 'dark'
          align?: 'center' | 'left'
          size?: 'compact' | 'normal' | 'large'
          accentColor?: string
          icon?: string
          badgeText?: string
          title: string
          subtitle?: string
          buttons?: Array<{
              label: string
              href: string
              variant?: 'solid' | 'outline' | 'dark'
          }>
          primaryLabel?: string
          primaryHref?: string
          secondaryLabel?: string
          secondaryHref?: string
      }
    | {
          blockType: 'testimonials'
          badgeText?: string
          badgeIcon?: string
          background?: 'default' | 'muted' | 'transparent'
          title: string
          subtitle?: string
          items: Array<{ name: string; initials?: string; role?: string; quote: string; color?: string }>
      }
    | {
          blockType: 'partnersStrip'
          badgeText?: string
          badgeIcon?: string
          items: Array<{ label: string; href?: string }>
      }
    | {
          blockType: 'contactsSection'
          sectionIcon?: string
          background?: 'default' | 'muted' | 'transparent'
          title?: string
          description?: string
          departments?: Array<{
              title: string
              icon?: string
              color?: string
              entries?: Array<{
                  role?: string
                  person?: string
                  note?: string
                  phone?: string
                  email?: string
              }>
              footerNote?: string
              ctaLabel?: string
              ctaHref?: string
          }>
          showAddressBlock?: boolean
      }
    | {
          blockType: 'dynamicShowcase'
          widget: 'courses' | 'latestNews' | 'libraryNews' | 'untaggedNews'
          background?: 'default' | 'muted' | 'transparent'
          badgeText?: string
          title?: string
          ctaLabel?: string
          ctaHref?: string
          limit?: number
      }
    | {
          blockType: 'accordionFaq'
          sectionIcon?: string
          accentColor?: string
          background?: 'default' | 'muted' | 'transparent'
          title?: string
          description?: string
          items: Array<{
              question: string
              defaultOpen?: boolean
              links?: Array<{
                  label: string
                  href?: string
                  kind?: 'document' | 'news' | 'link'
              }>
              answer?: unknown
          }>
      }
    | {
          blockType: 'mediaTextList'
          title?: string
          description?: string
          imagePosition?: 'left' | 'right'
          imageFit?: 'cover' | 'contain'
          background?: 'default' | 'muted' | 'transparent'
          items: Array<{
              media?: MediaObject | number | string | null
              externalUrl?: string
              badge?: string
              title: string
              subtitle?: string
              description?: string
          }>
      }
    | {
          blockType: 'dataTable'
          title?: string
          description?: string
          background?: 'default' | 'muted' | 'transparent'
          headerColor?: string
          splitMultilineCells?: boolean
          tableData?: {
              headers?: string[]
              colWidths?: string[]
              rows?: string[][]
          } | null
      }
    | {
          blockType: 'buttonGroup'
          align?: 'left' | 'center' | 'right'
          buttons: Array<{
              label: string
              href: string
              color?: string
              variant?: 'solid' | 'outline'
          }>
      }
    | {
          blockType: 'infoCards'
          sectionIcon?: string
          sectionColor?: string
          background?: 'default' | 'muted' | 'transparent'
          title?: string
          description?: string
          columns?: '1' | '2' | '3'
          align?: 'left' | 'center' | 'right'
          cardsData?: InfoCardItem[] | null
      }
    | { blockType: 'infoBanner'; variant: 'info' | 'warning' | 'success'; title?: string; content: unknown }
    | { blockType: 'linkListRef'; linkList?: { id: number | string } | number | string | null; displayMode?: 'grid' | 'list' | 'accordion'; showTitle?: boolean }
    | { blockType: string; [key: string]: unknown }

interface ResolvedImage {
    url: string
    alt?: string
    width?: number
    height?: number
}

function resolveImage(
    media: MediaObject | number | string | null | undefined,
    externalUrl: string | undefined,
): ResolvedImage | null {
    if (media && typeof media === 'object' && typeof media.url === 'string' && media.url.trim()) {
        return { url: media.url.trim(), alt: media.alt, width: media.width, height: media.height }
    }
    if (externalUrl) {
        const trimmed = externalUrl.trim()
        if (
            trimmed &&
            !/^(file:|cid:|javascript:)/i.test(trimmed) &&
            !/^[a-zA-Z]:[\\/]/.test(trimmed) &&
            !trimmed.includes('__IMG_') &&
            (trimmed.startsWith('/') ||
                /^https?:\/\//i.test(trimmed) ||
                /^data:image\//i.test(trimmed))
        ) {
            return { url: trimmed }
        }
    }
    return null
}

function extractYoutubeId(url: string): string | null {
    const m = url.match(/(?:youtube\.com\/watch\?v=|youtube\.com\/embed\/|youtu\.be\/)([\w-]+)/)
    return m ? m[1] : null
}

function getLucideIcon(name?: string, fallback?: LucideIcon): LucideIcon | null {
    return getIconByName(name, fallback)
}

function isExternal(href: string): boolean {
    return /^https?:\/\//.test(href)
}

function isSpecialProtocol(href: string): boolean {
    return /^(mailto:|tel:)/.test(href)
}

function sectionBgClass(bg?: string): string {
    if (bg === 'muted') return 'bg-gray-50 dark:bg-gray-950'
    if (bg === 'default') return 'bg-background dark:bg-gray-900'
    return ''
}

function SmartActionLink({
    href,
    children,
    className,
}: {
    href: string
    children: React.ReactNode
    className?: string
}) {
    const safeHref = normalizeInternalHref(href)
    if (isSpecialProtocol(safeHref)) {
        return (
            <a href={safeHref} className={className}>
                {children}
            </a>
        )
    }
    const ext = isExternal(safeHref)
    return (
        <Link
            href={safeHref}
            target={ext ? '_blank' : undefined}
            rel={ext ? 'noopener noreferrer' : undefined}
            className={className}
        >
            {children}
        </Link>
    )
}

/** Визначає, чи блок рендериться як повноширинна секція (від краю до краю екрану). */
export function isFullWidthBlock(b: Block): boolean {
    switch (b.blockType) {
        case 'hero':
            return (b as Extract<Block, { blockType: 'hero' }>).variant !== 'minimal'
        case 'statsCounter':
        case 'featureSplit':
        case 'ctaBanner':
        case 'testimonials':
        case 'partnersStrip':
        case 'contactsSection':
        case 'dynamicShowcase':
        case 'documentHub':
            return true
        case 'sidebarDirectory': {
            const bg = (b as Extract<Block, { blockType: 'sidebarDirectory' }>).background
            return bg !== 'transparent'
        }
        case 'expandableCards': {
            const bg = (b as Extract<Block, { blockType: 'expandableCards' }>).background
            return bg !== 'transparent'
        }
        case 'cardGrid': {
            const bg = (b as Extract<Block, { blockType: 'cardGrid' }>).background
            return bg === 'default' || bg === 'muted'
        }
        case 'accordionFaq': {
            const bg = (b as Extract<Block, { blockType: 'accordionFaq' }>).background
            return bg === 'default' || bg === 'muted'
        }
        case 'mediaTextList': {
            const bg = (b as Extract<Block, { blockType: 'mediaTextList' }>).background
            return bg === 'default' || bg === 'muted'
        }
        case 'dataTable': {
            const bg = (b as Extract<Block, { blockType: 'dataTable' }>).background
            return bg === 'default' || bg === 'muted'
        }
        case 'infoCards': {
            const bg = (b as Extract<Block, { blockType: 'infoCards' }>).background
            return bg === 'default' || bg === 'muted'
        }
        default:
            return false
    }
}

const SIDE_ACTION_SOLID_CLS: Record<ParagraphSideActionColor, string> = {
    blue: 'bg-blue-600 text-white shadow-sm hover:bg-blue-500',
    emerald: 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-500',
    amber: 'bg-amber-500 text-slate-950 shadow-sm hover:bg-amber-400',
    rose: 'bg-rose-600 text-white shadow-sm hover:bg-rose-500',
    purple: 'bg-purple-600 text-white shadow-sm hover:bg-purple-500',
    cyan: 'bg-cyan-500 text-slate-950 shadow-sm hover:bg-cyan-400',
    slate: 'bg-slate-800 text-white shadow-sm hover:bg-slate-700',
}

const SIDE_ACTION_SOFT_CLS: Record<ParagraphSideActionColor, string> = {
    blue: 'border border-blue-200/80 bg-blue-50/90 text-blue-700 hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-sky-300 dark:hover:bg-blue-900/60',
    emerald: 'border border-emerald-200/80 bg-emerald-50/90 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60',
    amber: 'border border-amber-200/80 bg-amber-50/90 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60',
    rose: 'border border-rose-200/80 bg-rose-50/90 text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/60',
    purple: 'border border-purple-200/80 bg-purple-50/90 text-purple-700 hover:bg-purple-100 dark:border-purple-800/60 dark:bg-purple-950/50 dark:text-purple-300 dark:hover:bg-purple-900/60',
    cyan: 'border border-cyan-200/80 bg-cyan-50/90 text-cyan-800 hover:bg-cyan-100 dark:border-cyan-800/60 dark:bg-cyan-950/50 dark:text-cyan-300 dark:hover:bg-cyan-900/60',
    slate: 'border border-border bg-muted/70 text-foreground hover:bg-muted',
}

const SIDE_ACTION_OUTLINE_CLS: Record<ParagraphSideActionColor, string> = {
    blue: 'border-2 border-blue-600/80 bg-transparent text-blue-700 hover:bg-blue-50 dark:border-blue-400/70 dark:text-sky-300 dark:hover:bg-blue-950/40',
    emerald: 'border-2 border-emerald-600/80 bg-transparent text-emerald-700 hover:bg-emerald-50 dark:border-emerald-400/70 dark:text-emerald-300 dark:hover:bg-emerald-950/40',
    amber: 'border-2 border-amber-500/80 bg-transparent text-amber-700 hover:bg-amber-50 dark:border-amber-400/70 dark:text-amber-300 dark:hover:bg-amber-950/40',
    rose: 'border-2 border-rose-600/80 bg-transparent text-rose-700 hover:bg-rose-50 dark:border-rose-400/70 dark:text-rose-300 dark:hover:bg-rose-950/40',
    purple: 'border-2 border-purple-600/80 bg-transparent text-purple-700 hover:bg-purple-50 dark:border-purple-400/70 dark:text-purple-300 dark:hover:bg-purple-950/40',
    cyan: 'border-2 border-cyan-600/80 bg-transparent text-cyan-700 hover:bg-cyan-50 dark:border-cyan-400/70 dark:text-cyan-300 dark:hover:bg-cyan-950/40',
    slate: 'border-2 border-border bg-transparent text-foreground hover:bg-muted/60',
}

function getSideActionIcon(kind: ParagraphSideActionKind): LucideIcon {
    switch (kind) {
        case 'document':
            return FileText
        case 'news':
            return Newspaper
        case 'page':
            return ArrowRight
        case 'link':
            return Link2
        default:
            return ArrowUpRight
    }
}

function ParagraphBlock({
    content,
    sideActionsData,
}: {
    content: unknown
    sideActionsData?: string | null
}) {
    const side = parseParagraphSideConfig(sideActionsData)
    const validItems = side.items.filter((it) => it.label.trim() && it.href.trim())

    if (!content && validItems.length === 0) return null

    if (validItems.length === 0) {
        return (
            <div className="prose prose-lg max-w-none break-words [overflow-wrap:anywhere] dark:prose-invert [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-4 [&_li]:my-1.5">
                <RichText data={content as never} />
            </div>
        )
    }

    const floatCls =
        side.position === 'left'
            ? 'mb-5 w-full md:float-left md:mr-7 md:mb-4 md:w-72 lg:w-80'
            : 'mb-5 w-full md:float-right md:ml-7 md:mb-4 md:w-72 lg:w-80'

    return (
        <div className="flow-root">
            <aside
                className={`${floatCls} space-y-2.5 rounded-2xl border border-border/75 bg-card/85 p-4 shadow-sm backdrop-blur-sm`}
            >
                {side.title?.trim() && (
                    <div className="px-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        {side.title}
                    </div>
                )}
                {validItems.map((item, idx) => {
                    const kind: ParagraphSideActionKind = item.kind ?? 'button'
                    const style: ParagraphSideActionStyle = item.style ?? 'solid'
                    const color: ParagraphSideActionColor = item.color ?? 'blue'
                    const Icon = getSideActionIcon(kind)
                    const styleCls =
                        style === 'soft'
                            ? SIDE_ACTION_SOFT_CLS[color] ?? SIDE_ACTION_SOFT_CLS.blue
                            : style === 'outline'
                              ? SIDE_ACTION_OUTLINE_CLS[color] ?? SIDE_ACTION_OUTLINE_CLS.blue
                              : SIDE_ACTION_SOLID_CLS[color] ?? SIDE_ACTION_SOLID_CLS.blue

                    return (
                        <SmartActionLink
                            key={idx}
                            href={item.href}
                            className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold leading-snug transition-all duration-200 hover:-translate-y-0.5 ${styleCls}`}
                        >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="min-w-0 flex-1 break-words">{item.label}</span>
                        </SmartActionLink>
                    )
                })}
            </aside>
            {content ? (
                <div className="prose prose-lg max-w-none dark:prose-invert [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-4 [&_li]:my-1.5">
                    <RichText data={content as never} />
                </div>
            ) : null}
        </div>
    )
}

function HeadingBlock({ text, level }: { text: string; level: 'h2' | 'h3' | 'h4' }) {
    const baseClass = 'font-bold tracking-tight'
    if (level === 'h3') return <h3 className={`text-2xl mt-8 mb-3 ${baseClass}`}>{text}</h3>
    if (level === 'h4') return <h4 className={`text-xl mt-6 mb-2 ${baseClass}`}>{text}</h4>
    return <h2 className={`text-3xl mt-10 mb-4 ${baseClass}`}>{text}</h2>
}

function ImageBlockComp({
    media,
    externalUrl,
    caption,
}: {
    media?: MediaObject | number | string | null
    externalUrl?: string
    caption?: string
}) {
    const img = resolveImage(media, externalUrl)
    if (!img) return null
    const displayCaption = cleanDisplayCaption(caption)
    return (
        <figure className="my-8">
            <div className="relative overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={img.url}
                    alt={cleanDisplayCaption(img.alt) ?? displayCaption ?? ''}
                    loading="lazy"
                    className="w-full h-auto"
                />
            </div>
            {displayCaption && (
                <figcaption className="text-center text-sm text-muted-foreground mt-2">
                    {displayCaption}
                </figcaption>
            )}
        </figure>
    )
}

function GalleryBlock({
    images,
}: {
    images: Array<{ media?: MediaObject | number | string | null; externalUrl?: string; caption?: string }>
}) {
    if (!images || images.length === 0) return null
    const resolved: ResolvedGalleryImage[] = []
    for (const item of images) {
        const img = resolveImage(item.media, item.externalUrl)
        if (!img) continue
        resolved.push({
            url: img.url,
            alt: img.alt ?? item.caption ?? '',
            caption: item.caption,
        })
    }
    if (resolved.length === 0) return null
    return <NewsGalleryBlock images={resolved} />
}

function YoutubeBlock({ url, caption }: { url: string; caption?: string }) {
    const id = extractYoutubeId(url)
    if (!id) return null
    return (
        <figure className="my-8">
            <div className="relative aspect-video overflow-hidden rounded-lg">
                <iframe
                    src={`https://www.youtube.com/embed/${id}`}
                    title={caption ?? 'YouTube video'}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                />
            </div>
            {caption && (
                <figcaption className="text-center text-sm text-muted-foreground mt-2">
                    {caption}
                </figcaption>
            )}
        </figure>
    )
}

function LinkListBlock({
    title,
    links,
}: {
    title?: string
    links: Array<{ label: string; href: string }>
}) {
    if (!links || links.length === 0) return null
    return (
        <nav className="my-8 rounded-xl border bg-muted/30 p-5">
            {title && <h3 className="mb-3 text-lg font-semibold">{title}</h3>}
            <ul className="flex flex-col gap-1">
                {links.map((link, i) => {
                    const ext = isExternal(link.href)
                    return (
                        <li key={i}>
                            <Link
                                href={link.href}
                                target={ext ? '_blank' : undefined}
                                rel={ext ? 'noopener noreferrer' : undefined}
                                className="group/row flex items-center gap-3 rounded-md border border-transparent px-3 py-2 transition-all duration-200 hover:border-border hover:bg-muted/60"
                            >
                                <span className="shrink-0 rounded-md bg-muted p-2 text-muted-foreground transition-colors group-hover/row:bg-background">
                                    <FileText className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                                    {link.label}
                                </span>
                                <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/row:opacity-100" />
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </nav>
    )
}

const HERO_BTN_SIZE_CLS: Record<HeroButtonSize, string> = {
    sm: 'h-10 rounded-xl px-5 text-sm',
    md: 'h-11 rounded-xl px-6 text-sm sm:text-base',
    lg: 'h-12 rounded-xl px-7 text-base',
}

const HERO_BTN_PRIMARY_COLOR_CLS: Record<HeroButtonColor, string> = {
    blue: 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500',
    emerald: 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-500',
    amber: 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30 hover:bg-amber-400',
    rose: 'bg-rose-600 text-white shadow-lg shadow-rose-600/30 hover:bg-rose-500',
    purple: 'bg-purple-600 text-white shadow-lg shadow-purple-600/30 hover:bg-purple-500',
    cyan: 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/30 hover:bg-cyan-400',
    slate: 'bg-slate-800 text-white shadow-lg shadow-slate-900/30 hover:bg-slate-700',
}

const HERO_BTN_OUTLINE_LIGHT_CLS: Record<HeroButtonColor, string> = {
    blue: 'border-2 border-blue-600 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:border-blue-400 dark:hover:bg-blue-950/40',
    emerald: 'border-2 border-emerald-600 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:border-emerald-400 dark:hover:bg-emerald-950/40',
    amber: 'border-2 border-amber-500 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:border-amber-400 dark:hover:bg-amber-950/40',
    rose: 'border-2 border-rose-600 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:border-rose-400 dark:hover:bg-rose-950/40',
    purple: 'border-2 border-purple-600 text-purple-600 hover:bg-purple-50 dark:text-purple-400 dark:border-purple-400 dark:hover:bg-purple-950/40',
    cyan: 'border-2 border-cyan-600 text-cyan-600 hover:bg-cyan-50 dark:text-cyan-400 dark:border-cyan-400 dark:hover:bg-cyan-950/40',
    slate: 'border-2 border-slate-700 text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:border-slate-400 dark:hover:bg-slate-800',
}

const HERO_BTN_OUTLINE_DARK_CLS: Record<HeroButtonColor, string> = {
    blue: 'border-2 border-blue-400/80 bg-blue-500/10 text-white backdrop-blur-sm hover:bg-blue-500/25',
    emerald: 'border-2 border-emerald-400/80 bg-emerald-500/10 text-white backdrop-blur-sm hover:bg-emerald-500/25',
    amber: 'border-2 border-amber-400/80 bg-amber-500/10 text-white backdrop-blur-sm hover:bg-amber-500/25',
    rose: 'border-2 border-rose-400/80 bg-rose-500/10 text-white backdrop-blur-sm hover:bg-rose-500/25',
    purple: 'border-2 border-purple-400/80 bg-purple-500/10 text-white backdrop-blur-sm hover:bg-purple-500/25',
    cyan: 'border-2 border-cyan-400/80 bg-cyan-500/10 text-white backdrop-blur-sm hover:bg-cyan-500/25',
    slate: 'border-2 border-white/60 bg-transparent text-white hover:bg-white/15',
}

function HeroBlock(props: Extract<Block, { blockType: 'hero' }> & { fullBleed?: boolean }) {
    const {
        variant,
        badgeText,
        badgeIcon,
        title,
        subtitle,
        accentColor,
        backgroundImage,
        externalImageUrl,
        backgroundImages,
        slideInterval,
        badges,
        highlights,
        fullBleed,
    } = props

    const BadgeIcon = getLucideIcon(badgeIcon, Plane)
    const heroButtons = parseHeroButtons(props).filter((b) => b.label.trim() && b.href.trim())

    const renderHeroButtons = (isLightSurface = false) => {
        if (heroButtons.length === 0) return null
        return (
            <div
                className={
                    isLightSurface
                        ? 'mt-6 flex flex-wrap items-center gap-3'
                        : 'mt-8 flex w-full max-w-4xl flex-wrap items-center justify-center gap-3 sm:gap-3.5'
                }
            >
                {heroButtons.map((btn, idx) => {
                    const style: HeroButtonStyle = btn.style ?? 'primary'
                    const color: HeroButtonColor = btn.color ?? 'blue'
                    const size: HeroButtonSize = btn.size ?? 'lg'
                    const sizeCls = HERO_BTN_SIZE_CLS[size] ?? HERO_BTN_SIZE_CLS.lg

                    let variantCls = ''
                    if (style === 'primary') {
                        variantCls = HERO_BTN_PRIMARY_COLOR_CLS[color] ?? HERO_BTN_PRIMARY_COLOR_CLS.blue
                    } else if (style === 'white') {
                        variantCls = isLightSurface
                            ? 'border border-border bg-white text-slate-900 shadow-sm hover:bg-slate-50'
                            : 'bg-white text-slate-900 shadow-lg hover:bg-slate-100'
                    } else if (style === 'outline') {
                        variantCls = isLightSurface
                            ? HERO_BTN_OUTLINE_LIGHT_CLS[color] ?? HERO_BTN_OUTLINE_LIGHT_CLS.blue
                            : HERO_BTN_OUTLINE_DARK_CLS[color] ?? HERO_BTN_OUTLINE_DARK_CLS.slate
                    } else {
                        variantCls = isLightSurface
                            ? 'border border-border bg-background/80 text-foreground backdrop-blur-sm hover:bg-muted'
                            : 'border border-white/35 bg-white/10 text-white backdrop-blur-md hover:border-white hover:bg-white hover:text-slate-900'
                    }

                    const isTrailingArrow = btn.icon === 'ArrowRight'
                    const LeadingIcon =
                        btn.icon && !isTrailingArrow ? getLucideIcon(btn.icon) : null

                    return (
                        <SmartActionLink
                            key={idx}
                            href={btn.href}
                            className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-200 hover:-translate-y-0.5 ${sizeCls} ${variantCls}`}
                        >
                            {LeadingIcon && <LeadingIcon className="h-4 w-4 shrink-0" />}
                            <span>{btn.label}</span>
                            {isTrailingArrow && <ArrowRight className="h-4 w-4 shrink-0" />}
                        </SmartActionLink>
                    )
                })}
            </div>
        )
    }

    if (variant === 'minimal') {
        const c = getColorClasses(accentColor)
        return (
            <section className={`my-8 rounded-2xl border-l-4 bg-muted/40 px-8 py-10 ${c.border.replace('hover:', '')}`}>
                {badgeText && (
                    <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {BadgeIcon && <BadgeIcon className="h-4 w-4" />}
                        <span>{badgeText}</span>
                    </div>
                )}
                {title?.trim() && (
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
                )}
                {subtitle && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{subtitle}</p>}
                {renderHeroButtons(true)}
            </section>
        )
    }

    const resolveHeroSlides = (defaultFallback?: string): Array<{ url: string; alt?: string }> => {
        if (Array.isArray(backgroundImages) && backgroundImages.length > 0) {
            const list = backgroundImages
                .map((it) => resolveImage(it.media, it.externalUrl))
                .filter((im): im is ResolvedImage => Boolean(im))
                .map((im) => ({ url: im.url, alt: im.alt ?? title ?? 'Hero' }))
            if (list.length > 0) return list
        }
        const single = resolveImage(backgroundImage, externalImageUrl || defaultFallback)
        return single ? [{ url: single.url, alt: single.alt ?? title ?? 'Hero' }] : []
    }

    if (variant === 'fullscreen') {
        const slides = resolveHeroSlides('/hero-contact-us.webp')
        return (
            <section className="relative overflow-hidden p-0">
                <div className="absolute inset-0 z-0">
                    <HeroBackgroundSlideshow
                        images={slides}
                        intervalSec={slideInterval}
                        scaleClass="scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-900/55 to-slate-950/90" />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.18),transparent_60%)]" />
                </div>

                <div className="container relative z-10 mx-auto flex flex-col items-center justify-center px-4 pt-24 pb-14 text-center md:pt-36 md:pb-20 lg:pt-44 lg:pb-24">
                    {badgeText && (
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium tracking-wide text-sky-100 backdrop-blur-md sm:text-sm">
                            {BadgeIcon && <BadgeIcon className="h-3.5 w-3.5 text-sky-300" />}
                            <span>{badgeText}</span>
                        </div>
                    )}

                    {title?.trim() && (
                        <h1 className="max-w-4xl text-4xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-5xl md:text-6xl lg:text-7xl">
                            {title}
                        </h1>
                    )}

                    {subtitle && (
                        subtitle.includes('\n---\n') ? (
                            (() => {
                                const [primarySub, secondarySub] = subtitle.split('\n---\n')
                                const hasTitle = Boolean(title?.trim())
                                return (
                                    <div className={`${hasTitle ? 'mt-5 ' : ''}flex max-w-3xl flex-col items-center text-center`}>
                                        {hasTitle ? (
                                            <p className="whitespace-pre-line text-base font-medium leading-relaxed text-slate-100/95 sm:text-lg md:text-xl">
                                                {primarySub.trim()}
                                            </p>
                                        ) : (
                                            <h1 className="whitespace-pre-line text-base font-medium leading-relaxed text-slate-100/95 sm:text-lg md:text-xl">
                                                {primarySub.trim()}
                                            </h1>
                                        )}
                                        <div className="my-3.5 h-px w-28 bg-gradient-to-r from-transparent via-sky-300/80 to-transparent sm:w-44" />
                                        <p className="whitespace-pre-line text-sm font-normal leading-relaxed tracking-wide text-sky-100/80 sm:text-base md:text-lg">
                                            {secondarySub.trim()}
                                        </p>
                                    </div>
                                )
                            })()
                        ) : (
                            <p className={`${title?.trim() ? 'mt-5 ' : ''}max-w-2xl whitespace-pre-line text-base leading-relaxed text-slate-200/95 sm:text-lg md:text-xl`}>
                                {subtitle}
                            </p>
                        )
                    )}

                    {badges && badges.length > 0 && (
                        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                            {badges.map((b, idx) => (
                                <Badge
                                    key={idx}
                                    variant="secondary"
                                    className="border-white/30 bg-white/15 px-4 py-1.5 text-sm text-white backdrop-blur-sm"
                                >
                                    {b.text}
                                </Badge>
                            ))}
                        </div>
                    )}

                    {renderHeroButtons(false)}

                    {highlights && highlights.length > 0 && (
                        <div className="mt-14 grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 md:mt-20 lg:grid-cols-4 md:gap-4">
                            {highlights.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-left backdrop-blur-md transition-colors hover:bg-white/15"
                                >
                                    <div className="break-words text-base font-bold text-white sm:text-lg">
                                        {item.value}
                                    </div>
                                    <div className="mt-1 whitespace-pre-line break-words text-xs leading-snug text-slate-200/85">
                                        {item.label}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>
        )
    }

    if (variant === 'image') {
        const slides = resolveHeroSlides()
        return (
            <section className={`relative overflow-hidden ${fullBleed ? '' : 'my-8 rounded-2xl'}`}>
                <HeroBackgroundSlideshow images={slides} intervalSec={slideInterval} />
                <div className="absolute inset-0 bg-black/55" />
                <div className="container relative z-10 mx-auto px-6 py-20 text-center text-white md:py-28">
                    {badgeText && (
                        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
                            {BadgeIcon && <BadgeIcon className="h-4 w-4" />}
                            <span>{badgeText}</span>
                        </div>
                    )}
                    {title?.trim() && (
                        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">{title}</h1>
                    )}
                    {subtitle && <p className="mx-auto mt-4 max-w-2xl text-lg text-white/90">{subtitle}</p>}
                    {heroButtons.length > 0 && (
                        <div className="flex justify-center">{renderHeroButtons(false)}</div>
                    )}
                </div>
            </section>
        )
    }

    // gradient (default)
    const c = getColorClasses(accentColor)
    const TopIcon = badgeIcon ? getLucideIcon(badgeIcon) : null
    return (
        <section
            className={`relative overflow-hidden bg-gradient-to-br ${c.gradient} dark:from-blue-950 dark:to-gray-900 ${
                fullBleed ? 'py-20 md:py-32' : 'my-8 rounded-2xl px-8 py-20 md:py-28'
            }`}
        >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.14),transparent_55%)]" />
            <div className="container relative z-10 mx-auto px-4 text-center text-white">
                {TopIcon && !badgeText && (
                    <div className="mb-6 inline-block rounded-full bg-white/20 p-3 dark:bg-white/10">
                        <TopIcon className="h-8 w-8" />
                    </div>
                )}
                {badgeText && (
                    <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-sm sm:text-sm">
                        {TopIcon && <TopIcon className="h-4 w-4" />}
                        <span>{badgeText}</span>
                    </div>
                )}
                {title?.trim() && (
                    <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">{title}</h1>
                )}
                {subtitle && (
                    <p className="mx-auto mt-5 max-w-3xl text-lg text-white/90 md:text-xl">{subtitle}</p>
                )}
                {badges && badges.length > 0 && (
                    <div className="mt-7 flex flex-wrap justify-center gap-3">
                        {badges.map((b, idx) => (
                            <Badge
                                key={idx}
                                variant="secondary"
                                className="border-white/30 bg-white/20 px-4 py-2 text-sm text-white dark:bg-white/10 sm:text-base"
                            >
                                {b.text}
                            </Badge>
                        ))}
                    </div>
                )}
                {heroButtons.length > 0 && (
                    <div className="flex justify-center">{renderHeroButtons(false)}</div>
                )}
            </div>
        </section>
    )
}

function StatsCounterBlock(props: Extract<Block, { blockType: 'statsCounter' }>) {
    const {
        variant = 'strip',
        accentColor = 'blue',
        background = 'default',
        sectionIcon,
        title,
        description,
        items,
    } = props
    if (!items || items.length === 0) return null

    const c = getColorClasses(accentColor)
    const SectionIcon = getLucideIcon(sectionIcon)
    const colsClass =
        items.length === 1
            ? 'grid-cols-1'
            : items.length === 2
              ? 'md:grid-cols-2'
              : items.length === 3
                ? 'md:grid-cols-3'
                : 'md:grid-cols-2 lg:grid-cols-4'

    if (variant === 'cards') {
        return (
            <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
                <div className="container mx-auto max-w-[1000px] space-y-8 px-4">
                    {title && (
                        <div className="flex items-center gap-3">
                            {SectionIcon && (
                                <div className={`rounded-full p-3 ${c.iconBg}`}>
                                    <SectionIcon className={`h-6 w-6 ${c.iconText}`} />
                                </div>
                            )}
                            <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
                        </div>
                    )}
                    <div className={`grid gap-6 ${colsClass}`}>
                        {items.map((item, idx) => (
                            <Card key={idx} className="text-center dark:border-gray-800 dark:bg-gray-800/80">
                                <CardContent className="pt-6">
                                    <div className={`mb-2 text-3xl font-bold ${c.iconText}`}>
                                        {item.prefix}
                                        <AnimatedCounter end={item.value} suffix={item.suffix ?? ''} />
                                    </div>
                                    <div className="text-sm text-muted-foreground">{item.label}</div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                    {description && (
                        <p className="leading-relaxed text-muted-foreground">{description}</p>
                    )}
                </div>
            </section>
        )
    }

    return (
        <section className={`${sectionBgClass(background)} border-b py-14 dark:border-gray-800 md:py-16`}>
            <div className="container mx-auto space-y-8 px-4">
                {title && (
                    <div className="text-center">
                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
                    </div>
                )}
                <div className={`grid gap-8 ${colsClass}`}>
                    {items.map((item, idx) => (
                        <div key={idx} className="text-center">
                            <div className={`text-4xl font-bold ${c.iconText}`}>
                                {item.prefix}
                                <AnimatedCounter end={item.value} suffix={item.suffix ?? ''} />
                            </div>
                            <div className="mt-2 text-muted-foreground">{item.label}</div>
                        </div>
                    ))}
                </div>
                {description && (
                    <p className="mx-auto max-w-3xl text-center text-muted-foreground">{description}</p>
                )}
            </div>
        </section>
    )
}

function FeatureSplitBlock(props: Extract<Block, { blockType: 'featureSplit' }>) {
    const {
        badgeText,
        badgeIcon,
        accentColor = 'blue',
        imagePosition = 'right',
        background = 'default',
        title,
        description,
        bullets,
        ctaLabel,
        ctaHref,
        images = [],
    } = props

    const c = getColorClasses(accentColor)
    const BadgeIcon = getLucideIcon(badgeIcon)
    const resolvedImages = images
        .map((it) => ({
            img: resolveImage(it.media, it.externalUrl),
            alt: it.alt ?? title,
            bgColor: it.bgColor,
            fit: it.fit ?? 'cover',
        }))
        .filter((it): it is { img: ResolvedImage; alt: string; bgColor: string | undefined; fit: 'cover' | 'contain' } => Boolean(it.img))

    const textCol = (
        <div className="flex flex-col justify-center space-y-5">
            {badgeText && (
                <div className={`inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${c.iconBg} ${c.iconText}`}>
                    {BadgeIcon && <BadgeIcon className="h-4 w-4" />}
                    <span>{badgeText}</span>
                </div>
            )}
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.5rem] lg:leading-tight">
                {title}
            </h2>
            {description && (
                <p className="text-base leading-relaxed text-muted-foreground">{description}</p>
            )}
            {bullets && bullets.length > 0 && (
                <ul className="space-y-3 pt-1">
                    {bullets.map((b, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${c.iconBg} ${c.iconText}`}>
                                <CheckCircle2 className="h-4 w-4" />
                            </span>
                            <span className="text-sm sm:text-base">{b.text}</span>
                        </li>
                    ))}
                </ul>
            )}
            {ctaLabel && ctaHref && (
                <div className="pt-3">
                    <Button
                        asChild
                        size="lg"
                        className="cursor-pointer rounded-xl bg-blue-600 px-6 text-white shadow-md shadow-blue-600/20 hover:bg-blue-700"
                    >
                        <SmartActionLink href={ctaHref}>{ctaLabel}</SmartActionLink>
                    </Button>
                </div>
            )}
        </div>
    )

    const renderPhotoCard = (
        item: { img: ResolvedImage; alt: string; bgColor?: string; fit: 'cover' | 'contain' },
        maxHeightClass: string,
        idx: number,
    ) => (
        <div
            key={idx}
            className="group relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl border border-border/60 shadow-sm transition-shadow hover:shadow-lg"
            style={item.bgColor ? { background: item.bgColor } : undefined}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={item.img.url}
                alt={item.alt}
                loading="lazy"
                className={`block ${maxHeightClass} w-auto max-w-full object-contain transition-transform duration-500 group-hover:scale-[1.02] ${
                    item.fit === 'contain' ? 'p-4' : ''
                }`}
            />
        </div>
    )

    const mediaCol =
        resolvedImages.length === 0 ? null : resolvedImages.length === 1 ? (
            <div>{renderPhotoCard(resolvedImages[0], 'max-h-[420px]', 0)}</div>
        ) : (
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-4">
                    {resolvedImages[0] && renderPhotoCard(resolvedImages[0], 'max-h-[260px]', 0)}
                    {resolvedImages[1] && renderPhotoCard(resolvedImages[1], 'max-h-[260px]', 1)}
                </div>
                <div className="space-y-4 pt-8">
                    {resolvedImages[2] && renderPhotoCard(resolvedImages[2], 'max-h-[260px]', 2)}
                    {resolvedImages[3] && renderPhotoCard(resolvedImages[3], 'max-h-[260px]', 3)}
                </div>
            </div>
        )

    return (
        <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className={`grid items-center gap-12 ${mediaCol ? 'lg:grid-cols-2' : 'max-w-3xl mx-auto'}`}>
                    {imagePosition === 'left' && mediaCol}
                    {textCol}
                    {imagePosition !== 'left' && mediaCol}
                </div>
            </div>
        </section>
    )
}

function CTABannerBlock(props: Extract<Block, { blockType: 'ctaBanner' }>) {
    const {
        style = 'gradient',
        align = 'center',
        size = 'normal',
        accentColor = 'blue',
        icon,
        badgeText,
        title,
        subtitle,
        buttons,
        primaryLabel,
        primaryHref,
        secondaryLabel,
        secondaryHref,
    } = props

    const c = getColorClasses(accentColor)
    const TopIcon = getLucideIcon(icon)

    const legacyButtons: Array<{ label: string; href: string; variant: 'solid' | 'outline' | 'dark' }> = []
    if (primaryLabel && primaryHref) {
        legacyButtons.push({ label: primaryLabel, href: primaryHref, variant: 'solid' })
    }
    if (secondaryLabel && secondaryHref) {
        legacyButtons.push({ label: secondaryLabel, href: secondaryHref, variant: 'outline' })
    }

    const resolvedButtons = Array.isArray(buttons)
        ? buttons
              .filter((b) => b && b.label && b.href)
              .map((b, idx) => ({
                  label: b.label,
                  href: b.href,
                  variant: (b.variant ?? (idx === 0 ? 'solid' : 'outline')) as 'solid' | 'outline' | 'dark',
              }))
        : legacyButtons

    const paddingCls =
        size === 'compact'
            ? 'py-10 md:py-12'
            : size === 'large'
              ? 'py-24 md:py-28'
              : 'py-16 md:py-20'

    const isLeft = align === 'left'

    const bgCls =
        style === 'dark'
            ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950'
            : `bg-gradient-to-br ${c.gradient} dark:from-slate-900 dark:via-blue-950 dark:to-slate-900`

    const content = (
        <div
            className={`flex flex-col space-y-5 text-white ${paddingCls} ${
                isLeft ? 'items-start text-left' : 'items-center text-center'
            }`}
        >
            {(TopIcon || badgeText) && (
                <div className="flex flex-wrap items-center gap-3">
                    {TopIcon && (
                        <div className="inline-flex rounded-full bg-white/20 p-3 dark:bg-white/10">
                            <TopIcon className="h-7 w-7 text-white" />
                        </div>
                    )}
                    {badgeText && (
                        <span className="inline-flex items-center rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-sm">
                            {badgeText}
                        </span>
                    )}
                </div>
            )}

            <h2 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
                {title}
            </h2>

            {subtitle && (
                <p className="max-w-[680px] text-base leading-relaxed text-white/90 sm:text-lg md:text-xl">
                    {subtitle}
                </p>
            )}

            {resolvedButtons.length > 0 && (
                <div
                    className={`flex flex-wrap gap-3.5 pt-2 ${
                        isLeft ? 'justify-start' : 'justify-center'
                    }`}
                >
                    {resolvedButtons.map((btn, idx) => {
                        const variantCls =
                            btn.variant === 'dark'
                                ? 'bg-slate-950/85 text-white border border-white/20 shadow-lg hover:bg-slate-900'
                                : btn.variant === 'outline'
                                  ? 'border border-white/35 bg-white/10 text-white backdrop-blur-sm hover:bg-white hover:text-blue-700'
                                  : 'bg-white text-blue-700 shadow-lg hover:bg-blue-50'

                        return (
                            <Button
                                key={idx}
                                asChild
                                size="lg"
                                variant={btn.variant === 'outline' ? 'outline' : 'default'}
                                className={`h-12 cursor-pointer rounded-xl px-7 text-base font-semibold transition-all hover:-translate-y-0.5 ${variantCls}`}
                            >
                                <SmartActionLink
                                    href={btn.href}
                                    className="inline-flex items-center gap-2"
                                >
                                    {btn.href.startsWith('mailto:') && <Mail className="h-4 w-4" />}
                                    {btn.href.startsWith('tel:') && <Phone className="h-4 w-4" />}
                                    <span>{btn.label}</span>
                                    {btn.variant === 'outline' &&
                                        !btn.href.startsWith('mailto:') &&
                                        !btn.href.startsWith('tel:') && (
                                            <ArrowRight className="h-4 w-4" />
                                        )}
                                </SmartActionLink>
                            </Button>
                        )
                    })}
                </div>
            )}
        </div>
    )

    if (style === 'card') {
        return (
            <section className="py-10 md:py-14">
                <div className="container mx-auto px-4">
                    <div
                        className={`relative overflow-hidden rounded-3xl px-6 shadow-2xl sm:px-10 md:px-14 ${bgCls}`}
                    >
                        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.16),transparent_55%)]" />
                        <div className="relative">{content}</div>
                    </div>
                </div>
            </section>
        )
    }

    return (
        <section className={`relative overflow-hidden ${bgCls}`}>
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.16),transparent_55%)]" />
            <div className="container relative mx-auto px-4">{content}</div>
        </section>
    )
}

function TestimonialsBlock(props: Extract<Block, { blockType: 'testimonials' }>) {
    const {
        badgeText = 'Випускники',
        badgeIcon = 'Users',
        background = 'muted',
        title,
        subtitle,
        items,
    } = props
    if (!items || items.length === 0) return null
    const BadgeIcon = getLucideIcon(badgeIcon, Users)

    return (
        <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
            <div className="container mx-auto space-y-10 px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col items-center space-y-4 text-center">
                    {badgeText && (
                        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300">
                            {BadgeIcon && <BadgeIcon className="h-4 w-4" />}
                            <span>{badgeText}</span>
                        </div>
                    )}
                    <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">{title}</h2>
                    {subtitle && (
                        <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">{subtitle}</p>
                    )}
                </div>

                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {items.map((item, idx) => {
                        const c = getColorClasses(item.color)
                        const initials =
                            item.initials ||
                            item.name
                                .split(/\s+/)
                                .map((w) => w[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase()
                        return (
                            <Card
                                key={idx}
                                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-border/70 transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-500/5 dark:hover:border-blue-700/60"
                            >
                                <CardHeader className="space-y-4 pb-2">
                                    <div className="flex items-center justify-between">
                                        <div
                                            className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${c.gradient} text-lg font-bold text-white shadow-md`}
                                        >
                                            {initials}
                                        </div>
                                        <Quote className="h-8 w-8 text-blue-500/15 transition-colors group-hover:text-blue-500/30" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-lg">{item.name}</CardTitle>
                                        {item.role && (
                                            <CardDescription className="text-sm font-medium text-blue-600 dark:text-blue-400">
                                                {item.role}
                                            </CardDescription>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="pt-2">
                                    <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                                        «{item.quote}»
                                    </p>
                                </CardContent>
                            </Card>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}

function PartnersStripBlock(props: Extract<Block, { blockType: 'partnersStrip' }>) {
    const { badgeText = 'Акредитація та партнери', badgeIcon = 'ShieldCheck', items } = props
    if (!items || items.length === 0) return null
    const BadgeIcon = getLucideIcon(badgeIcon, ShieldCheck)

    return (
        <section className="border-t border-border/60 bg-background py-12 md:py-16">
            <div className="container mx-auto px-4">
                <div className="flex flex-col items-center space-y-6 text-center">
                    {badgeText && (
                        <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                            {BadgeIcon && <BadgeIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
                            <span>{badgeText}</span>
                        </div>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                        {items.map((item, idx) => {
                            const cls =
                                'rounded-xl border border-border/70 bg-muted/40 px-5 py-3 text-sm font-medium text-foreground/80 transition-colors hover:border-blue-300 hover:bg-blue-50/50 dark:hover:border-blue-700/60 dark:hover:bg-blue-950/30'
                            if (item.href) {
                                return (
                                    <SmartActionLink key={idx} href={item.href} className={cls}>
                                        {item.label}
                                    </SmartActionLink>
                                )
                            }
                            return (
                                <div key={idx} className={cls}>
                                    {item.label}
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>
        </section>
    )
}

function ContactsSectionBlock(props: Extract<Block, { blockType: 'contactsSection' }>) {
    const {
        sectionIcon = 'Phone',
        background = 'muted',
        title = 'Контакти',
        description,
        departments = [],
        showAddressBlock = true,
    } = props
    const SectionIcon = getLucideIcon(sectionIcon, Phone)

    return (
        <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
            <div className="container mx-auto space-y-10 px-4 sm:px-6 lg:px-8">
                {(title || description) && (
                    <div className="flex flex-col items-center space-y-4 text-center">
                        {SectionIcon && (
                            <div className="inline-block rounded-full bg-blue-100 p-2.5 dark:bg-blue-900/30">
                                <SectionIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                            </div>
                        )}
                        {title && <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>}
                        {description && <p className="max-w-[700px] text-muted-foreground">{description}</p>}
                    </div>
                )}

                {departments.length > 0 && (
                    <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                        {departments.map((dept, idx) => {
                            const DeptIcon = getLucideIcon(dept.icon, Users)
                            const c = getColorClasses(dept.color)
                            return (
                                <Card key={idx}>
                                    <CardHeader>
                                        <div className="flex items-center gap-2.5">
                                            {DeptIcon && <DeptIcon className={`h-5 w-5 ${c.iconText}`} />}
                                            <CardTitle className="text-lg">{dept.title}</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {dept.entries?.map((entry, eIdx) => (
                                            <div key={eIdx} className="space-y-1">
                                                {entry.role && <div className="font-medium">{entry.role}</div>}
                                                {entry.person && (
                                                    <div className="text-sm text-muted-foreground">{entry.person}</div>
                                                )}
                                                {entry.note && (
                                                    <div className="text-xs text-muted-foreground">{entry.note}</div>
                                                )}
                                                {entry.phone && (
                                                    <div className="flex items-center gap-2 pt-0.5">
                                                        <Phone className={`h-3.5 w-3.5 ${c.iconText}`} />
                                                        <a href={`tel:${entry.phone.replace(/[^\d+]/g, '')}`} className="text-sm hover:underline">
                                                            {entry.phone}
                                                        </a>
                                                    </div>
                                                )}
                                                {entry.email && (
                                                    <div className="flex items-center gap-2">
                                                        <Mail className={`h-3.5 w-3.5 ${c.iconText}`} />
                                                        <a href={`mailto:${entry.email}`} className="text-sm hover:underline">
                                                            {entry.email}
                                                        </a>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                        {dept.footerNote && (
                                            <p className="text-xs text-muted-foreground">{dept.footerNote}</p>
                                        )}
                                        {dept.ctaLabel && dept.ctaHref && (
                                            <Button asChild className="w-full bg-blue-600 text-white hover:bg-blue-700">
                                                <SmartActionLink href={dept.ctaHref}>{dept.ctaLabel}</SmartActionLink>
                                            </Button>
                                        )}
                                    </CardContent>
                                </Card>
                            )
                        })}
                    </div>
                )}

                {showAddressBlock && <AdressBlock />}
            </div>
        </section>
    )
}

function DynamicShowcaseBlock({
    block,
    dynamicData,
}: {
    block: Extract<Block, { blockType: 'dynamicShowcase' }>
    dynamicData?: PageDynamicData
}) {
    if (block.widget === 'courses') {
        const courses = dynamicData?.courses ?? []
        return (
            <Suspense>
                <Courses courses={courses} />
            </Suspense>
        )
    }

    const isLibrary = block.widget === 'libraryNews'
    const isUntagged = block.widget === 'untaggedNews'
    const limit =
        typeof block.limit === 'number' && block.limit > 0
            ? block.limit
            : isLibrary || isUntagged
              ? 6
              : 4
    const news = (
        isLibrary
            ? (dynamicData?.libraryNews ?? [])
            : isUntagged
              ? (dynamicData?.untaggedNews ?? [])
              : (dynamicData?.latestNews ?? [])
    ).slice(0, limit)
    const badgeText = block.badgeText ?? (isLibrary ? 'Бібліотека' : 'Події коледжу')
    const title =
        block.title ??
        (isLibrary ? 'Новини бібліотеки' : isUntagged ? 'Новини без тегів' : 'Останні новини')
    const ctaLabel = block.ctaLabel ?? 'Всі новини'
    const rawCtaHref = block.ctaHref?.trim()
    const ctaHref = isLibrary
        ? !rawCtaHref || rawCtaHref === '/news'
            ? '/news?tag=library'
            : rawCtaHref
        : isUntagged
          ? !rawCtaHref || rawCtaHref === '/news'
              ? '/news?tag=untagged'
              : rawCtaHref
          : rawCtaHref || '/news'

    return (
        <section className={`${sectionBgClass(block.background ?? 'muted')} px-0 py-12 md:py-16`}>
            <div className="container mx-auto space-y-8 px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                    <div className="space-y-2">
                        {badgeText && (
                            <span className="inline-block rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300">
                                {badgeText}
                            </span>
                        )}
                        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">{title}</h2>
                    </div>
                    {ctaLabel && ctaHref && (
                        <Link href={ctaHref}>
                            <Button variant="outline" size="lg" className="rounded-full">
                                {ctaLabel}
                            </Button>
                        </Link>
                    )}
                </div>
                {news.length > 0 ? (
                    <div className="flex flex-col gap-4">
                        {news.map((item) => (
                            <NewsCard key={item.id} news={item} variant="wide" />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-border/80 bg-card/60 p-10 text-center text-sm text-muted-foreground">
                        {isLibrary
                            ? 'Поки що немає новин із тегом «library».'
                            : isUntagged
                              ? 'Поки що немає новин без тегів.'
                              : "Новини з'являться найближчим часом."}
                    </div>
                )}
            </div>
        </section>
    )
}

function hasLexicalContent(val: unknown): boolean {
    if (!val || typeof val !== 'object') return false
    const root = (val as { root?: { children?: unknown[] } }).root
    if (!root || !Array.isArray(root.children)) return false
    const extract = (node: unknown): string => {
        if (!node || typeof node !== 'object') return ''
        const n = node as { text?: string; children?: unknown[] }
        if (typeof n.text === 'string') return n.text
        if (Array.isArray(n.children)) return n.children.map(extract).join('')
        return ''
    }
    return root.children.some((ch) => extract(ch).trim().length > 0)
}

function detectLinkStyle(href: string, kind?: 'document' | 'news' | 'link') {
    const clean = (href || '').trim().toLowerCase()
    if (
        kind === 'document' ||
        clean.startsWith('/documents/') ||
        clean.endsWith('.pdf') ||
        clean.endsWith('.docx') ||
        clean.endsWith('.xlsx') ||
        clean.endsWith('.pptx')
    ) {
        return {
            Icon: FileText,
            iconCls: 'bg-blue-500/12 text-blue-600 dark:bg-blue-500/20 dark:text-sky-300',
        }
    }
    if (kind === 'news' || clean.startsWith('/news/')) {
        return {
            Icon: Newspaper,
            iconCls: 'bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
        }
    }
    if (isExternal(href)) {
        return {
            Icon: ExternalLink,
            iconCls: 'bg-slate-500/12 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
        }
    }
    return {
        Icon: Link2,
        iconCls: 'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
    }
}

function AccordionFAQBlock(
    props: Extract<Block, { blockType: 'accordionFaq' }> & {
        editMode?: boolean
        onAddItem?: () => void
        onSelectItem?: (idx: number) => void
    },
) {
    const {
        sectionIcon,
        accentColor = 'blue',
        background = 'transparent',
        title,
        description,
        items,
        editMode,
        onAddItem,
        onSelectItem,
    } = props
    if (!items || items.length === 0) {
        if (!editMode) return null
    }
    const safeItems = items ?? []
    const SectionIcon = getLucideIcon(sectionIcon)
    const c = getColorClasses(accentColor)
    const isBand = background === 'default' || background === 'muted'
    const defaultOpenValues = safeItems
        .map((it, idx) => (it.defaultOpen ? `faq-${idx}` : null))
        .filter((v): v is string => v !== null)

    const inner = (
        <div className="space-y-6">
            {(title || description) && (
                <div className="space-y-2">
                    <div className="flex items-center gap-3">
                        {SectionIcon && (
                            <div className={`rounded-full p-2.5 ${c.iconBg}`}>
                                <SectionIcon className={`h-5 w-5 ${c.iconText}`} />
                            </div>
                        )}
                        {title && <h2 className="text-3xl font-bold tracking-tight">{title}</h2>}
                    </div>
                    {description && <p className="text-muted-foreground">{description}</p>}
                </div>
            )}

            <Accordion type="multiple" defaultValue={defaultOpenValues} className="space-y-3">
                {safeItems.map((item, idx) => {
                    const links = Array.isArray(item.links)
                        ? item.links.filter((l) => String(l.label ?? '').trim().length > 0)
                        : []
                    const hasText = hasLexicalContent(item.answer)
                    return (
                        <AccordionItem
                            key={idx}
                            value={`faq-${idx}`}
                            className="overflow-hidden rounded-2xl border border-border/80 bg-card/95 px-5 shadow-sm transition hover:border-blue-400/50 dark:border-slate-800/90 dark:bg-slate-900/75"
                        >
                            <div className="flex items-center gap-2">
                                <AccordionTrigger className="flex-1 py-4 text-left text-base font-semibold hover:no-underline sm:text-lg">
                                    <span className="flex min-w-0 flex-wrap items-center gap-2.5">
                                        <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                                        <span className="break-words">{item.question}</span>
                                        {links.length > 0 && (
                                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950/70 dark:text-sky-300">
                                                {links.length}
                                            </span>
                                        )}
                                    </span>
                                </AccordionTrigger>

                                {editMode && onSelectItem && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onSelectItem(idx)
                                        }}
                                        title="Редагувати цей пункт"
                                        className="shrink-0 cursor-pointer rounded-lg bg-blue-600/15 p-1.5 text-blue-600 transition hover:bg-blue-600 hover:text-white dark:text-sky-300"
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>

                            <AccordionContent className="space-y-4 pb-5">
                                {hasText && (
                                    <div className="prose prose-sm max-w-none text-muted-foreground dark:prose-invert">
                                        <RichText data={item.answer as never} />
                                    </div>
                                )}

                                {links.length > 0 && (
                                    <div className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/60 bg-background/70 dark:bg-slate-950/40">
                                        {links.map((lnk, lIdx) => {
                                            const href = String(lnk.href ?? '').trim()
                                            if (!href) {
                                                return (
                                                    <div
                                                        key={lIdx}
                                                        className="flex items-center gap-3 px-4 py-3 text-sm"
                                                    >
                                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-muted-foreground">
                                                            <CheckCircle2 className="h-4 w-4" />
                                                        </span>
                                                        <span className="min-w-0 flex-1 font-medium leading-snug text-foreground">
                                                            {lnk.label}
                                                        </span>
                                                    </div>
                                                )
                                            }
                                            const st = detectLinkStyle(href, lnk.kind)
                                            const LinkIcon = st.Icon
                                            const ext = isExternal(href)
                                            return (
                                                <SmartActionLink
                                                    key={lIdx}
                                                    href={href}
                                                    className="group flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-blue-50/60 dark:hover:bg-blue-950/30"
                                                >
                                                    <span
                                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${st.iconCls}`}
                                                    >
                                                        <LinkIcon className="h-4 w-4" />
                                                    </span>
                                                    <span className="min-w-0 flex-1 font-medium leading-snug text-foreground group-hover:text-blue-600 dark:group-hover:text-sky-300">
                                                        {lnk.label}
                                                    </span>
                                                    {ext ? (
                                                        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-600" />
                                                    ) : (
                                                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                                                    )}
                                                </SmartActionLink>
                                            )
                                        })}
                                    </div>
                                )}
                            </AccordionContent>
                        </AccordionItem>
                    )
                })}
            </Accordion>

            {editMode && onAddItem && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation()
                        onAddItem()
                    }}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-blue-500/45 bg-blue-50/40 px-4 py-3.5 text-xs font-semibold text-blue-600 transition hover:border-blue-500 hover:bg-blue-50 dark:bg-blue-950/20 dark:text-sky-300"
                >
                    <Plus className="h-4 w-4" />
                    <span>Додати пункт акордеона</span>
                </button>
            )}
        </div>
    )

    if (isBand) {
        return (
            <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
                <div className="container mx-auto max-w-[960px] px-4">{inner}</div>
            </section>
        )
    }

    return <section className="my-6 p-0 md:my-8">{inner}</section>
}

function MediaTextListBlock({
    title,
    description,
    imagePosition = 'left',
    imageFit = 'cover',
    background = 'transparent',
    items = [],
}: Extract<Block, { blockType: 'mediaTextList' }>) {
    if (!items || items.length === 0) return null

    const isBand = background === 'default' || background === 'muted'
    const isRight = imagePosition === 'right'

    const inner = (
        <div className="space-y-6">
            {(title || description) && (
                <div className="space-y-2 text-center">
                    {title && <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>}
                    {description && (
                        <p className="mx-auto max-w-2xl text-base text-muted-foreground">{description}</p>
                    )}
                </div>
            )}

            <div className="space-y-6">
                {items.map((item, idx) => {
                    const img = resolveImage(item.media, item.externalUrl)

                    const mediaCol = (
                        <div className="flex items-center justify-center bg-muted/30 p-4 sm:p-5">
                            {img ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={img.url}
                                    alt={img.alt ?? item.title ?? ''}
                                    loading="lazy"
                                    className={
                                        imageFit === 'contain'
                                            ? 'max-h-[300px] w-auto max-w-full rounded-xl object-contain shadow-sm'
                                            : 'aspect-[3/4] w-full max-w-[230px] rounded-xl object-cover object-top shadow-sm'
                                    }
                                />
                            ) : (
                                <div className="flex aspect-[3/4] w-full max-w-[230px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground">
                                    <User className="h-12 w-12 opacity-40" />
                                </div>
                            )}
                        </div>
                    )

                    const textCol = (
                        <div className="flex flex-col justify-center space-y-2 p-6 sm:p-8">
                            {item.badge && (
                                <div className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                                    {item.badge}
                                </div>
                            )}
                            {item.title && (
                                <h3 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                                    {item.title}
                                </h3>
                            )}
                            {item.subtitle && (
                                <p className="text-sm font-medium text-foreground/80 sm:text-base">
                                    {item.subtitle}
                                </p>
                            )}
                            {item.description && (
                                <p className="whitespace-pre-line pt-1 text-sm leading-relaxed text-muted-foreground sm:text-base">
                                    {item.description}
                                </p>
                            )}
                        </div>
                    )

                    return (
                        <article
                            key={idx}
                            className={`grid grid-cols-1 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm ${
                                isRight ? 'md:grid-cols-[1fr_260px]' : 'md:grid-cols-[260px_1fr]'
                            }`}
                        >
                            {isRight ? (
                                <>
                                    <div className="order-1 md:order-2">{mediaCol}</div>
                                    <div className="order-2 md:order-1 flex flex-col justify-center">{textCol}</div>
                                </>
                            ) : (
                                <>
                                    {mediaCol}
                                    {textCol}
                                </>
                            )}
                        </article>
                    )
                })}
            </div>
        </div>
    )

    if (isBand) {
        return (
            <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
                <div className="container mx-auto max-w-5xl px-4 sm:px-6">{inner}</div>
            </section>
        )
    }

    return <section className="my-6 p-0 md:my-8">{inner}</section>
}

const GRID_COLS: Record<string, string> = {
    '1': 'grid-cols-1',
    '2': 'sm:grid-cols-2',
    '3': 'sm:grid-cols-2 lg:grid-cols-3',
    '4': 'sm:grid-cols-2 lg:grid-cols-4',
}

function CardGridBlock({
    blockName,
    sectionIcon,
    sectionColor = 'blue',
    background = 'transparent',
    title,
    description,
    columns = '3',
    cards,
    editMode,
    onAddCard,
    onSelectCard,
}: Extract<Block, { blockType: 'cardGrid' }> & {
    editMode?: boolean
    onAddCard?: () => void
    onSelectCard?: (cardIdx: number) => void
}) {
    if ((!cards || cards.length === 0) && !editMode) return null
    const safeCards = cards ?? []
    const SectionIcon = getLucideIcon(sectionIcon)
    const sc = getColorClasses(sectionColor)
    const isBand = background === 'default' || background === 'muted'
    const groups = groupMergedCards(safeCards, blockName)
    const maxCols = Math.max(1, Number(columns) || 3)

    const renderAccordionCard = (card: CardData, index: number, insideMerged = false) => {
        const c = getColorClasses(card.color)
        const Icon = getLucideIcon(card.icon)
        return (
            <details
                key={index}
                className={
                    insideMerged
                        ? 'group py-3 first:pt-0 last:pb-0'
                        : 'group rounded-xl border bg-card transition hover:shadow-sm dark:border-gray-800 dark:bg-gray-900/90'
                }
            >
                <summary
                    className={`flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden ${
                        insideMerged ? 'py-1' : 'p-5'
                    }`}
                >
                    <div className="flex min-w-0 items-center gap-3">
                        {Icon && (
                            <div
                                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.iconBg}`}
                            >
                                <Icon className={`h-5 w-5 ${c.iconText}`} />
                            </div>
                        )}
                        <span className="text-base font-semibold sm:text-lg">{card.title}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        {editMode && onSelectCard && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    onSelectCard(index)
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                                <Pencil className="h-3 w-3" /> Змінити
                            </button>
                        )}
                        <ChevronDown className="h-5 w-5 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                    </div>
                </summary>
                <div
                    className={`space-y-3 border-t border-border/60 dark:border-gray-800/80 ${
                        insideMerged ? 'mt-2 pt-3' : 'px-5 py-4'
                    }`}
                >
                    {card.description && (
                        <p className="text-sm leading-relaxed text-muted-foreground">{card.description}</p>
                    )}
                    {card.bullets && card.bullets.length > 0 && (
                        <div className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/60 bg-background/70 dark:bg-slate-950/40">
                            {card.bullets.map((b, bIdx) => {
                                const parsed = parseCardBullet(b.text)
                                if (!parsed.label.trim()) return null
                                if (!parsed.href) {
                                    return (
                                        <div
                                            key={bIdx}
                                            className="flex items-center gap-3 px-4 py-2.5 text-sm"
                                        >
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-muted-foreground">
                                                <CheckCircle2 className={`h-4 w-4 ${c.iconText}`} />
                                            </span>
                                            <span className="min-w-0 flex-1 font-medium leading-snug text-foreground">
                                                {parsed.label}
                                            </span>
                                        </div>
                                    )
                                }
                                const st = detectLinkStyle(parsed.href)
                                const LinkIcon = st.Icon
                                const ext = isExternal(parsed.href)
                                return (
                                    <SmartActionLink
                                        key={bIdx}
                                        href={parsed.href}
                                        className="group/lnk flex items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-blue-50/60 dark:hover:bg-blue-950/30"
                                    >
                                        <span
                                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${st.iconCls}`}
                                        >
                                            <LinkIcon className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1 font-medium leading-snug text-foreground group-hover/lnk:text-blue-600 dark:group-hover/lnk:text-sky-300">
                                            {parsed.label}
                                        </span>
                                        {ext ? (
                                            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/lnk:translate-x-0.5 group-hover/lnk:-translate-y-0.5 group-hover/lnk:text-blue-600" />
                                        ) : (
                                            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/lnk:translate-x-0.5 group-hover/lnk:text-blue-600" />
                                        )}
                                    </SmartActionLink>
                                )
                            })}
                        </div>
                    )}
                    {card.href && (
                        <div>
                            <SmartActionLink
                                href={card.href}
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline dark:text-sky-400"
                            >
                                <span>Перейти / Відкрити</span>
                                <ArrowUpRight className="h-4 w-4" />
                            </SmartActionLink>
                        </div>
                    )}
                </div>
            </details>
        )
    }

    const renderCardInner = (card: CardData) => {
        const c = getColorClasses(card.color)
        const Icon = getLucideIcon(card.icon)
        return (
            <div className="flex items-start gap-4">
                {Icon && (
                    <div className={`mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${c.iconBg}`}>
                        <Icon className={`h-5 w-5 ${c.iconText}`} />
                    </div>
                )}
                <div className="min-w-0 flex-1">
                    <h3 className="flex items-center gap-1 text-lg font-semibold">
                        {card.title}
                        {card.href && <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                    </h3>
                    {card.description && (
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                            {card.description}
                        </p>
                    )}
                    {card.bullets && card.bullets.length > 0 && (
                        <ul className="mt-3 space-y-2">
                            {card.bullets.map((b, bIdx) => {
                                const parsed = parseCardBullet(b.text)
                                return (
                                    <li key={bIdx} className="flex items-start gap-2 text-sm text-muted-foreground">
                                        <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${c.iconText}`} />
                                        {parsed.href && !card.href ? (
                                            <SmartActionLink href={parsed.href} className="hover:underline">
                                                {parsed.label}
                                            </SmartActionLink>
                                        ) : (
                                            <span>{parsed.label}</span>
                                        )}
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </div>
            </div>
        )
    }

    const content = (
        <>
            {(title || description) && (
                <div className="mb-8 space-y-2">
                    <div className="flex items-center gap-3">
                        {SectionIcon && (
                            <div className={`rounded-full p-3 ${sc.iconBg}`}>
                                <SectionIcon className={`h-6 w-6 ${sc.iconText}`} />
                            </div>
                        )}
                        {title && <h2 className="text-3xl font-bold tracking-tight">{title}</h2>}
                    </div>
                    {description && <p className="max-w-3xl text-muted-foreground">{description}</p>}
                </div>
            )}
            <div className={`grid grid-cols-1 gap-6 ${GRID_COLS[columns] ?? GRID_COLS['3']}`}>
                {groups.map((group) => {
                    if (group.length === 1) {
                        const { card, index } = group[0]
                        if (isCardAccordion(blockName, index)) {
                            return renderAccordionCard(card, index, false)
                        }
                        const c = getColorClasses(card.color)
                        const inner = renderCardInner(card)
                        const cls = `rounded-xl border bg-card p-6 sm:p-7 transition dark:border-gray-800 dark:bg-gray-900/90 ${
                            card.href ? `hover:shadow-md ${c.border}` : 'hover:shadow-sm'
                        }`
                        if (editMode && onSelectCard) {
                            return (
                                <button
                                    key={index}
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onSelectCard(index)
                                    }}
                                    className={`block h-full w-full cursor-pointer text-left ${cls} hover:border-blue-500`}
                                >
                                    {inner}
                                </button>
                            )
                        }
                        if (card.href) {
                            return (
                                <SmartActionLink key={index} href={card.href} className={`block h-full ${cls}`}>
                                    {inner}
                                </SmartActionLink>
                            )
                        }
                        return (
                            <div key={index} className={`h-full ${cls}`}>
                                {inner}
                            </div>
                        )
                    }

                    const span = Math.min(group.length, maxCols)
                    const spanCls =
                        columns === '1'
                            ? ''
                            : columns === '2'
                              ? span >= 2
                                  ? 'sm:col-span-2'
                                  : ''
                              : columns === '3'
                                ? span === 2
                                    ? 'sm:col-span-2'
                                    : span >= 3
                                      ? 'sm:col-span-2 lg:col-span-3'
                                      : ''
                                : span === 2
                                  ? 'sm:col-span-2'
                                  : span === 3
                                    ? 'sm:col-span-2 lg:col-span-3'
                                    : span >= 4
                                      ? 'sm:col-span-2 lg:col-span-4'
                                      : ''

                    const singleRowMerged = columns !== '1' && group.length <= maxCols
                    const innerGridCls =
                        columns === '1'
                            ? 'flex flex-col divide-y divide-border/60 dark:divide-gray-800/80'
                            : singleRowMerged
                              ? span === 2
                                  ? 'grid grid-cols-1 divide-y divide-border/60 sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-gray-800/80'
                                  : span === 3
                                    ? 'grid grid-cols-1 divide-y divide-border/60 sm:grid-cols-2 lg:grid-cols-3 lg:divide-x lg:divide-y-0 dark:divide-gray-800/80'
                                    : 'grid grid-cols-1 divide-y divide-border/60 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0 dark:divide-gray-800/80'
                              : 'grid grid-cols-1 gap-6 sm:grid-cols-2'

                    const itemPadCls =
                        columns === '1'
                            ? 'py-5 first:pt-0 last:pb-0'
                            : singleRowMerged
                              ? span === 2
                                  ? 'py-4 first:pt-0 last:pb-0 sm:py-0 sm:px-6 first:sm:pl-0 last:sm:pr-0'
                                  : 'py-4 first:pt-0 last:pb-0 lg:py-0 lg:px-6 first:lg:pl-0 last:lg:pr-0'
                              : ''

                    return (
                        <div
                            key={`merged-${group[0].index}`}
                            className={`h-full rounded-xl border bg-card p-6 sm:p-7 transition hover:shadow-sm dark:border-gray-800 dark:bg-gray-900/90 ${spanCls}`}
                        >
                            <div className={innerGridCls}>
                                {group.map(({ card, index }) => {
                                    if (isCardAccordion(blockName, index)) {
                                        return (
                                            <div key={index} className={itemPadCls}>
                                                {renderAccordionCard(card, index, true)}
                                            </div>
                                        )
                                    }
                                    const inner = renderCardInner(card)
                                    if (editMode && onSelectCard) {
                                        return (
                                            <button
                                                key={index}
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    onSelectCard(index)
                                                }}
                                                className={`block w-full cursor-pointer rounded-lg text-left transition hover:bg-blue-500/10 ${itemPadCls}`}
                                            >
                                                {inner}
                                            </button>
                                        )
                                    }
                                    if (card.href) {
                                        return (
                                            <SmartActionLink
                                                key={index}
                                                href={card.href}
                                                className={`block transition hover:opacity-85 ${itemPadCls}`}
                                            >
                                                {inner}
                                            </SmartActionLink>
                                        )
                                    }
                                    return (
                                        <div key={index} className={itemPadCls}>
                                            {inner}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )
                })}

                {editMode && onAddCard && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation()
                            onAddCard()
                        }}
                        className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-500/50 bg-blue-500/5 p-6 text-blue-500 transition hover:border-blue-500 hover:bg-blue-500/15"
                    >
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                            <Plus className="h-5 w-5" />
                        </span>
                        <span className="text-sm font-semibold">Додати картку</span>
                    </button>
                )}
            </div>
        </>
    )

    if (isBand) {
        return (
            <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">{content}</div>
            </section>
        )
    }

    return <section className="my-6 p-0 md:my-8">{content}</section>
}

function normalizeColWidth(raw?: string): string | undefined {
    const trimmed = String(raw ?? '').trim()
    if (!trimmed) return undefined
    if (/^\d+(\.\d+)?$/.test(trimmed)) return `${trimmed}%`
    return trimmed
}

function DataTableBlock({
    title,
    description,
    background = 'transparent',
    headerColor = 'blue',
    splitMultilineCells = true,
    tableData,
    editMode,
}: Extract<Block, { blockType: 'dataTable' }> & { editMode?: boolean }) {
    const headers = Array.isArray(tableData?.headers) ? tableData.headers : []
    const colWidths = Array.isArray(tableData?.colWidths) ? tableData.colWidths : []
    const rows = Array.isArray(tableData?.rows) ? tableData.rows : []
    if (rows.length === 0 && headers.length === 0 && !editMode) return null

    const colCount = Math.max(
        headers.length,
        rows.reduce((m, r) => (Array.isArray(r) ? Math.max(m, r.length) : m), 0),
        1,
    )
    const normalizedWidths = Array.from({ length: colCount }, (_, idx) => normalizeColWidth(colWidths[idx]))
    const hasCustomWidths = normalizedWidths.some(Boolean)
    const c = getColorClasses(headerColor)
    const isBand = background === 'default' || background === 'muted'
    const showHeaders = headers.some((h) => String(h ?? '').trim().length > 0)

    const inner = (
        <>
            {(title || description) && (
                <div className="mb-6 space-y-2">
                    {title && <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>}
                    {description && <p className="max-w-3xl text-muted-foreground">{description}</p>}
                </div>
            )}
            <div className="overflow-x-auto rounded-xl border border-gray-300 shadow-md dark:border-gray-700">
                <table className={`w-full border-collapse text-sm ${hasCustomWidths ? 'md:table-fixed' : ''}`}>
                    {hasCustomWidths && (
                        <colgroup>
                            {normalizedWidths.map((w, idx) => (
                                <col key={idx} style={w ? { width: w } : undefined} />
                            ))}
                        </colgroup>
                    )}
                    {showHeaders && (
                        <thead>
                            <tr className={`bg-gradient-to-r ${c.gradient} text-white`}>
                                {Array.from({ length: colCount }).map((_, idx) => (
                                    <th
                                        key={idx}
                                        className="break-words border border-white/20 px-4 py-3 text-left font-semibold"
                                    >
                                        {headers[idx] ?? ''}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                    )}
                    <tbody>
                        {rows.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={colCount}
                                    className="bg-white px-4 py-6 text-center text-muted-foreground dark:bg-gray-900/90"
                                >
                                    Порожня таблиця — натисніть «Змінити», щоб додати рядки.
                                </td>
                            </tr>
                        ) : (
                            rows.map((row, rIdx) => {
                                const cells = Array.isArray(row) ? row : []
                                return (
                                    <tr
                                        key={rIdx}
                                        className="bg-white transition-colors hover:bg-blue-50/70 dark:bg-gray-900/90 dark:hover:bg-blue-950/30"
                                    >
                                        {Array.from({ length: colCount }).map((__, cIdx) => {
                                            const raw = String(cells[cIdx] ?? '')
                                            const lines =
                                                splitMultilineCells !== false ? raw.split(/\r?\n/) : [raw]
                                            if (lines.length > 1) {
                                                return (
                                                    <td
                                                        key={cIdx}
                                                        className="break-words border border-gray-300 p-0 align-top dark:border-gray-700"
                                                    >
                                                        {lines.map((line, lIdx) => (
                                                            <p
                                                                key={lIdx}
                                                                className="border-b border-gray-300 px-4 py-2.5 last:border-b-0 dark:border-gray-700"
                                                            >
                                                                {line || '\u00A0'}
                                                            </p>
                                                        ))}
                                                    </td>
                                                )
                                            }
                                            return (
                                                <td
                                                    key={cIdx}
                                                    className="whitespace-pre-line break-words border border-gray-300 px-4 py-3 align-top dark:border-gray-700"
                                                >
                                                    {raw}
                                                </td>
                                            )
                                        })}
                                    </tr>
                                )
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </>
    )

    if (isBand) {
        return (
            <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
                <div className="container mx-auto max-w-[1040px] px-4">{inner}</div>
            </section>
        )
    }

    return <section className="my-6 p-0 md:my-8">{inner}</section>
}

function ButtonGroupBlock({
    align = 'center',
    buttons,
    editMode,
}: Extract<Block, { blockType: 'buttonGroup' }> & { editMode?: boolean }) {
    const valid = (Array.isArray(buttons) ? buttons : []).filter(
        (btn) => String(btn?.label ?? '').trim() && String(btn?.href ?? '').trim(),
    )
    if (valid.length === 0) {
        if (!editMode) return null
        return (
            <div className="my-6 rounded-xl border-2 border-dashed border-blue-500/40 bg-blue-500/5 px-4 py-4 text-center text-sm text-blue-500">
                Порожній блок кнопок — натисніть «Змінити», щоб задати напис і посилання.
            </div>
        )
    }

    const alignCls =
        align === 'left'
            ? 'justify-start'
            : align === 'right'
              ? 'justify-end'
              : 'justify-center'

    return (
        <div className={`my-6 flex flex-wrap items-center gap-3 ${alignCls}`}>
            {valid.map((btn, idx) => {
                const c = getColorClasses(btn.color)
                const ext = isExternal(btn.href)
                const isOutline = btn.variant === 'outline'
                return (
                    <SmartActionLink
                        key={idx}
                        href={btn.href}
                        className={
                            isOutline
                                ? `inline-flex items-center gap-2 rounded-xl border-2 ${c.border} bg-transparent px-5 py-2.5 text-sm font-semibold ${c.iconText} transition hover:bg-muted/60`
                                : `inline-flex items-center gap-2 rounded-xl bg-gradient-to-r ${c.gradient} px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:opacity-95`
                        }
                    >
                        <span>{btn.label}</span>
                        {ext ? (
                            <ExternalLink className="h-4 w-4 shrink-0" />
                        ) : (
                            <ArrowRight className="h-4 w-4 shrink-0" />
                        )}
                    </SmartActionLink>
                )
            })}
        </div>
    )
}

type InfoCardItem = {
    title?: string
    icon?: string
    color?: string
    align?: 'left' | 'center' | 'right'
    primaryText?: string
    mutedText?: string
    phone?: string
    phoneNote?: string
    email?: string
    bullets?: string[]
    links?: Array<{ label: string; href: string; fullWidth?: boolean }>
}

function renderInlineBold(text: string) {
    const parts = text.split(/(\*\*[^*]+?\*\*)/g)
    return parts.map((part, idx) =>
        part.startsWith('**') && part.endsWith('**') ? (
            <strong key={idx} className="font-semibold text-foreground">
                {part.slice(2, -2)}
            </strong>
        ) : (
            <span key={idx}>{part}</span>
        ),
    )
}

function InfoCardsBlock({
    sectionIcon,
    sectionColor = 'blue',
    background = 'transparent',
    title,
    description,
    columns = '1',
    align = 'center',
    cardsData,
    editMode,
    onAddCard,
    onSelectCard,
}: Extract<Block, { blockType: 'infoCards' }> & {
    editMode?: boolean
    onAddCard?: () => void
    onSelectCard?: (cardIdx: number) => void
}) {
    const cards = Array.isArray(cardsData) ? cardsData : []
    if (cards.length === 0 && !editMode) return null

    const SectionIcon = getLucideIcon(sectionIcon)
    const sc = getColorClasses(sectionColor)
    const isBand = background === 'default' || background === 'muted'

    const sectionHeaderAlign =
        align === 'left'
            ? 'items-start text-left'
            : align === 'right'
              ? 'items-end text-right'
              : 'items-center text-center'

    const gridCls =
        columns === '1'
            ? 'mx-auto grid max-w-[900px] grid-cols-1 gap-6'
            : columns === '2'
              ? 'grid grid-cols-1 gap-6 md:grid-cols-2'
              : 'grid grid-cols-1 gap-6 md:grid-cols-3'

    const inner = (
        <div className="space-y-8">
            {(title || description || SectionIcon) && (
                <div className={`flex flex-col space-y-3 ${sectionHeaderAlign}`}>
                    {SectionIcon && (
                        <div className={`inline-flex rounded-full p-2.5 ${sc.iconBg}`}>
                            <SectionIcon className={`h-6 w-6 ${sc.iconText}`} />
                        </div>
                    )}
                    {title && <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>}
                    {description && <p className="max-w-3xl text-muted-foreground">{description}</p>}
                </div>
            )}

            <div className={gridCls}>
                {cards.map((card, idx) => {
                    const cardAlign = card.align ?? align
                    const alignFlexCls =
                        cardAlign === 'left'
                            ? 'items-start text-left'
                            : cardAlign === 'right'
                              ? 'items-end text-right'
                              : 'items-center text-center'
                    const cc = getColorClasses(card.color || sectionColor)
                    const CardIcon = getLucideIcon(card.icon)
                    const bullets = Array.isArray(card.bullets)
                        ? card.bullets.filter((b) => String(b ?? '').trim().length > 0)
                        : []
                    const links = Array.isArray(card.links)
                        ? card.links.filter((l) => String(l?.label ?? '').trim().length > 0)
                        : []

                    const phoneDigits = String(card.phone ?? '').replace(/[^\d+]/g, '')
                    const telHref = phoneDigits
                        ? phoneDigits.startsWith('0')
                            ? `tel:+38${phoneDigits}`
                            : `tel:${phoneDigits}`
                        : ''

                    return (
                        <div
                            key={idx}
                            data-reveal="true"
                            onClick={
                                editMode && onSelectCard
                                    ? (e) => {
                                          e.stopPropagation()
                                          onSelectCard(idx)
                                      }
                                    : undefined
                            }
                            className={`relative rounded-xl border bg-card p-6 shadow-sm transition hover:shadow-md dark:border-gray-800 dark:bg-gray-900/90 ${
                                editMode ? 'cursor-pointer hover:border-blue-500' : ''
                            }`}
                        >
                            {editMode && onSelectCard && (
                                <span className="absolute top-3 right-3 rounded-full bg-blue-600/20 px-2.5 py-0.5 text-[11px] font-semibold text-blue-500">
                                    Картка #{idx + 1}
                                </span>
                            )}
                            <div className={`flex flex-col space-y-3 ${alignFlexCls}`}>
                                {CardIcon && !card.title && (
                                    <CardIcon className={`h-5 w-5 shrink-0 ${cc.iconText}`} />
                                )}

                                {card.title && (
                                    <div
                                        className={`flex items-center gap-2 ${
                                            cardAlign === 'center'
                                                ? 'justify-center'
                                                : cardAlign === 'right'
                                                  ? 'justify-end'
                                                  : 'justify-start'
                                        }`}
                                    >
                                        {CardIcon && <CardIcon className={`h-5 w-5 shrink-0 ${cc.iconText}`} />}
                                        <h3 className="text-lg font-bold leading-snug sm:text-xl">
                                            {card.title}
                                        </h3>
                                    </div>
                                )}

                                {card.primaryText && (
                                    <div className="space-y-1.5 text-sm font-semibold leading-relaxed sm:text-base">
                                        {card.primaryText.split(/\r?\n/).map((line, lIdx) => (
                                            <p key={lIdx}>{renderInlineBold(line)}</p>
                                        ))}
                                    </div>
                                )}

                                {card.mutedText && (
                                    <div className="space-y-1 text-sm leading-relaxed text-muted-foreground">
                                        {card.mutedText.split(/\r?\n/).map((line, lIdx) => (
                                            <p key={lIdx}>{renderInlineBold(line)}</p>
                                        ))}
                                    </div>
                                )}

                                {(card.phone || card.phoneNote) && (
                                    <div className={`flex flex-col space-y-1 text-sm ${alignFlexCls}`}>
                                        {card.phone && (
                                            <a
                                                href={telHref}
                                                onClick={(e) => {
                                                    if (editMode) e.preventDefault()
                                                    else e.stopPropagation()
                                                }}
                                                className={`inline-flex items-center gap-2 font-medium hover:underline ${cc.iconText}`}
                                            >
                                                <Phone className="h-4 w-4 shrink-0" />
                                                <span>{card.phone}</span>
                                            </a>
                                        )}
                                        {card.phoneNote && (
                                            <span className="text-muted-foreground">{card.phoneNote}</span>
                                        )}
                                    </div>
                                )}

                                {card.email && (
                                    <a
                                        href={`mailto:${card.email.trim()}`}
                                        onClick={(e) => {
                                            if (editMode) e.preventDefault()
                                            else e.stopPropagation()
                                        }}
                                        className={`inline-flex items-center gap-2 text-sm font-medium hover:underline ${cc.iconText}`}
                                    >
                                        <Mail className="h-4 w-4 shrink-0" />
                                        <span>{card.email}</span>
                                    </a>
                                )}

                                {bullets.length > 0 && (
                                    <ul
                                        className={`w-full space-y-2 text-sm ${
                                            cardAlign === 'center'
                                                ? 'text-center'
                                                : cardAlign === 'right'
                                                  ? 'text-right'
                                                  : 'text-left'
                                        }`}
                                    >
                                        {bullets.map((b, bIdx) => (
                                            <li
                                                key={bIdx}
                                                className={`flex items-start gap-2 ${
                                                    cardAlign === 'center'
                                                        ? 'justify-center'
                                                        : cardAlign === 'right'
                                                          ? 'justify-end'
                                                          : 'justify-start'
                                                }`}
                                            >
                                                <span className={`font-bold ${cc.iconText}`}>•</span>
                                                <span className="text-muted-foreground">
                                                    {renderInlineBold(b)}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}

                                {links.length > 0 && (
                                    <div
                                        className={`flex w-full flex-col gap-2.5 pt-1 ${
                                            cardAlign === 'center'
                                                ? 'items-center'
                                                : cardAlign === 'right'
                                                  ? 'items-end'
                                                  : 'items-start'
                                        }`}
                                    >
                                        {links.map((lnk, lIdx) => {
                                            const href = String(lnk.href ?? '').trim()
                                            const isWide = lnk.fullWidth !== false && columns === '1'
                                            const btnCls = `inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r ${cc.gradient} px-5 py-3 text-sm font-medium text-white shadow transition hover:opacity-95 ${
                                                isWide ? 'w-full' : ''
                                            }`
                                            if (!href || editMode) {
                                                return (
                                                    <span key={lIdx} className={btnCls}>
                                                        <span>{lnk.label}</span>
                                                        {href && <ExternalLink className="h-4 w-4 shrink-0" />}
                                                    </span>
                                                )
                                            }
                                            return (
                                                <SmartActionLink key={lIdx} href={href} className={btnCls}>
                                                    <span>{lnk.label}</span>
                                                    <ExternalLink className="h-4 w-4 shrink-0" />
                                                </SmartActionLink>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                })}

                {editMode && onAddCard && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation()
                            onAddCard()
                        }}
                        className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-500/50 bg-blue-500/5 p-6 text-blue-500 transition hover:border-blue-500 hover:bg-blue-500/15"
                    >
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                            <Plus className="h-5 w-5" />
                        </span>
                        <span className="text-sm font-semibold">Додати інфо-картку</span>
                    </button>
                )}
            </div>
        </div>
    )

    if (isBand) {
        return (
            <section className={`${sectionBgClass(background)} px-0 py-12 md:py-16`}>
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">{inner}</div>
            </section>
        )
    }

    return <section className="my-6 p-0 md:my-8">{inner}</section>
}

const BANNER_STYLES: Record<string, { wrap: string; icon: LucideIcon; iconColor: string }> = {
    info: { wrap: 'border-blue-200 bg-blue-50 dark:border-blue-900/50 dark:bg-blue-900/15', icon: Info, iconColor: 'text-blue-600 dark:text-blue-400' },
    warning: { wrap: 'border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-900/15', icon: AlertTriangle, iconColor: 'text-amber-600 dark:text-amber-400' },
    success: { wrap: 'border-green-200 bg-green-50 dark:border-green-900/50 dark:bg-green-900/15', icon: CheckCircle2, iconColor: 'text-green-600 dark:text-green-400' },
}

function InfoBannerBlock({
    variant,
    title,
    content,
}: {
    variant: 'info' | 'warning' | 'success'
    title?: string
    content: unknown
}) {
    const s = BANNER_STYLES[variant] ?? BANNER_STYLES.info
    const Icon = s.icon
    return (
        <div className={`my-8 flex gap-4 rounded-xl border p-5 ${s.wrap}`}>
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${s.iconColor}`} />
            <div className="min-w-0">
                {title && <h4 className="mb-1 font-semibold">{title}</h4>}
                {content ? (
                    <div className="prose prose-sm max-w-none dark:prose-invert [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2 [&_li]:my-1">
                        <RichText data={content as never} />
                    </div>
                ) : null}
            </div>
        </div>
    )
}

function LinkListItemCard({ item }: { item: LinkListItem }) {
    const c = getColorClasses(item.color)
    const Icon = getLucideIcon(item.icon, FileText)
    const inner = (
        <>
            {Icon && (
                <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg ${c.iconBg}`}>
                    <Icon className={`h-5 w-5 ${c.iconText}`} />
                </div>
            )}
            <div className="flex items-center gap-1 font-medium">
                {item.title}
                {item.href && <ArrowUpRight className="h-4 w-4 text-muted-foreground" />}
            </div>
            {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
        </>
    )
    const cls = `rounded-xl border bg-card p-5 transition ${item.href ? `hover:shadow-md ${c.border}` : ''}`
    if (item.href) {
        return (
            <Link
                href={item.href}
                target={isExternal(item.href) ? '_blank' : undefined}
                rel={isExternal(item.href) ? 'noopener noreferrer' : undefined}
                className={`block ${cls}`}
            >
                {inner}
            </Link>
        )
    }
    return <div className={cls}>{inner}</div>
}

function LinkListRefBlock({
    list,
    showTitle,
}: {
    list?: LinkList
    showTitle?: boolean
}) {
    if (!list || list.items.length === 0) return null
    return (
        <section className="my-6 p-0 md:my-8">
            {showTitle && <h2 className="mb-6 text-3xl font-bold tracking-tight">{list.title}</h2>}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.items.map((item, i) => (
                    <LinkListItemCard key={i} item={item} />
                ))}
            </div>
        </section>
    )
}

function refListId(ref: { id: number | string } | number | string | null | undefined): string | null {
    if (ref == null) return null
    if (typeof ref === 'object') return String(ref.id)
    return String(ref)
}

export function renderSingleBlock(
    b: Block,
    key: string,
    opts: {
        linkLists?: Record<string, LinkList>
        dynamicData?: PageDynamicData
        fullBleed?: boolean
        editMode?: boolean
        onAddCard?: () => void
        onSelectCard?: (cardIdx: number) => void
        onDeleteCard?: (cardIdx: number) => void
        onAddSubItem?: (cardIdx: number) => void
        onUpdateBlock?: (updated: Block) => void
    },
) {
    switch (b.blockType) {
        case 'paragraph':
            return (
                <ParagraphBlock
                    key={key}
                    content={(b as { content: unknown }).content}
                    sideActionsData={(b as { sideActionsData?: string | null }).sideActionsData}
                />
            )
        case 'heading':
            return (
                <HeadingBlock
                    key={key}
                    text={(b as { text: string }).text}
                    level={(b as { level: 'h2' | 'h3' | 'h4' }).level}
                />
            )
        case 'image':
            return (
                <ImageBlockComp
                    key={key}
                    media={(b as { media?: MediaObject | number | string | null }).media}
                    externalUrl={(b as { externalUrl?: string }).externalUrl}
                    caption={(b as { caption?: string }).caption}
                />
            )
        case 'gallery':
            return (
                <GalleryBlock
                    key={key}
                    images={
                        (
                            b as {
                                images: Array<{
                                    media?: MediaObject | number | string | null
                                    externalUrl?: string
                                    caption?: string
                                }>
                            }
                        ).images
                    }
                />
            )
        case 'youtube':
            return (
                <YoutubeBlock
                    key={key}
                    url={(b as { url: string }).url}
                    caption={(b as { caption?: string }).caption}
                />
            )
        case 'linkList':
            return (
                <LinkListBlock
                    key={key}
                    title={(b as { title?: string }).title}
                    links={(b as { links: Array<{ label: string; href: string }> }).links}
                />
            )
        case 'hero':
            return (
                <HeroBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'hero' }>)}
                    fullBleed={opts.fullBleed}
                />
            )
        case 'documentHub':
            return (
                <DocumentHubBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'documentHub' }>)}
                    editMode={opts.editMode}
                    onUpdateTree={
                        opts.onUpdateBlock
                            ? (nextTree) =>
                                  opts.onUpdateBlock!({
                                      ...b,
                                      tree: nextTree,
                                  })
                            : undefined
                    }
                />
            )
        case 'sidebarDirectory':
            return (
                <SidebarDirectoryBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'sidebarDirectory' }>)}
                    editMode={opts.editMode}
                    onAddTab={opts.onAddCard}
                    onSelectTab={opts.onSelectCard}
                    onDeleteTab={opts.onDeleteCard}
                    onAddSubItem={opts.onAddSubItem}
                />
            )
        case 'expandableCards':
            return (
                <ExpandableCardsBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'expandableCards' }>)}
                    editMode={opts.editMode}
                    onAddCard={opts.onAddCard}
                    onSelectCard={opts.onSelectCard}
                />
            )
        case 'cardGrid':
            return (
                <CardGridBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'cardGrid' }>)}
                    editMode={opts.editMode}
                    onAddCard={opts.onAddCard}
                    onSelectCard={opts.onSelectCard}
                />
            )
        case 'statsCounter':
            return <StatsCounterBlock key={key} {...(b as Extract<Block, { blockType: 'statsCounter' }>)} />
        case 'featureSplit':
            return <FeatureSplitBlock key={key} {...(b as Extract<Block, { blockType: 'featureSplit' }>)} />
        case 'ctaBanner':
            return <CTABannerBlock key={key} {...(b as Extract<Block, { blockType: 'ctaBanner' }>)} />
        case 'testimonials':
            return <TestimonialsBlock key={key} {...(b as Extract<Block, { blockType: 'testimonials' }>)} />
        case 'partnersStrip':
            return <PartnersStripBlock key={key} {...(b as Extract<Block, { blockType: 'partnersStrip' }>)} />
        case 'contactsSection':
            return <ContactsSectionBlock key={key} {...(b as Extract<Block, { blockType: 'contactsSection' }>)} />
        case 'dynamicShowcase':
            return (
                <DynamicShowcaseBlock
                    key={key}
                    block={b as Extract<Block, { blockType: 'dynamicShowcase' }>}
                    dynamicData={opts.dynamicData}
                />
            )
        case 'accordionFaq':
            return (
                <AccordionFAQBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'accordionFaq' }>)}
                    editMode={opts.editMode}
                    onAddItem={opts.onAddCard}
                    onSelectItem={opts.onSelectCard}
                />
            )
        case 'mediaTextList':
            return (
                <MediaTextListBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'mediaTextList' }>)}
                />
            )
        case 'dataTable':
            return (
                <DataTableBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'dataTable' }>)}
                    editMode={opts.editMode}
                />
            )
        case 'buttonGroup':
            return (
                <ButtonGroupBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'buttonGroup' }>)}
                    editMode={opts.editMode}
                />
            )
        case 'infoCards':
            return (
                <InfoCardsBlock
                    key={key}
                    {...(b as Extract<Block, { blockType: 'infoCards' }>)}
                    editMode={opts.editMode}
                    onAddCard={opts.onAddCard}
                    onSelectCard={opts.onSelectCard}
                />
            )
        case 'infoBanner': {
            const ib = b as Extract<Block, { blockType: 'infoBanner' }>
            return <InfoBannerBlock key={key} variant={ib.variant} title={ib.title} content={ib.content} />
        }
        case 'linkListRef': {
            const rb = b as Extract<Block, { blockType: 'linkListRef' }>
            const id = refListId(rb.linkList)
            const list = id && opts.linkLists ? opts.linkLists[id] : undefined
            return <LinkListRefBlock key={key} list={list} showTitle={rb.showTitle} />
        }
        default:
            return null
    }
}

export function BlocksRenderer({
    blocks,
    linkLists,
    dynamicData,
    mode = 'inline',
}: {
    blocks: Block[] | null | undefined
    linkLists?: Record<string, LinkList>
    dynamicData?: PageDynamicData
    /** 'inline' — усередині вузького контейнера (напр. сторінка новини); 'page' — підтримка повноширинних секцій. */
    mode?: 'inline' | 'page'
}) {
    if (!blocks || blocks.length === 0) return null

    if (mode === 'inline') {
        return (
            <div className="space-y-4">
                {blocks.map((b, i) =>
                    renderSingleBlock(b, `${b.blockType}-${i}`, { linkLists, dynamicData, fullBleed: false }),
                )}
            </div>
        )
    }

    // У режимі 'page' групуємо послідовні контентні блоки в container max-w-4xl,
    // а повноширинні секції рендеримо від краю до краю.
    const groups: Array<{ fullWidth: boolean; items: Array<{ block: Block; index: number }> }> = []
    blocks.forEach((block, index) => {
        const fw = isFullWidthBlock(block)
        const prev = groups[groups.length - 1]
        if (prev && prev.fullWidth === fw) {
            prev.items.push({ block, index })
        } else {
            groups.push({ fullWidth: fw, items: [{ block, index }] })
        }
    })

    return (
        <div>
            {groups.map((group, gIdx) => {
                if (group.fullWidth) {
                    return (
                        <div key={`fw-${gIdx}`}>
                            {group.items.map(({ block, index }) =>
                                renderSingleBlock(block, `${block.blockType}-${index}`, {
                                    linkLists,
                                    dynamicData,
                                    fullBleed: true,
                                }),
                            )}
                        </div>
                    )
                }

                return (
                    <section key={`prose-${gIdx}`} className="px-0 py-8 md:py-12">
                        <div className="container mx-auto space-y-6 px-4 sm:px-6 lg:px-8">
                            {group.items.map(({ block, index }) =>
                                renderSingleBlock(block, `${block.blockType}-${index}`, {
                                    linkLists,
                                    dynamicData,
                                    fullBleed: false,
                                }),
                            )}
                        </div>
                    </section>
                )
            })}
        </div>
    )
}
