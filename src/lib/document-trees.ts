import 'server-only'

import { getPayload } from 'payload'
import config from '@payload-config'

export type TreeNode = {
    id: number | string
    title: string
    isFolder: boolean
    fileUrl: string | null
    tag?: string
    children: TreeNode[]
}

export type DocumentTree = {
    id: number | string
    slug: string
    title: string
    description?: string
    items: TreeNode[]
}

type RawRef =
    | {
          id: number | string
          url?: string | null
          filename?: string | null
          mimeType?: string | null
      }
    | number
    | string
    | null
    | undefined

type RawNode = {
    id: number | string
    title: string
    isFolder?: boolean | null
    parent?: RawRef
    order?: number | null
    targetDoc?: RawRef
    targetUrl?: string | null
}

function parentId(p: RawRef): number | string | null {
    if (p == null) return null
    if (typeof p === 'object') return p.id ?? null
    return p
}

function inferTagFromDoc(filename?: string | null, mimeType?: string | null): string | undefined {
    const ext = (filename || '').toLowerCase().split('.').pop() || ''
    const mime = (mimeType || '').toLowerCase()
    if (ext === 'xlsx' || ext === 'xls' || mime.includes('excel') || mime.includes('spreadsheet')) {
        return 'Excel'
    }
    if (ext === 'pptx' || ext === 'ppt' || mime.includes('powerpoint') || mime.includes('presentation')) {
        return 'PPT'
    }
    if (ext === 'docx' || ext === 'doc' || mime.includes('word')) {
        return 'Word'
    }
    if (ext === 'pdf' || mime === 'application/pdf') {
        return 'PDF'
    }
    return undefined
}

function resolveFileUrl(node: RawNode): string | null {
    if (node.isFolder) return null
    if (node.targetDoc && typeof node.targetDoc === 'object' && node.targetDoc.id != null) {
        return `/documents/${node.targetDoc.id}`
    }
    if (typeof node.targetDoc === 'number' || (typeof node.targetDoc === 'string' && node.targetDoc.trim())) {
        return `/documents/${node.targetDoc}`
    }
    if (node.targetUrl && node.targetUrl.trim()) return node.targetUrl.trim()
    return null
}

function buildTree(rawNodes: RawNode[]): TreeNode[] {
    const sorted = [...rawNodes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const byParent = new Map<number | string | null, RawNode[]>()
    for (const n of sorted) {
        const pid = parentId(n.parent)
        const bucket = byParent.get(pid) ?? []
        bucket.push(n)
        byParent.set(pid, bucket)
    }

    function pack(parent: number | string | null): TreeNode[] {
        const kids = byParent.get(parent) ?? []
        return kids.map((n) => {
            const docObj =
                n.targetDoc && typeof n.targetDoc === 'object' ? n.targetDoc : undefined
            const tag = docObj
                ? inferTagFromDoc(docObj.filename, docObj.mimeType)
                : undefined
            return {
                id: n.id,
                title: n.title,
                isFolder: Boolean(n.isFolder),
                fileUrl: resolveFileUrl(n),
                ...(tag ? { tag } : {}),
                children: n.isFolder ? pack(n.id) : [],
            }
        })
    }

    return pack(null)
}

export async function getDocumentTreeBySlug(slug: string): Promise<DocumentTree | null> {
    const payload = await getPayload({ config })

    const treesFound = await payload.find({
        collection: 'documentTrees',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
    })
    const tree = treesFound.docs[0]
    if (!tree) return null

    const nodesFound = await payload.find({
        collection: 'treeNodes',
        where: { tree: { equals: tree.id } },
        depth: 1,
        limit: 10000,
        sort: 'order',
    })
    const items = buildTree(nodesFound.docs as unknown as RawNode[])

    return {
        id: tree.id,
        slug: tree.slug as string,
        title: tree.title as string,
        description: (tree.description as string | undefined) ?? undefined,
        items,
    }
}
