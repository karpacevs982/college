import fs from 'fs'
import path from 'path'

export const ARCHIVE_RETENTION_DAYS = 7
export const ARCHIVE_RETENTION_MS = ARCHIVE_RETENTION_DAYS * 24 * 60 * 60 * 1000

const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000 // 6 hours
let cleanupTimerStarted = false
let lastCleanupAt = 0

export interface ArchivedDocumentVersion {
    archiveFile: string
    originalFilename: string
    archivedAt: string
    expiresAt: string
    filesize: number
}

export function getDocumentsStaticDir(): string {
    if (process.env.UPLOADS_DIR) {
        return path.resolve(process.env.UPLOADS_DIR, 'payload/documents')
    }
    return path.resolve(process.cwd(), 'data/uploads/payload/documents')
}

export function getDocumentsArchiveRoot(): string {
    return path.join(getDocumentsStaticDir(), '_archive')
}

function sanitizeDocId(docId: number | string): string | null {
    const clean = String(docId).trim()
    if (!/^[a-zA-Z0-9_-]+$/.test(clean)) return null
    return clean
}

function getDocArchiveDir(docId: number | string): string | null {
    const safeId = sanitizeDocId(docId)
    if (!safeId) return null
    return path.join(getDocumentsArchiveRoot(), safeId)
}

function parseArchiveFilename(archiveFile: string): { timestampMs: number; originalFilename: string } | null {
    const match = archiveFile.match(/^(\d{10,16})__(.+)$/)
    if (!match) return null
    const timestampMs = Number(match[1])
    if (!Number.isFinite(timestampMs) || timestampMs <= 0) return null
    return {
        timestampMs,
        originalFilename: match[2],
    }
}

function ensureCleanupTimer() {
    if (cleanupTimerStarted) return
    cleanupTimerStarted = true
    const timer = setInterval(() => {
        void cleanupExpiredDocumentArchives(true)
    }, CLEANUP_INTERVAL_MS)
    if (typeof timer.unref === 'function') {
        timer.unref()
    }
}

/**
 * Видаляє архівні копії документів, яким понад 7 днів, а також порожні папки.
 */
export async function cleanupExpiredDocumentArchives(force = false): Promise<number> {
    const now = Date.now()
    if (!force && now - lastCleanupAt < 15 * 60 * 1000) {
        return 0
    }
    lastCleanupAt = now

    const archiveRoot = getDocumentsArchiveRoot()
    if (!fs.existsSync(archiveRoot)) return 0

    let deleted = 0
    try {
        const docDirs = await fs.promises.readdir(archiveRoot, { withFileTypes: true })
        for (const entry of docDirs) {
            if (!entry.isDirectory()) continue
            const dirPath = path.join(archiveRoot, entry.name)
            const files = await fs.promises.readdir(dirPath, { withFileTypes: true })
            let remaining = 0

            for (const f of files) {
                if (!f.isFile()) continue
                const filePath = path.join(dirPath, f.name)
                try {
                    const parsed = parseArchiveFilename(f.name)
                    const stat = await fs.promises.stat(filePath)
                    const createdMs = parsed?.timestampMs ?? stat.mtimeMs
                    if (now - createdMs >= ARCHIVE_RETENTION_MS) {
                        await fs.promises.unlink(filePath)
                        deleted++
                    } else {
                        remaining++
                    }
                } catch {
                    // ignore individual file errors
                }
            }

            if (remaining === 0) {
                try {
                    await fs.promises.rmdir(dirPath)
                } catch {
                    // ignore if not empty
                }
            }
        }
    } catch (err) {
        console.error('[document-archive] cleanup failed:', err)
    }

    return deleted
}

/**
 * Копіює поточний файл документа в архів (_archive/<docId>/<timestamp>__<filename>)
 * перед тим, як Payload замінить або видалить його під час оновлення.
 */
export async function archiveExistingDocumentFile(
    docId: number | string,
    existingFilename: string,
): Promise<ArchivedDocumentVersion | null> {
    ensureCleanupTimer()

    const safeBase = path.basename(existingFilename || '').trim()
    if (!safeBase) return null

    const staticDir = getDocumentsStaticDir()
    const sourcePath = path.resolve(staticDir, safeBase)
    if (!sourcePath.startsWith(staticDir + path.sep)) return null
    if (!fs.existsSync(sourcePath)) return null

    const docArchiveDir = getDocArchiveDir(docId)
    if (!docArchiveDir) return null

    await fs.promises.mkdir(docArchiveDir, { recursive: true })

    const now = Date.now()
    const archiveFile = `${now}__${safeBase}`
    const targetPath = path.join(docArchiveDir, archiveFile)

    await fs.promises.copyFile(sourcePath, targetPath)
    const stat = await fs.promises.stat(targetPath)

    // Фонова очистка протермінованих (> 7 днів) копій
    void cleanupExpiredDocumentArchives()

    return {
        archiveFile,
        originalFilename: safeBase,
        archivedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + ARCHIVE_RETENTION_MS).toISOString(),
        filesize: stat.size,
    }
}

/**
 * Повертає список актуальних (< 7 днів) архівних копій для документа.
 */
export async function listArchivedDocumentVersions(
    docId: number | string,
): Promise<ArchivedDocumentVersion[]> {
    ensureCleanupTimer()
    await cleanupExpiredDocumentArchives()

    const docArchiveDir = getDocArchiveDir(docId)
    if (!docArchiveDir || !fs.existsSync(docArchiveDir)) return []

    const now = Date.now()
    const entries = await fs.promises.readdir(docArchiveDir, { withFileTypes: true })
    const items: Array<ArchivedDocumentVersion & { _ts: number }> = []

    for (const entry of entries) {
        if (!entry.isFile()) continue
        const filePath = path.join(docArchiveDir, entry.name)
        try {
            const stat = await fs.promises.stat(filePath)
            const parsed = parseArchiveFilename(entry.name)
            const ts = parsed?.timestampMs ?? stat.mtimeMs
            if (now - ts >= ARCHIVE_RETENTION_MS) {
                await fs.promises.unlink(filePath).catch(() => undefined)
                continue
            }
            items.push({
                _ts: ts,
                archiveFile: entry.name,
                originalFilename: parsed?.originalFilename ?? entry.name,
                archivedAt: new Date(ts).toISOString(),
                expiresAt: new Date(ts + ARCHIVE_RETENTION_MS).toISOString(),
                filesize: stat.size,
            })
        } catch {
            // skip unreadable files
        }
    }

    return items
        .sort((a, b) => b._ts - a._ts)
        .map(({ _ts: _, ...rest }) => rest)
}

/**
 * Безпечно повертає повний шлях до архівного файлу конкретного документа.
 */
export function resolveArchivedFilePath(
    docId: number | string,
    archiveFile: string,
): { diskPath: string; originalFilename: string } | null {
    const docArchiveDir = getDocArchiveDir(docId)
    if (!docArchiveDir) return null

    const safeFile = path.basename(archiveFile || '').trim()
    if (!safeFile || safeFile !== archiveFile) return null

    const diskPath = path.resolve(docArchiveDir, safeFile)
    if (!diskPath.startsWith(docArchiveDir + path.sep)) return null
    if (!fs.existsSync(diskPath)) return null

    const parsed = parseArchiveFilename(safeFile)
    return {
        diskPath,
        originalFilename: parsed?.originalFilename ?? safeFile,
    }
}
