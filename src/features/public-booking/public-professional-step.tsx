"use client";

import { IconCheck } from "@tabler/icons-react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { useLanguage } from "@/features/i18n/language-provider";
import type { PublicBookingOptions } from "@/features/public-booking/public-booking.types";
import { translate } from "@/lib/i18n/messages";

type Professional = PublicBookingOptions["professionals"][number];

export function PublicProfessionalStep({
  professionals,
  selectedProfessionalId,
  onSelectProfessional,
}: {
  professionals: Professional[];
  selectedProfessionalId: string;
  onSelectProfessional: (professionalId: string) => void;
}) {
  const { locale } = useLanguage();
  const t = (text: string) => translate(locale, text);

  return (
    <section aria-labelledby="public-professional-title" className="grid gap-4">
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em]" id="public-professional-title">
          {t("Who would you like to see?")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("Choose a professional before choosing a date.")}</p>
      </div>
      {professionals.map((professional) => (
        <button
          aria-pressed={selectedProfessionalId === professional.id}
          className={`flex min-h-[72px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${selectedProfessionalId === professional.id ? "border-brand bg-white" : "border-transparent bg-white hover:border-line"}`}
          key={professional.id}
          onClick={() => onSelectProfessional(professional.id)}
          type="button"
        >
          <Avatar name={professional.name} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{professional.name}</span>
            <span className="mt-0.5 block truncate text-xs text-muted">{t("Professional")}</span>
          </span>
          {selectedProfessionalId === professional.id && (
            <IconCheck aria-hidden="true" className="text-brand" size={18} />
          )}
        </button>
      ))}
      {professionals.length === 0 && (
        <Card className="p-4 text-sm text-muted">
          {t("This workspace has no bookable services or professionals at the moment. Please check again later.")}
        </Card>
      )}
    </section>
  );
}
