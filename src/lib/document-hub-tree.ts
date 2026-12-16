export type DocumentHubItem = {
    title: string
    href: string
    tag?: string
}

export type DocumentHubFolder = {
    title: string
    defaultOpen?: boolean
    items?: DocumentHubItem[]
}

export type DriveNode = {
    id: string
    title: string
    isFolder: boolean
    href?: string | null
    tag?: string
    children?: DriveNode[]
}

export function createNodeId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function normalizeDriveNodes(raw: unknown): DriveNode[] {
    if (!Array.isArray(raw)) return []
    return raw
        .map((item, idx): DriveNode | null => {
            if (!item || typeof item !== 'object') return null
            const obj = item as Record<string, unknown>
            const isFolder = Boolean(obj.isFolder)
            const id = String(obj.id || `node-${idx}-${Math.random().toString(36).slice(2, 6)}`)
            const title = String(obj.title || (isFolder ? 'Нова папка' : 'Документ'))
            if (isFolder) {
                return {
                    id,
                    title,
                    isFolder: true,
                    children: normalizeDriveNodes(obj.children),
                }
            }
            return {
                id,
                title,
                isFolder: false,
                href: obj.href ? String(obj.href) : '',
                ...(obj.tag ? { tag: String(obj.tag) } : {}),
            }
        })
        .filter((n): n is DriveNode => n !== null)
}

export function resolveHubNodes(data: {
    tree?: unknown
    folders?: DocumentHubFolder[]
}): DriveNode[] {
    if (Array.isArray(data.tree)) {
        return normalizeDriveNodes(data.tree)
    }

    const folders = Array.isArray(data.folders) ? data.folders : []
    return folders.map((folder, fIdx) => ({
        id: `folder-${fIdx + 1}`,
        title: folder.title || `Папка ${fIdx + 1}`,
        isFolder: true,
        children: (folder.items ?? []).map((item, iIdx) => ({
            id: `folder-${fIdx + 1}-item-${iIdx + 1}`,
            title: item.title || 'Документ',
            isFolder: false,
            href: item.href || '',
            ...(item.tag ? { tag: item.tag } : {}),
        })),
    }))
}

function updateAtPath(
    nodes: DriveNode[],
    pathIds: string[],
    updater: (list: DriveNode[]) => DriveNode[],
): DriveNode[] {
    if (pathIds.length === 0) {
        return updater(nodes)
    }
    const [head, ...rest] = pathIds
    return nodes.map((n) => {
        if (n.id === head && n.isFolder) {
            return {
                ...n,
                children: updateAtPath(n.children ?? [], rest, updater),
            }
        }
        return n
    })
}

export function addFolderAtPath(nodes: DriveNode[], pathIds: string[], title: string): DriveNode[] {
    const cleanTitle = title.trim() || 'Нова папка'
    const newFolder: DriveNode = {
        id: createNodeId('folder'),
        title: cleanTitle,
        isFolder: true,
        children: [],
    }
    return updateAtPath(nodes, pathIds, (list) => [...list, newFolder])
}

export function addFileAtPath(
    nodes: DriveNode[],
    pathIds: string[],
    file: { title: string; href: string; tag?: string },
): DriveNode[] {
    const newFile: DriveNode = {
        id: createNodeId('doc'),
        title: file.title.trim() || 'Документ',
        isFolder: false,
        href: file.href,
        ...(file.tag ? { tag: file.tag } : {}),
    }
    return updateAtPath(nodes, pathIds, (list) => [...list, newFile])
}

export function renameNodeById(nodes: DriveNode[], nodeId: string, newTitle: string): DriveNode[] {
    const clean = newTitle.trim()
    if (!clean) return nodes
    return nodes.map((n) => {
        if (n.id === nodeId) {
            return { ...n, title: clean }
        }
        if (n.isFolder && n.children) {
            return { ...n, children: renameNodeById(n.children, nodeId, clean) }
        }
        return n
    })
}

export function deleteNodeById(nodes: DriveNode[], nodeId: string): DriveNode[] {
    return nodes
        .filter((n) => n.id !== nodeId)
        .map((n) => {
            if (n.isFolder && n.children) {
                return { ...n, children: deleteNodeById(n.children, nodeId) }
            }
            return n
        })
}

export function moveNodeById(nodes: DriveNode[], nodeId: string, dir: -1 | 1): DriveNode[] {
    const idx = nodes.findIndex((n) => n.id === nodeId)
    if (idx !== -1) {
        const target = idx + dir
        if (target < 0 || target >= nodes.length) return nodes
        const next = [...nodes]
        ;[next[idx], next[target]] = [next[target], next[idx]]
        return next
    }
    return nodes.map((n) => {
        if (n.isFolder && n.children) {
            return { ...n, children: moveNodeById(n.children, nodeId, dir) }
        }
        return n
    })
}
