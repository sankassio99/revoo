"use client";

import { CatalogProfessionalSection } from "@/features/catalog/catalog-professional-section";
import { CatalogServiceSection } from "@/features/catalog/catalog-service-section";
import type { ProfessionalItem, ServiceItem } from "@/features/catalog/catalog.types";

export function CatalogManager({
  tenantId,
  currency,
  services,
  professionals,
  owner,
}: {
  tenantId: string;
  currency: string;
  services: ServiceItem[];
  professionals: ProfessionalItem[];
  owner: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-10 xl:grid-cols-2">
      <CatalogServiceSection
        currency={currency}
        owner={owner}
        services={services}
        tenantId={tenantId}
      />
      <CatalogProfessionalSection
        owner={owner}
        professionals={professionals}
        services={services}
        tenantId={tenantId}
      />
    </div>
  );
}
