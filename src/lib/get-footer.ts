import 'server-only'

import { getPayload } from 'payload'
import config from '@payload-config'

import {
    DEFAULT_FOOTER,
    type FooterData,
    type FooterLinkItem,
    type FooterSocialItem,
    type SocialPlatform,
} from './footer-types'
import { cachedServerQuery } from './server-cache'
import { normalizeInternalHref } from './normalize-internal-href'

const VALID_PLATFORMS = new Set<SocialPlatform>(['instagram', 'facebook', 'youtube', 'telegram'])

function sanitizeLinks(raw: unknown): FooterLinkItem[] {
    if (!Array.isArray(raw)) return []
    return raw
        .map((it) => {
            const obj = it as { label?: unknown; href?: unknown }
            return {
                label: String(obj?.label ?? '').trim(),
                href: normalizeInternalHref(String(obj?.href ?? '')),
            }
        })
        .filter((it) => it.label && it.href)
}

function sanitizeSocials(raw: unknown): FooterSocialItem[] {
    if (!Array.isArray(raw)) return []
    return raw
        .map((it) => {
            const obj = it as { platform?: unknown; href?: unknown }
            const platform = String(obj?.platform ?? '').trim() as SocialPlatform
            const href = String(obj?.href ?? '').trim()
            return { platform, href }
        })
        .filter((it) => VALID_PLATFORMS.has(it.platform) && Boolean(it.href))
}

export async function getFooter(): Promise<FooterData> {
    return cachedServerQuery('footer:global', 60_000, async () => {
        try {
            const payload = await getPayload({ config })
            const raw = (await payload.findGlobal({ slug: 'footer', depth: 0 })) as unknown as
                | (Record<string, unknown> & { updatedAt?: string })
                | null

            // Якщо глобал ще жодного разу не зберігався в БД — повертаємо дефолти сайту
            if (!raw || !raw.updatedAt) {
                return DEFAULT_FOOTER
            }

            const str = (key: keyof FooterData, fallback: string) => {
                const v = raw[key]
                return typeof v === 'string' ? v : fallback
            }

            return {
                brandName: str('brandName', DEFAULT_FOOTER.brandName),
                tagline: str('tagline', DEFAULT_FOOTER.tagline),
                socials: Array.isArray(raw.socials) ? sanitizeSocials(raw.socials) : DEFAULT_FOOTER.socials,
                navTitle: str('navTitle', DEFAULT_FOOTER.navTitle),
                useHeaderNav: typeof raw.useHeaderNav === 'boolean' ? raw.useHeaderNav : DEFAULT_FOOTER.useHeaderNav,
                navLinks: Array.isArray(raw.navLinks) ? sanitizeLinks(raw.navLinks) : DEFAULT_FOOTER.navLinks,
                resourcesTitle: str('resourcesTitle', DEFAULT_FOOTER.resourcesTitle),
                resources: Array.isArray(raw.resources) ? sanitizeLinks(raw.resources) : DEFAULT_FOOTER.resources,
                contactsTitle: str('contactsTitle', DEFAULT_FOOTER.contactsTitle),
                addressLine1: str('addressLine1', DEFAULT_FOOTER.addressLine1),
                addressLine2: str('addressLine2', DEFAULT_FOOTER.addressLine2),
                addressUrl: str('addressUrl', DEFAULT_FOOTER.addressUrl),
                email: str('email', DEFAULT_FOOTER.email),
                phone: str('phone', DEFAULT_FOOTER.phone),
                copyrightText: str('copyrightText', DEFAULT_FOOTER.copyrightText),
            }
        } catch {
            return DEFAULT_FOOTER
        }
    })
}
