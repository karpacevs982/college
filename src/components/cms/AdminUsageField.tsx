'use client'

import React, { useCallback, useState } from 'react'
import { useDocumentInfo } from '@payloadcms/ui'

type UsageEntry = {
    sourceType: 'page' | 'news' | 'tree' | 'linkList' | 'header' | 'footer'
    path: string[]
    openUrl?: string
    editUrl?: string
}

const FOLDER_SVG = (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ flexShrink: 0, color: '#eab308' }}
    >
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
)

export function AdminUsageField() {
    const { id, collectionSlug } = useDocumentInfo()
    const targetType = collectionSlug === 'news' ? 'news' : 'document'

    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [loaded, setLoaded] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [usages, setUsages] = useState<UsageEntry[]>([])

    const fetchUsages = useCallback(async () => {
        if (!id) return
        setLoading(true)
        setError(null)
        try {
            const res = await fetch(
                `/api/page-builder/usages?type=${encodeURIComponent(targetType)}&id=${encodeURIComponent(String(id))}`,
                { credentials: 'include', cache: 'no-store' },
            )
            const data = (await res.json()) as { usages?: UsageEntry[]; error?: string }
            if (!res.ok) {
                throw new Error(data.error || 'Не вдалося завантажити список')
            }
            setUsages(data.usages ?? [])
            setLoaded(true)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Помилка завантаження')
        } finally {
            setLoading(false)
        }
    }, [id, targetType])

    const handleToggle = () => {
        const nextOpen = !open
        setOpen(nextOpen)
        if (nextOpen && !loaded && id) {
            void fetchUsages()
        }
    }

    return (
        <div
            style={{
                marginTop: '24px',
                borderRadius: '10px',
                border: '1px solid var(--theme-elevation-150)',
                background: 'var(--theme-elevation-50)',
                overflow: 'hidden',
            }}
        >
            <button
                type="button"
                onClick={handleToggle}
                style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '14px 16px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--theme-text)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '14px',
                    fontWeight: 600,
                }}
            >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                    {FOLDER_SVG}
                    <span>Де використовується на сайті</span>
                    {loaded && (
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                minWidth: '22px',
                                height: '20px',
                                padding: '0 7px',
                                borderRadius: '999px',
                                fontSize: '12px',
                                fontWeight: 700,
                                background:
                                    usages.length > 0
                                        ? 'rgba(59, 130, 246, 0.16)'
                                        : 'var(--theme-elevation-150)',
                                color:
                                    usages.length > 0
                                        ? '#3b82f6'
                                        : 'var(--theme-elevation-500)',
                            }}
                        >
                            {usages.length}
                        </span>
                    )}
                </span>
                <span
                    style={{
                        fontSize: '12px',
                        color: 'var(--theme-elevation-500)',
                        transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 150ms ease',
                    }}
                >
                    ▼
                </span>
            </button>

            {open && (
                <div
                    style={{
                        borderTop: '1px solid var(--theme-elevation-150)',
                        padding: '14px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                    }}
                >
                    {!id ? (
                        <div style={{ fontSize: '13px', color: 'var(--theme-elevation-500)' }}>
                            Спочатку збережіть запис, щоб перевірити, де він підключений на сайті.
                        </div>
                    ) : loading ? (
                        <div style={{ fontSize: '13px', color: 'var(--theme-elevation-500)' }}>
                            Пошук усіх сторінок, блоків, новин та меню...
                        </div>
                    ) : error ? (
                        <div style={{ fontSize: '13px', color: '#ef4444' }}>{error}</div>
                    ) : (
                        <>
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '8px',
                                    marginBottom: '2px',
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: '12px',
                                        color: 'var(--theme-elevation-500)',
                                    }}
                                >
                                    {usages.length > 0
                                        ? `Знайдено згадок: ${usages.length} (шлях як у провіднику Windows)`
                                        : targetType === 'news'
                                          ? 'Ця новина поки що ніде явно не підключена в блоках сайту.'
                                          : 'Цей документ поки що ніде явно не підключений на сторінках сайту.'}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => void fetchUsages()}
                                    style={{
                                        padding: '4px 10px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--theme-elevation-200)',
                                        background: 'var(--theme-bg)',
                                        color: 'var(--theme-text)',
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    Оновити
                                </button>
                            </div>

                            {usages.map((u, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        display: 'flex',
                                        flexWrap: 'wrap',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: '10px',
                                        padding: '9px 12px',
                                        borderRadius: '8px',
                                        border: '1px solid var(--theme-elevation-150)',
                                        background: 'var(--theme-bg)',
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            alignItems: 'center',
                                            gap: '6px',
                                            fontSize: '13px',
                                            lineHeight: 1.4,
                                            minWidth: 0,
                                            flex: '1 1 260px',
                                        }}
                                    >
                                        {FOLDER_SVG}
                                        {u.path.map((seg, sIdx) => (
                                            <React.Fragment key={sIdx}>
                                                {sIdx > 0 && (
                                                    <span
                                                        style={{
                                                            color: 'var(--theme-elevation-400)',
                                                            fontWeight: 600,
                                                        }}
                                                    >
                                                        ›
                                                    </span>
                                                )}
                                                <span
                                                    style={{
                                                        fontWeight:
                                                            sIdx === u.path.length - 1 ? 600 : 400,
                                                        color:
                                                            sIdx === u.path.length - 1
                                                                ? 'var(--theme-text)'
                                                                : 'var(--theme-elevation-700)',
                                                        wordBreak: 'break-word',
                                                    }}
                                                >
                                                    {seg}
                                                </span>
                                            </React.Fragment>
                                        ))}
                                    </div>

                                    <div
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            flexShrink: 0,
                                        }}
                                    >
                                        {u.openUrl && (
                                            <a
                                                href={u.openUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{
                                                    padding: '4px 10px',
                                                    borderRadius: '6px',
                                                    border: '1px solid var(--theme-elevation-200)',
                                                    color: 'var(--theme-text)',
                                                    textDecoration: 'none',
                                                    fontSize: '12px',
                                                    fontWeight: 500,
                                                }}
                                            >
                                                Відкрити ↗
                                            </a>
                                        )}
                                        {u.editUrl && (
                                            <a
                                                href={u.editUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{
                                                    padding: '4px 10px',
                                                    borderRadius: '6px',
                                                    background: '#2563eb',
                                                    color: '#ffffff',
                                                    textDecoration: 'none',
                                                    fontSize: '12px',
                                                    fontWeight: 600,
                                                }}
                                            >
                                                Редагувати
                                            </a>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                </div>
            )}
        </div>
    )
}
