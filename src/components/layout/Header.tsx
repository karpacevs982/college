"use client"
import Link from "next/link"
import { Menu, Plane, X } from "lucide-react"

import ThemeToggle from "../common/ThemeToggle/ThemeToggle"
import NavItem from "../common/Header/NavItem"
import { SiteSearch } from "../common/Header/SiteSearch"
import { links as fallbackLinks } from "@/lib/navigation"
import { useMobileMenu } from "@/hooks/useMobileMenu"
import Image from "next/image"

type NavLink = { label: string; href: string }

type HeaderBrand = {
  title: string
  subtitle: string
  logoUrl: string
}

const DEFAULT_BRAND: HeaderBrand = {
  title: 'КРФКНУ"КАІ"',
  subtitle: "ВСП КРФК НАУ · з 1951 року",
  logoUrl: "/logo-minimal.png",
}

const Header = ({
  links = fallbackLinks,
  brand = DEFAULT_BRAND,
}: {
  links?: NavLink[]
  brand?: HeaderBrand
}) => {
  const { toggleMenu, isMenuOpen } = useMobileMenu()
  const logoSrc = brand.logoUrl?.trim() || DEFAULT_BRAND.logoUrl

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md supports-backdrop-filter:bg-background/65">
      <div className="container mx-auto flex h-[72px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex shrink-0 min-w-0 items-center gap-3">
          <Image
            alt={brand.title || "logo"}
            src={logoSrc}
            width={48}
            height={48}
            unoptimized={logoSrc !== "/logo-minimal.png"}
            className="h-10 w-10 shrink-0 object-contain transition-transform duration-300 group-hover:scale-105 sm:h-11 sm:w-11"
          />
          <div className="min-w-0">
            <span className="block truncate text-base font-bold tracking-tight sm:text-lg">
              {brand.title}
            </span>
            {brand.subtitle && (
              <span className="hidden truncate text-[11px] font-medium tracking-wider text-muted-foreground uppercase sm:block">
                {brand.subtitle}
              </span>
            )}
          </div>
        </Link>
        <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1">
          {links.map((link) => (
            <NavItem key={link.label} label={link.label} href={link.href} />
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <SiteSearch />
          <div className="hidden lg:block">
            <ThemeToggle />
          </div>
          <button
            type="button"
            className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-input text-foreground transition-colors hover:bg-accent hover:text-accent-foreground lg:hidden"
            onClick={toggleMenu}
            aria-label={isMenuOpen ? "Закрити меню" : "Відкрити меню"}
          >
            <Menu
              className={`h-5 w-5 absolute transition-all duration-200 ${
                isMenuOpen
                  ? "opacity-0 rotate-90 scale-75"
                  : "opacity-100 rotate-0 scale-100"
              }`}
            />
            <X
              className={`h-5 w-5 absolute transition-all duration-200 ${
                isMenuOpen
                  ? "opacity-100 rotate-0 scale-100"
                  : "opacity-0 -rotate-90 scale-75"
              }`}
            />
          </button>
        </div>
      </div>
    </header>
  )
}

export default Header
