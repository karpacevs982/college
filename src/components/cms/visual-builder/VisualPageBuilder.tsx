'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    ArrowDown,
    ArrowUp,
    Check,
    Copy,
    Loader2,
    MenuSquare,
    PanelBottom,
    Pencil,
    Plus,
    Rocket,
    Save,
    Settings,
    Trash2,
    X,
} from 'lucide-react'

import { isFullWidthBlock, renderSingleBlock } from '@/components/news/BlocksRenderer'
import { addFolderAtPath, resolveHubNodes } from '@/lib/document-hub-tree'
import { pageSlugToHref } from '@/lib/page-slug'
import type { PageData } from '@/lib/pages'
import { BlockEditorDrawer } from './BlockEditorDrawer'
import { BlockPickerModal } from './BlockPickerModal'
import { HeaderMenuEditor } from '@/components/cms/HeaderMenuEditor'
import { FooterEditorModal } from '@/components/cms/FooterEditorModal'
import { getBlockLabel, type BlockTemplate, type VisualBlock } from './block-templates'

function InsertDivider({ onClick, label = 'Додати блок' }: { onClick: () => void; label?: string }) {
    return (
        <div className="group/ins relative z-20 mx-auto my-2 flex max-w-5xl items-center justify-center px-4 py-1">
            <div className="h-px flex-1 border-t border-dashed border-blue-500/35 transition group-hover/ins:border-blue-500/80" />
            <button
                type="button"
                onClick={onClick}
                className="mx-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-500/60 bg-slate-950/90 px-3.5 py-1.5 text-xs font-semibold text-sky-300 shadow-md transition hover:scale-105 hover:bg-blue-600 hover:text-white"
            >
                <Plus className="h-3.5 w-3.5" />
                <span>{label}</span>
            </button>
            <div className="h-px flex-1 border-t border-dashed border-blue-500/35 transition group-hover/ins:border-blue-500/80" />
        </div>
    )
}

