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

    // Типові технічні підписи з камери/Word/конвертерів
    if (
        /^(img|image|photo|dsc|pxl|pic|picture|screenshot|зображення|рисунок|фото|картинка|ілюстрація|untitled|base64[\s_-]*image|embedded[\s_-]*image|inline[\s_-]*image|clipboard[\s_-]*image|pasted[\s_-]*image)[\s_-]*\d*$/i.test(
            trimmed,
        )
    ) {
        return undefined
    }

    // Автоматично згенеровані описи MS Word / Office
    if (
        /^a picture containing\b/i.test(trimmed) ||
        /description automatically generated/i.test(trimmed) ||
        /автоматично згенерований опис/i.test(trimmed)
    ) {
        return undefined
    }

    return trimmed
}
