import type { Locale } from "@/lib/i18n/locale";
import { translate } from "@/lib/i18n/messages";

export function ProfessionalAssignmentNotice({ locale }: { locale: Locale }) {
  return (
    <section
      aria-labelledby="professional-assignment-required"
      className="rounded-2xl border border-line bg-white p-5"
      role="status"
    >
      <h2
        className="text-base font-medium text-ink"
        id="professional-assignment-required"
      >
        {translate(locale, "Professional assignment required")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted">
        {translate(
          locale,
          "Ask a workspace owner to assign an active professional to your account before using your schedule, dashboard, or follow-up.",
        )}
      </p>
    </section>
  );
}
