import { links as defaultHeaderLinks } from '@/lib/navigation'
import { address_href } from '@/lib/utils'

export type SocialPlatform = 'instagram' | 'facebook' | 'youtube' | 'telegram'

export type FooterSocialItem = {
    platform: SocialPlatform
    href: string
}

export type FooterLinkItem = {
    label: string
    href: string
}

export type FooterData = {
    brandName: string
    tagline: string
    socials: FooterSocialItem[]
    navTitle: string
    useHeaderNav: boolean
    navLinks: FooterLinkItem[]
    resourcesTitle: string
    resources: FooterLinkItem[]
    contactsTitle: string
    addressLine1: string
    addressLine2: string
    addressUrl: string
    email: string
    phone: string
    copyrightText: string
}

export const DEFAULT_FOOTER: FooterData = {
    brandName: 'КРФКНУ"КАІ"',
    tagline: 'Надаємо освіту в галузі авіації з 1951 року.',
    socials: [
        { platform: 'instagram', href: 'https://www.instagram.com/kk_nau/' },
        { platform: 'facebook', href: 'https://www.facebook.com/kknauofficial/?rf=1794013074244809' },
        { platform: 'youtube', href: 'https://www.youtube.com/channel/UCLWVYkhjvjMsyAwofwPY_zQ' },
        { platform: 'telegram', href: 'https://t.me/kk_nau' },
    ],
    navTitle: 'Навігація',
    useHeaderNav: true,
    navLinks: defaultHeaderLinks.map((l) => ({ label: l.label, href: l.href })),
    resourcesTitle: 'Ресурси',
    resources: [
        { label: 'Вступ', href: '/admitions' },
        { label: 'Оплата навчання', href: '/students/tuition-fees' },
        { label: 'Стипендії', href: '/students/social-scholarships' },
        { label: 'Розклад занять', href: '/students/schedule' },
        { label: 'Документи', href: '/documents' },
    ],
    contactsTitle: 'Контакти',
    addressLine1: 'вулиця Олега Антонова, 1',
    addressLine2: 'Кривий Ріг, 50024',
    addressUrl: address_href,
    email: 'pochta@krfk.kai.edu.ua',
    phone: '067-824-14-14',
    copyrightText:
        'Криворізький фаховий коледж державного некомерційного підприємства «Державний університет «Київський авіаційний інститут»',
}
