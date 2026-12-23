import React from "react";

import { Socials } from "../common/Footer/Socials";
import { FooterNavigation } from "../common/Footer/FooterNavigation";
import { Resourses } from "../common/Footer/Resourses";
import { Contacts } from "../common/Footer/Contacts";
import { DEFAULT_FOOTER, type FooterData, type FooterLinkItem } from "@/lib/footer-types";

type FooterProps = {
  data?: FooterData;
  headerLinks?: FooterLinkItem[];
};

const Footer = ({ data = DEFAULT_FOOTER, headerLinks }: FooterProps) => {
  const resolvedNavLinks = data.useHeaderNav
    ? headerLinks && headerLinks.length > 0
      ? headerLinks
      : data.navLinks
    : data.navLinks;

  return (
    <footer className="border-t border-border/70 bg-muted/40">
      <div className="container mx-auto px-4 py-12 sm:px-6 md:py-14 lg:px-8">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <Socials
            brandName={data.brandName}
            tagline={data.tagline}
            socials={data.socials}
          />

          <FooterNavigation title={data.navTitle} links={resolvedNavLinks} />

          <Resourses title={data.resourcesTitle} items={data.resources} />

          <Contacts
            title={data.contactsTitle}
            addressLine1={data.addressLine1}
            addressLine2={data.addressLine2}
            addressUrl={data.addressUrl}
            email={data.email}
            phone={data.phone}
          />
        </div>

        <div className="mt-12 border-t pt-8 text-center">
          <div className="text-xs text-muted-foreground">
            <span className="font-bold">&copy; {new Date().getFullYear()}</span>{" "}
            <span>{data.copyrightText}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
