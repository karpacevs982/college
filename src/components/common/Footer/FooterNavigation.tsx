import { links as defaultLinks } from "@/lib/navigation";
import Link from "next/link";
import type { FooterLinkItem } from "@/lib/footer-types";

type FooterNavigationProps = {
  title?: string;
  links?: FooterLinkItem[];
};

export const FooterNavigation = ({
  title = "Навігація",
  links = defaultLinks,
}: FooterNavigationProps) => {
  return (
    <div>
      <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider">
        {title}
      </h4>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm lg:grid-cols-1">
        {links.map((item, idx) => {
          const isExt = /^https?:\/\//.test(item.href);
          return (
            <li key={`${item.href}-${idx}`}>
              <Link
                href={item.href}
                target={isExt ? "_blank" : undefined}
                rel={isExt ? "noopener noreferrer" : undefined}
                className="-mx-2 -my-1 inline-block px-2 py-1 text-sm text-muted-foreground transition-colors duration-300 hover:text-blue-600"
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
