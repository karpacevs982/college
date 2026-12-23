'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { DocumentDriveExplorer } from '@/components/documents/DocumentDriveExplorer'
import {
    resolveHubNodes,
    type DocumentHubFolder,
    type DocumentHubItem,
    type DriveNode,
} from '@/lib/document-hub-tree'

export type { DocumentHubFolder, DocumentHubItem }

export function DocumentHubBlock({
    title,
    description,
    backLabel,
    backHref,
    showSearch = true,
    tree,
    folders = [],
    editMode = false,
    onUpdateTree,
}: {
    title?: string
    description?: string
    backLabel?: string
    backHref?: string
    showSearch?: boolean
    tree?: unknown
    folders?: DocumentHubFolder[]
    editMode?: boolean
    onUpdateTree?: (nextTree: DriveNode[]) => void
}) {
    const nodes = useMemo(
        () => resolveHubNodes({ tree, folders }),
        [tree, folders],
    )

    return (
        <section className="min-h-[80vh] bg-gray-50 px-0 py-8 md:py-12 dark:bg-blue-900/10">
            <div className="container mx-auto space-y-6 px-4 sm:px-6 lg:px-8">
                {backHref && (
                    <div>
                        <Link
                            href={backHref}
                            className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/90 px-3.5 py-2 text-sm font-medium text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span>{backLabel || 'Назад'}</span>
                        </Link>
                    </div>
                )}

                <DocumentDriveExplorer
                    title={title || 'Документи'}
                    description={description}
                    rootLabel={title || 'Документи'}
                    nodes={nodes}
                    showSearch={showSearch}
                    editMode={editMode}
                    onNodesChange={onUpdateTree}
                />
            </div>
        </section>
    )
}
