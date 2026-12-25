"use client";
import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavItemProps {
  label: string;
  href: string;
  onClick?: () => void;
}

const NavItem = ({ label, href, onClick }: NavItemProps) => {
  const pathname = usePathname();
  const isActive = pathname === href;

  return (
    <Link
      href={href}
      onClick={onClick}
      className={clsx(
        "relative inline-flex items-center whitespace-nowrap rounded-lg px-2 xl:px-2.5 py-1.5 text-xs xl:text-[13px] font-medium transition-all duration-200 group",
        isActive
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
      )}
    >
      {label}
      <span
        className={clsx(
          "absolute left-2.5 right-2.5 bottom-0.5 h-0.5 rounded-full transition-all duration-300 ease-out",
          isActive ? "scale-x-100 bg-primary" : "scale-x-0 bg-primary group-hover:scale-x-100",
        )}
      />
    </Link>
  );
};

export default NavItem;
