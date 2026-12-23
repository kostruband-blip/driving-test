import { Car } from "lucide-react";
import { useParams } from "react-router";

import { findJurisdiction } from "@/data/registry";
import { StatusBadge } from "~/components/ui/Badge";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { contextPath } from "~/navigation/paths";

export default function Country() {
  const { locale, t } = useI18n();
  const { jurisdiction: id } = useParams();
  const jurisdiction = findJurisdiction(id);
  if (!jurisdiction) return null;
  return (
    <div className="stack">
      <PageHeader
        title={jurisdiction.countryName[locale]}
        lead={t.country.lead}
        badge={jurisdiction.status === "planned" ? <StatusBadge status="preparing" /> : null}
      />
      <ul className="grid">
        {jurisdiction.categories.map((category) => (
          <li key={category.code}>
            <FeatureCard
              heading="h2"
              icon={Car}
              title={t.context.categoryName(category.code)}
              description={category.name[locale]}
              badge={category.status === "planned" ? <StatusBadge status="preparing" /> : null}
              to={contextPath(locale, { jurisdictionId: jurisdiction.id, categoryCode: category.code })}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
