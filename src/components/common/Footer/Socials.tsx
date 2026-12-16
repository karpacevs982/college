"use client";

import { Plane } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  DEFAULT_FOOTER,
  type FooterSocialItem,
  type SocialPlatform,
} from "@/lib/footer-types";

const SOCIAL_ICONS: Record<SocialPlatform, { light: string; dark: string }> = {
  instagram: { light: "/instagram-light.png", dark: "/instagram-dark.png" },
  facebook: { light: "/facebook-light.png", dark: "/facebook-dark.png" },
  youtube: { light: "/youtube-light.png", dark: "/youtube-dark.png" },
  telegram: { light: "/telegram-light.png", dark: "/telegram-dark.png" },
};

type SocialsProps = {
  brandName?: string;
  tagline?: string;
  socials?: FooterSocialItem[];
};

export const Socials = ({
  brandName = DEFAULT_FOOTER.brandName,
  tagline = DEFAULT_FOOTER.tagline,
  socials = DEFAULT_FOOTER.socials,
}: SocialsProps) => {
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div>
      {brandName && (
        <div className="flex items-center gap-2">
          <Plane className="h-6 w-6 text-blue-600" />
          <span className="text-xl font-bold">{brandName}</span>
        </div>
      )}
      {tagline && (
        <p className="mt-4 text-sm text-muted-foreground">{tagline}</p>
      )}
      {socials.length > 0 && (
        <div className="mt-4 flex gap-4">
          {socials.map((social, idx) => {
            const iconPath = SOCIAL_ICONS[social.platform];
            if (!iconPath || !social.href) return null;
            const isExt = /^https?:\/\//.test(social.href);
            return (
              <Link
                key={`${social.platform}-${idx}`}
                href={social.href}
                target={isExt ? "_blank" : undefined}
                rel={isExt ? "noopener noreferrer" : undefined}
                className="text-muted-foreground hover:text-blue-600"
              >
                <span className="sr-only">{social.platform}</span>
                <Image
                  src={
                    mounted && theme === "dark" ? iconPath.dark : iconPath.light
                  }
                  alt={social.platform}
                  width={24}
                  height={24}
                />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};