export function VisualPageBuilder({ page }: { page: PageData }) {
    const router = useRouter()

    const [title, setTitle] = useState(page.title)
    const [layoutMode, setLayoutMode] = useState<'landing' | 'standard'>(page.layoutMode)
    const [blocks, setBlocks] = useState<VisualBlock[]>(
        (page.content ?? []) as VisualBlock[],
    )
    const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
    const [focusedCardIdx, setFocusedCardIdx] = useState<number | null>(null)
    const [insertAtIdx, setInsertAtIdx] = useState<number | null>(null)
    const [menuOpen, setMenuOpen] = useState(false)
    const [footerOpen, setFooterOpen] = useState(false)

    const [dirty, setDirty] = useState(false)
    const [saving, setSaving] = useState<'draft' | 'publish' | null>(null)
    const [deletingPage, setDeletingPage] = useState(false)
    const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

    const canonicalHref = pageSlugToHref(page.slug)

    const showToast = (type: 'ok' | 'err', text: string) => {
        setToast({ type, text })
        setTimeout(() => {
            setToast((prev) => (prev?.text === text ? null : prev))
        }, 3500)
    }

    const handleInsertBlock = (tpl: BlockTemplate) => {
        const idx = insertAtIdx ?? blocks.length
        const newBlock = tpl.createDefault()
        const next = [...blocks]
        next.splice(idx, 0, newBlock)
        setBlocks(next)
        setInsertAtIdx(null)
        setSelectedIdx(idx)
        setFocusedCardIdx(null)
        setDirty(true)
    }

    const handleUpdateBlock = (idx: number, updated: VisualBlock) => {
        const next = [...blocks]
        next[idx] = updated
        setBlocks(next)
        setDirty(true)
    }

    const handleMoveBlock = (idx: number, dir: -1 | 1) => {
        const target = idx + dir
        if (target < 0 || target >= blocks.length) return
        const next = [...blocks]
        ;[next[idx], next[target]] = [next[target], next[idx]]
        setBlocks(next)
        if (selectedIdx === idx) setSelectedIdx(target)
        else if (selectedIdx === target) setSelectedIdx(idx)
        setDirty(true)
    }

    const handleDuplicateBlock = (idx: number) => {
        const clone = JSON.parse(JSON.stringify(blocks[idx])) as VisualBlock
        delete clone.id
        const next = [...blocks]
        next.splice(idx + 1, 0, clone)
        setBlocks(next)
        setSelectedIdx(idx + 1)
        setFocusedCardIdx(null)
        setDirty(true)
    }

    const handleDeletePage = async () => {
        if (page.slug === 'home') return
        const ok = window.confirm(
            `Видалити сторінку «${title}» (${canonicalHref})?\n\nЦю дію неможливо скасувати.`,
        )
        if (!ok) return
        setDeletingPage(true)
        try {
            const res = await fetch(
                `/api/page-builder/page?id=${encodeURIComponent(String(page.id))}`,
                {
                    method: 'DELETE',
                    credentials: 'include',
                },
            )
            const data = (await res.json()) as {
                ok?: boolean
                redirectHref?: string
                error?: string
            }
            if (!res.ok || !data.ok) {
                showToast('err', data.error || 'Не вдалося видалити сторінку')
                return
            }
            setDirty(false)
            window.location.href = data.redirectHref || '/'
        } catch {
            showToast('err', 'Помилка з’єднання із сервером')
        } finally {
            setDeletingPage(false)
        }
    }

    const handleDeleteBlock = (idx: number) => {
        const next = blocks.filter((_, i) => i !== idx)
        setBlocks(next)
        if (selectedIdx === idx) {
            setSelectedIdx(null)
            setFocusedCardIdx(null)
        } else if (selectedIdx !== null && selectedIdx > idx) {
            setSelectedIdx(selectedIdx - 1)
        }
        setDirty(true)
    }

    const handleAddCardToGrid = (blockIdx: number) => {
        const blk = blocks[blockIdx]
        if (blk.blockType === 'infoCards') {
            const cardsData = Array.isArray(blk.cardsData)
                ? [...(blk.cardsData as Array<Record<string, unknown>>)]
                : []
            const newCard = {
                title: `Нова картка ${cardsData.length + 1}`,
                icon: '',
                color: 'blue',
                align: '',
                primaryText: '',
                mutedText: '',
                phone: '',
                phoneNote: '',
                email: '',
                bullets: [],
                links: [],
            }
            const nextCards = [...cardsData, newCard]
            handleUpdateBlock(blockIdx, { ...blk, cardsData: nextCards })
            setSelectedIdx(blockIdx)
            setFocusedCardIdx(nextCards.length - 1)
            return
        }
        const cards = Array.isArray(blk.cards) ? [...(blk.cards as Array<Record<string, unknown>>)] : []
        const newCard = {
            title: `Нова картка ${cards.length + 1}`,
            description: 'Опис нової картки — змініть у панелі праворуч',
            icon: 'FileText',
            color: 'blue',
            href: '',
        }
        const nextCards = [...cards, newCard]
        handleUpdateBlock(blockIdx, { ...blk, cards: nextCards })
        setSelectedIdx(blockIdx)
        setFocusedCardIdx(nextCards.length - 1)
    }

    const handleAddExpandableCard = (blockIdx: number) => {
        const blk = blocks[blockIdx]
        const categories = Array.isArray(blk.categories)
            ? [...(blk.categories as Array<Record<string, unknown>>)]
            : []
        const newCat = {
            title: `Новий розділ ${categories.length + 1}`,
            description: 'Короткий опис підрозділів усередині картки',
            icon: 'Calendar',
            defaultExpanded: true,
            links: [{ title: 'Перший підрозділ', href: '/documents' }],
        }
        const nextCategories = [...categories, newCat]
        handleUpdateBlock(blockIdx, { ...blk, categories: nextCategories })
        setSelectedIdx(blockIdx)
        setFocusedCardIdx(nextCategories.length - 1)
    }

    const handleAddSidebarTab = (blockIdx: number) => {
        const blk = blocks[blockIdx]
        const tabs = Array.isArray(blk.tabs) ? [...(blk.tabs as Array<Record<string, unknown>>)] : []
        const newTab = {
            title: `Нова вкладка ${tabs.length + 1}`,
            icon: 'Folder',
            badge: '',
            description: 'Опис нової вкладки — змініть текст і додайте підрозділи праворуч',
            items: [{ title: 'Новий підрозділ', description: 'Опис або посилання', href: '' }],
        }
        const nextTabs = [...tabs, newTab]
        handleUpdateBlock(blockIdx, { ...blk, tabs: nextTabs })
        setSelectedIdx(blockIdx)
        setFocusedCardIdx(nextTabs.length - 1)
    }

    const handleDeleteSidebarTab = (blockIdx: number, tabIdx: number) => {
        const blk = blocks[blockIdx]
        const tabs = Array.isArray(blk.tabs) ? [...(blk.tabs as Array<Record<string, unknown>>)] : []
        if (tabs.length === 0) return
        const nextTabs = tabs.filter((_, i) => i !== tabIdx)
        handleUpdateBlock(blockIdx, { ...blk, tabs: nextTabs })
        setSelectedIdx(blockIdx)
        setFocusedCardIdx(Math.max(0, Math.min(tabIdx, nextTabs.length - 1)))
    }

    const handleAddSidebarItem = (blockIdx: number, tabIdx: number) => {
        const blk = blocks[blockIdx]
        const tabs = Array.isArray(blk.tabs) ? [...(blk.tabs as Array<Record<string, unknown>>)] : []
        const targetTab = tabs[tabIdx]
        if (!targetTab) return
        const items = Array.isArray(targetTab.items)
            ? [...(targetTab.items as Array<Record<string, unknown>>)]
            : []
        const nextItems = [
            ...items,
            {
                title: `Новий підрозділ ${items.length + 1}`,
                description: 'Опис або прикріплений документ',
                href: '',
                tag: '',
            },
        ]
        tabs[tabIdx] = { ...targetTab, items: nextItems }
        handleUpdateBlock(blockIdx, { ...blk, tabs })
        setSelectedIdx(blockIdx)
        setFocusedCardIdx(tabIdx)
    }

    const handleAddDocumentFolder = (blockIdx: number) => {
        const blk = blocks[blockIdx]
        const existingTree = resolveHubNodes({
            tree: blk.tree,
            folders: Array.isArray(blk.folders) ? (blk.folders as Array<{ title: string }>) : [],
        })
        const nextTree = addFolderAtPath(
            existingTree,
            [],
            `Нова папка ${existingTree.length + 1}`,
        )
        handleUpdateBlock(blockIdx, { ...blk, tree: nextTree })
    }

    const handleAddAccordionItem = (blockIdx: number) => {
        const blk = blocks[blockIdx]
        const items = Array.isArray(blk.items) ? [...(blk.items as Array<Record<string, unknown>>)] : []
        const nextItems = [
            ...items,
            {
                question: `Новий розділ ${items.length + 1}`,
                defaultOpen: false,
                links: [],
            },
        ]
        handleUpdateBlock(blockIdx, { ...blk, items: nextItems })
        setSelectedIdx(blockIdx)
        setFocusedCardIdx(nextItems.length - 1)
    }

    const handleSaveAndNavigate = async (updatedBlock: VisualBlock, targetUrl: string) => {
        if (selectedIdx === null) return
        const nextBlocks = [...blocks]
        nextBlocks[selectedIdx] = updatedBlock
        setBlocks(nextBlocks)
        setSaving('publish')
        try {
            const res = await fetch('/api/page-builder/page', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    id: page.id,
                    title: title.trim() || page.title,
                    layoutMode,
                    content: nextBlocks,
                    publish: true,
                }),
            })
            const data = (await res.json()) as { ok?: boolean; error?: string }
            if (!res.ok || !data.ok) {
                showToast('err', data.error || 'Не вдалося зберегти поточну сторінку перед переходом')
                return
            }
            setDirty(false)
            window.location.href = targetUrl
        } catch {
            showToast('err', 'Помилка з’єднання із сервером')
        } finally {
            setSaving(null)
        }
    }

    const handleSave = async (publish: boolean) => {
        setSaving(publish ? 'publish' : 'draft')
        try {
            const res = await fetch('/api/page-builder/page', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    id: page.id,
                    title: title.trim() || page.title,
                    layoutMode,
                    content: blocks,
                    publish,
                }),
            })
            const data = (await res.json()) as { ok?: boolean; error?: string }
            if (!res.ok || !data.ok) {
                showToast('err', data.error || 'Помилка збереження')
                return
            }
            setDirty(false)
            showToast('ok', publish ? 'Збережено та опубліковано на сайті!' : 'Чернетку збережено')
            router.refresh()
        } catch {
            showToast('err', 'Помилка з’єднання із сервером')
        } finally {
            setSaving(null)
        }
    }

    const handleExit = () => {
        if (dirty && !window.confirm('Є незбережені зміни. Вийти без збереження?')) {
            return
        }
        window.location.href = canonicalHref
    }

    return (
        <div
            className={`relative min-h-[70vh] bg-background pb-24 transition-all ${
                selectedIdx !== null ? 'lg:pr-[430px]' : ''
            }`}
        >
            {/* Верхня панель візуального конструктора */}
            <div
                data-admin-bar="true"
                className="sticky top-[72px] z-40 border-b border-blue-500/30 bg-slate-950/95 px-4 py-2.5 text-slate-100 shadow-lg backdrop-blur-md"
            >
                <div className="container mx-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600/25 px-2.5 py-1 text-[11px] font-bold text-sky-300">
                            🎨 Конструктор
                        </span>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => {
                                setTitle(e.target.value)
                                setDirty(true)
                            }}
                            aria-label="Заголовок сторінки"
                            className="min-w-[180px] max-w-[300px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-semibold text-white outline-none focus:border-blue-500"
                        />
                        <span className="hidden rounded-md bg-slate-900 px-2 py-1 font-mono text-xs text-slate-400 sm:inline">
                            {canonicalHref}
                        </span>
                        <select
                            value={layoutMode}
                            onChange={(e) => {
                                setLayoutMode(e.target.value as 'landing' | 'standard')
                                setDirty(true)
                            }}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 outline-none focus:border-blue-500"
                            title="Макет сторінки"
                        >
                            <option value="landing">Макет: На всю ширину</option>
                            <option value="standard">Макет: Стандартна</option>
                        </select>
                        {dirty && (
                            <span className="text-xs font-medium text-amber-400">● Є незбережені зміни</span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setInsertAtIdx(blocks.length)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-500/60 bg-blue-600/20 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-blue-600 hover:text-white"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Додати блок</span>
                        </button>

                        <button
                            type="button"
                            disabled={saving !== null}
                            onClick={() => handleSave(false)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
                        >
                            {saving === 'draft' ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Save className="h-3.5 w-3.5" />
                            )}
                            <span>Чернетка</span>
                        </button>

                        <button
                            type="button"
                            disabled={saving !== null}
                            onClick={() => handleSave(true)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-emerald-500 disabled:opacity-50"
                        >
                            {saving === 'publish' ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Rocket className="h-3.5 w-3.5" />
                            )}
                            <span>Опублікувати</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setMenuOpen(true)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                            title="Редагувати меню хедера"
                        >
                            <MenuSquare className="h-3.5 w-3.5 text-sky-400" />
                            <span className="hidden md:inline">Хедер</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setFooterOpen(true)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                            title="Редагувати футер сайту"
                        >
                            <PanelBottom className="h-3.5 w-3.5 text-sky-400" />
                            <span className="hidden md:inline">Футер</span>
                        </button>

                        <a
                            href={`/admin/collections/articles/${page.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
                            title="Відкрити цю сторінку в повній адмінці Payload"
                        >
                            <Settings className="h-3.5 w-3.5" />
                            <span className="hidden md:inline">Payload</span>
                        </a>

                        {page.slug !== 'home' && (
                            <button
                                type="button"
                                disabled={deletingPage || saving !== null}
                                onClick={handleDeletePage}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 text-xs font-medium text-red-200 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                                title="Видалити цю сторінку"
                            >
                                {deletingPage ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Trash2 className="h-3.5 w-3.5" />
                                )}
                                <span className="hidden md:inline">Видалити</span>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={handleExit}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-red-950/60 hover:text-red-200"
                            title="Вийти з режиму конструктора"
                        >
                            <X className="h-3.5 w-3.5" />
                            <span>Вийти</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Повідомлення про збереження */}
            {toast && (
                <div
                    data-admin-bar="true"
                    className={`fixed top-36 right-6 z-[80] flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-2xl ${
                        toast.type === 'ok'
                            ? 'border-emerald-500/50 bg-emerald-950/95 text-emerald-100'
                            : 'border-red-500/50 bg-red-950/95 text-red-100'
                    }`}
                >
                    {toast.type === 'ok' && <Check className="h-4 w-4 text-emerald-400" />}
                    <span>{toast.text}</span>
                </div>
            )}

            {/* Полотно сторінки з блоками та кнопками "+" */}
            <div className="pt-4">
                {blocks.length > 0 && (
                    <InsertDivider onClick={() => setInsertAtIdx(0)} label="Додати блок на початок" />
                )}

                {blocks.map((block, idx) => {
                    const isSelected = selectedIdx === idx
                    const fullWidth = isFullWidthBlock(block)
                    const rendered = renderSingleBlock(block, `${block.blockType}-${idx}`, {
                        linkLists: page.linkLists,
                        dynamicData: page.dynamicData,
                        fullBleed: fullWidth,
                        editMode: true,
                        onAddCard:
                            block.blockType === 'cardGrid' || block.blockType === 'infoCards'
                                ? () => handleAddCardToGrid(idx)
                                : block.blockType === 'expandableCards'
                                  ? () => handleAddExpandableCard(idx)
                                  : block.blockType === 'sidebarDirectory'
                                    ? () => handleAddSidebarTab(idx)
                                    : block.blockType === 'documentHub'
                                      ? () => handleAddDocumentFolder(idx)
                                      : block.blockType === 'accordionFaq'
                                        ? () => handleAddAccordionItem(idx)
                                        : undefined,
                        onSelectCard:
                            block.blockType === 'cardGrid' ||
                            block.blockType === 'infoCards' ||
                            block.blockType === 'expandableCards' ||
                            block.blockType === 'sidebarDirectory' ||
                            block.blockType === 'documentHub' ||
                            block.blockType === 'accordionFaq'
                                ? (cardIdx) => {
                                      setSelectedIdx(idx)
                                      setFocusedCardIdx(cardIdx)
                                  }
                                : undefined,
                        onDeleteCard:
                            block.blockType === 'sidebarDirectory'
                                ? (tabIdx) => handleDeleteSidebarTab(idx, tabIdx)
                                : undefined,
                        onAddSubItem:
                            block.blockType === 'sidebarDirectory'
                                ? (tabIdx) => handleAddSidebarItem(idx, tabIdx)
                                : undefined,
                        onUpdateBlock: (updated) =>
                            handleUpdateBlock(idx, updated as VisualBlock),
                    })

                    return (
                        <div key={`${block.blockType}-${idx}`}>
                            <div
                                onClick={() => {
                                    setSelectedIdx(idx)
                                    setFocusedCardIdx(null)
                                }}
                                className={`group/blk relative cursor-pointer transition ${
                                    isSelected
                                        ? 'ring-2 ring-blue-500 ring-inset'
                                        : 'hover:ring-2 hover:ring-blue-500/45 hover:ring-inset'
                                }`}
                            >
                                {/* Плаваюча міні-панель керування блоком */}
                                <div
                                    data-admin-bar="true"
                                    onClick={(e) => e.stopPropagation()}
                                    className={`absolute top-3 right-3 z-30 flex items-center gap-1 rounded-xl border border-slate-700/90 bg-slate-950/92 px-2 py-1 text-xs text-slate-100 shadow-xl backdrop-blur-md transition ${
                                        isSelected ? 'opacity-100' : 'opacity-85 group-hover/blk:opacity-100'
                                    }`}
                                >
                                    <span className="px-2 font-semibold text-sky-300">
                                        {getBlockLabel(block.blockType)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedIdx(idx)
                                            setFocusedCardIdx(null)
                                        }}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 font-semibold text-white hover:bg-blue-500"
                                    >
                                        <Pencil className="h-3 w-3" />
                                        <span>Змінити</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => handleMoveBlock(idx, -1)}
                                        className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                                        title="Перемістити вище"
                                    >
                                        <ArrowUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        disabled={idx === blocks.length - 1}
                                        onClick={() => handleMoveBlock(idx, 1)}
                                        className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                                        title="Перемістити нижче"
                                    >
                                        <ArrowDown className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDuplicateBlock(idx)}
                                        className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-slate-800"
                                        title="Дублювати блок"
                                    >
                                        <Copy className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteBlock(idx)}
                                        className="cursor-pointer rounded-lg p-1 text-red-400 hover:bg-red-950/60"
                                        title="Видалити блок"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>

                                {/* Вміст самого блоку */}
                                {fullWidth ? (
                                    rendered
                                ) : (
                                    <div className="container mx-auto max-w-7xl px-4 py-4 sm:px-6">{rendered}</div>
                                )}
                            </div>

                            <InsertDivider onClick={() => setInsertAtIdx(idx + 1)} />
                        </div>
                    )
                })}

                {/* Велика помітна кнопка "+" внизу сторінки */}
                <div className="container mx-auto my-8 max-w-7xl px-4 sm:px-6">
                    <button
                        type="button"
                        onClick={() => setInsertAtIdx(blocks.length)}
                        className="flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-blue-500/50 bg-blue-500/5 px-6 py-12 text-blue-500 transition hover:border-blue-500 hover:bg-blue-500/12"
                    >
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30">
                            <Plus className="h-7 w-7" />
                        </span>
                        <span className="text-base font-bold">Додати новий блок на сторінку</span>
                        <span className="text-xs text-muted-foreground">
                            Картки, героблок, текст, статистика, фото, акордеон, відео або CTA-банер
                        </span>
                    </button>
                </div>
            </div>

            {/* Модалка вибору блоку */}
            <BlockPickerModal
                open={insertAtIdx !== null}
                onClose={() => setInsertAtIdx(null)}
                onSelect={handleInsertBlock}
            />

            <HeaderMenuEditor open={menuOpen} onClose={() => setMenuOpen(false)} />
            <FooterEditorModal open={footerOpen} onClose={() => setFooterOpen(false)} />

            {/* Права панель редагування вибраного блоку */}
            <BlockEditorDrawer
                block={selectedIdx !== null ? blocks[selectedIdx] : null}
                blockIndex={selectedIdx}
                focusedCardIndex={focusedCardIdx}
                currentSlug={page.slug}
                onSaveAndNavigate={handleSaveAndNavigate}
                onChange={(updated) => {
                    if (selectedIdx !== null) handleUpdateBlock(selectedIdx, updated)
                }}
                onClose={() => {
                    setSelectedIdx(null)
                    setFocusedCardIdx(null)
                }}
                onDelete={() => {
                    if (selectedIdx !== null) handleDeleteBlock(selectedIdx)
                }}
            />
        </div>
    )
}
