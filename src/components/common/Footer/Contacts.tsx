import React from "react";
import { DEFAULT_FOOTER } from "@/lib/footer-types";

type ContactsProps = {
  title?: string;
  addressLine1?: string;
  addressLine2?: string;
  addressUrl?: string;
  email?: string;
  phone?: string;
};

export const Contacts = ({
  title = DEFAULT_FOOTER.contactsTitle,
  addressLine1 = DEFAULT_FOOTER.addressLine1,
  addressLine2 = DEFAULT_FOOTER.addressLine2,
  addressUrl = DEFAULT_FOOTER.addressUrl,
  email = DEFAULT_FOOTER.email,
  phone = DEFAULT_FOOTER.phone,
}: ContactsProps) => {
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";

  const renderAddressLine = (text: string) => {
    if (addressUrl) {
      return (
        <a
          href={addressUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-sm text-muted-foreground transition-colors duration-300 hover:text-blue-600"
        >
          {text}
        </a>
      );
    }
    return <span className="block text-sm text-muted-foreground">{text}</span>;
  };

  return (
    <div>
      <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider">
        {title}
      </h4>
      <address className="not-italic space-y-1">
        {addressLine1 && renderAddressLine(addressLine1)}
        {addressLine2 && renderAddressLine(addressLine2)}
        {email && (
          <a
            href={`mailto:${email}`}
            className="mt-2 block text-sm text-muted-foreground transition-colors duration-300 hover:text-blue-600"
          >
            {email}
          </a>
        )}
        {phone && (
          <a
            href={telHref}
            className="block text-sm text-muted-foreground transition-colors duration-300 hover:text-blue-600"
          >
            {phone}
          </a>
        )}
      </address>
    </div>
  );
};
