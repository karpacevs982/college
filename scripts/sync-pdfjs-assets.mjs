import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pdfjsRoot = path.join(root, 'node_modules', 'pdfjs-dist')
const publicDir = path.join(root, 'public')
const publicPdfjsDir = path.join(publicDir, 'pdfjs')

if (!fs.existsSync(pdfjsRoot)) {
    console.warn('[sync-pdfjs-assets] node_modules/pdfjs-dist not found, skipping')
    process.exit(0)
}

fs.mkdirSync(publicPdfjsDir, { recursive: true })

const workerSrc = path.join(pdfjsRoot, 'build', 'pdf.worker.min.mjs')
if (fs.existsSync(workerSrc)) {
    fs.copyFileSync(workerSrc, path.join(publicDir, 'pdf.worker.min.mjs'))
}

for (const dirName of ['wasm', 'cmaps', 'standard_fonts']) {
    const src = path.join(pdfjsRoot, dirName)
    const dst = path.join(publicPdfjsDir, dirName)
    if (fs.existsSync(src)) {
        fs.rmSync(dst, { recursive: true, force: true })
        fs.cpSync(src, dst, { recursive: true })
    }
}

console.log('[sync-pdfjs-assets] Synced pdfjs-dist worker, wasm, cmaps, standard_fonts to public/')
