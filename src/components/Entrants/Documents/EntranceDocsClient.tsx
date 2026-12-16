'use client'

import { useMemo } from 'react'

import {
    DocumentDriveExplorer,
    type DriveNode,
} from '@/components/documents/DocumentDriveExplorer'
import type { TreeNode } from '@/lib/document-trees'

interface Props {
    items: TreeNode[]
    title?: string
    description?: string
}

function mapTreeNodes(items: TreeNode[]): DriveNode[] {
    return items.map((item) => ({
        id: String(item.id),
        title: item.title,
        isFolder: item.isFolder,
        href: item.fileUrl,
        ...(item.tag ? { tag: item.tag } : {}),
        children: item.isFolder ? mapTreeNodes(item.children) : undefined,
    }))
}

export function EntranceDocsClient({ items, title, description }: Props) {
    const driveNodes = useMemo(() => mapTreeNodes(items), [items])

    return (
        <DocumentDriveExplorer
            title={title || 'Вступ 2025'}
            description={
                description ||
                'Оберіть потрібний розділ або скористайтеся пошуком, щоб відкрити документи для перегляду.'
            }
            rootLabel={title || 'Вступ 2025'}
            nodes={driveNodes}
            showSearch
        />
    )
}
