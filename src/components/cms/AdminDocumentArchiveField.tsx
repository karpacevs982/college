'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useDocumentInfo } from '@payloadcms/ui'

type ArchivedVersion = {
    archiveFile: string
    originalFilename: string
    archivedAt: string
    expiresAt: string
    filesize: number
}

function formatBytes(bytes: number): string {
    if (!bytes) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDateTime(iso: string): string {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return d.toLocaleString('uk-UA', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

function formatRemaining(expiresAtIso: string): string {
    const ms = new Date(expiresAtIso).getTime() - Date.now()
    if (ms <= 0) return 'видаляється'
    const hours = Math.ceil(ms / (60 * 60 * 1000))
    if (hours < 24) return `залишилось ${hours} год.`
    const days = Math.ceil(hours / 24)
    return `залишилось ${days} дн.`
}

export function AdminDocumentArchiveField() {
    const { id } = useDocumentInfo()
    const [versions, setVersions] = useState<ArchivedVersion[]>([])
    const [loading, setLoading] = useState(false)
    const [replacing, setReplacing] = useState(false)
    const [restoringFile, setRestoringFile] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const loadVersions = useCallback(async () => {
        if (!id) return
        setLoading(true)
        setError(null)
        try {
            const res = await fetch(
                `/api/page-builder/documents/${encodeURIComponent(String(id))}/archive`,
                { credentials: 'include', cache: 'no-store' },
            )
            const data = (await res.json()) as { versions?: ArchivedVersion[]; error?: string }
            if (!res.ok) {
                throw new Error(data.error || 'Не вдалося завантажити архів')
            }
            setVersions(data.versions ?? [])
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Помилка завантаження')
        } finally {
            setLoading(false)
        }
    }, [id])

    useEffect(() => {
        void loadVersions()
    }, [loadVersions])

    const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file || !id) return

        setReplacing(true)
        setError(null)
        try {
            const fd = new FormData()
            fd.append('file', file)
            const res = await fetch(
                `/api/page-builder/documents/${encodeURIComponent(String(id))}/archive`,
                {
                    method: 'PUT',
                    credentials: 'include',
                    body: fd,
                },
            )
            const data = (await res.json()) as { error?: string }
            if (!res.ok) {
                throw new Error(data.error || 'Не вдалося замінити файл')
            }
            window.location.reload()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Помилка заміни файлу')
            setReplacing(false)
            if (fileInputRef.current) fileInputRef.current.value = ''
        }
    }

    const handleRestore = async (v: ArchivedVersion) => {
        if (!id) return
        const ok = window.confirm(
            `Відновити файл «${v.originalFilename}» від ${formatDateTime(v.archivedAt)}?\nПоточний файл також збережеться в архіві на 7 днів.`,
        )
        if (!ok) return

        setRestoringFile(v.archiveFile)
        setError(null)
        try {
            const res = await fetch(
                `/api/page-builder/documents/${encodeURIComponent(String(id))}/archive`,
                {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ archiveFile: v.archiveFile }),
                },
            )
            const data = (await res.json()) as { error?: string }
            if (!res.ok) {
                throw new Error(data.error || 'Не вдалося відновити версію')
            }
            window.location.reload()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Помилка відновлення')
            setRestoringFile(null)
        }
    }

    if (!id) return null

    return (
        <div
            style={{
                marginTop: '16px',
                borderRadius: '10px',
                border: '1px solid var(--theme-elevation-150)',
                background: 'var(--theme-elevation-50)',
                padding: '14px 16px',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    marginBottom: versions.length > 0 || error ? '12px' : '8px',
                }}
            >
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--theme-text)' }}>
                    Заміна файлу та попередні версії (зберігаються 7 днів)
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                        onChange={(e) => void handleReplaceFile(e)}
                        style={{ display: 'none' }}
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={replacing || Boolean(restoringFile)}
                        style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: 'none',
                            background: '#2563eb',
                            color: '#ffffff',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: replacing || Boolean(restoringFile) ? 'default' : 'pointer',
                            opacity: replacing || Boolean(restoringFile) ? 0.6 : 1,
                        }}
                    >
                        {replacing ? 'Завантаження...' : 'Замінити файл'}
                    </button>
                    <button
                        type="button"
                        onClick={() => void loadVersions()}
                        disabled={loading || replacing}
                        style={{
                            padding: '5px 10px',
                            borderRadius: '6px',
                            border: '1px solid var(--theme-elevation-200)',
                            background: 'var(--theme-elevation-100)',
                            color: 'var(--theme-text)',
                            fontSize: '12px',
                            cursor: loading || replacing ? 'default' : 'pointer',
                        }}
                    >
                        {loading ? 'Оновлення...' : 'Оновити'}
                    </button>
                </div>
            </div>

            {error && (
                <div
                    style={{
                        marginBottom: '10px',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        background: 'rgba(239, 68, 68, 0.14)',
                        color: '#ef4444',
                        fontSize: '12px',
                    }}
                >
                    {error}
                </div>
            )}

            {!loading && versions.length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500)' }}>
                    Попередніх версій немає. При заміні файлу стара версія автоматично збережеться тут на 7 днів, а потім видалиться.
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {versions.map((v) => {
                        const downloadHref = `/api/page-builder/documents/${encodeURIComponent(String(id))}/archive?file=${encodeURIComponent(v.archiveFile)}`
                        const isRestoring = restoringFile === v.archiveFile
                        return (
                            <div
                                key={v.archiveFile}
                                style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '10px',
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--theme-elevation-150)',
                                    background: 'var(--theme-bg)',
                                }}
                            >
                                <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                                    <div
                                        style={{
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            color: 'var(--theme-text)',
                                            wordBreak: 'break-word',
                                        }}
                                    >
                                        {v.originalFilename}
                                    </div>
                                    <div
                                        style={{
                                            marginTop: '2px',
                                            fontSize: '11px',
                                            color: 'var(--theme-elevation-500)',
                                        }}
                                    >
                                        Замінено: {formatDateTime(v.archivedAt)} · {formatBytes(v.filesize)} ·{' '}
                                        {formatRemaining(v.expiresAt)}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <a
                                        href={downloadHref}
                                        download
                                        style={{
                                            padding: '5px 10px',
                                            borderRadius: '6px',
                                            border: '1px solid var(--theme-elevation-250)',
                                            background: 'var(--theme-elevation-100)',
                                            color: 'var(--theme-text)',
                                            fontSize: '12px',
                                            textDecoration: 'none',
                                        }}
                                    >
                                        Завантажити
                                    </a>
                                    <button
                                        type="button"
                                        disabled={Boolean(restoringFile)}
                                        onClick={() => void handleRestore(v)}
                                        style={{
                                            padding: '5px 10px',
                                            borderRadius: '6px',
                                            border: 'none',
                                            background: '#2563eb',
                                            color: '#ffffff',
                                            fontSize: '12px',
                                            fontWeight: 600,
                                            cursor: restoringFile ? 'default' : 'pointer',
                                            opacity: restoringFile && !isRestoring ? 0.5 : 1,
                                        }}
                                    >
                                        {isRestoring ? 'Відновлення...' : 'Відновити'}
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
