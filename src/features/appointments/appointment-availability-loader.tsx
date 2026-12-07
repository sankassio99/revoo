"use client";

import { IconLoader2 } from "@tabler/icons-react";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

export function AppointmentAvailabilityLoader() {
  const { locale } = useLanguage();

  return (
    <div
      className="pointer-events-none fixed inset-0 grid place-items-center bg-paper/70 backdrop-blur-sm"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 rounded-full bg-white px-5 py-3 text-sm font-medium text-ink shadow-lg">
        <IconLoader2
          aria-hidden="true"
          className="size-6 animate-spin text-brand motion-reduce:animate-none"
          stroke={1.5}
        />
        {translate(locale, "Loading availability…")}
      </div>
    </div>
  );
}
