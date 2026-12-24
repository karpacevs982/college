export function cleanDisplayCaption(raw?: string | null): string | undefined {
    const trimmed = String(raw ?? '').trim()
    if (!trimmed) return undefined

    // Шляхи Windows/Unix (включно з обрізаними без слешів на кшталт "C:UsersAndLDDesktop...")
    if (/^[a-zA-Z]:/.test(trimmed) || trimmed.includes('\\') || /^file:\/\//i.test(trimmed)) {
        return undefined
    }

    // Сирі імена файлів із розширенням (.jpg, .jfif, .png, .webp тощо)
    if (/\.(jpe?g|jfif|png|gif|webp|bmp|tiff?|heic|svg|avif)$/i.test(trimmed)) {
        return undefined
    }

    // Типові технічні підписи з камери/Word
    if (/^(img|image|photo|dsc|pxl|pic|picture|screenshot|зображення|рисунок)[\s_-]*\d*$/i.test(trimmed)) {
        return undefined
    }

    return trimmed
}
