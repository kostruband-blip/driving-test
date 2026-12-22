import { ExternalLink as ExternalIcon } from "lucide-react";
import type { AnchorHTMLAttributes } from "react";

import { useI18n } from "~/i18n/context";

/** A link to another site: opens in a new tab and says so. */
export function ExternalLink({ children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const { t } = useI18n();
  return (
    <a {...rest} target="_blank" rel="noopener noreferrer">
      {children} <ExternalIcon size={14} aria-hidden style={{ verticalAlign: "-2px" }} />
      <span className="visually-hidden"> ({t.common.newTab})</span>
    </a>
  );
}
