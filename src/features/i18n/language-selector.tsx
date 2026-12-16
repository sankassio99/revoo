"use client";

import { useLanguage } from "@/features/i18n/language-provider";
import { isLocale } from "@/lib/i18n/locale";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDownIcon } from "lucide-react";

export function LanguageSelector({
  className,
  variant = "default",
}: {
  className?: string;
  variant?: "default" | "compact";
}) {
  const { locale, messages, setLocale } = useLanguage();
  const currentLanguage =
    locale === "pt"
      ? { flag: "🇧🇷", label: messages.language.portuguese }
      : { flag: "🇺🇸", label: messages.language.english };

  if (variant === "compact") {
    return (
      <div aria-label={messages.language.label} className={`inline-flex rounded-full bg-white p-1.5 ${className ?? ""}`} role="group">
        {(["en", "pt"] as const).map((value) => (
          <button
            aria-label={value === "en" ? messages.language.english : messages.language.portuguese}
            aria-pressed={locale === value}
            className={`min-w-[58px] rounded-full px-4 py-2.5 text-sm font-medium transition-colors sm:min-w-[72px] sm:px-5 sm:py-3 sm:text-base ${
              locale === value ? "bg-[#6b4ef0] text-white" : "text-muted hover:text-ink"
            }`}
            key={value}
            onClick={() => setLocale(value)}
            type="button"
          >
            {value.toUpperCase()}
          </button>
        ))}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={messages.language.label}
            className={className}
            size="default"
            variant="outline"
          />
        }
      >
        <span aria-hidden="true">{currentLanguage.flag}</span>
        {currentLanguage.label}
        <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup
          onValueChange={(value) => {
            if (isLocale(value)) setLocale(value);
          }}
          value={locale}
        >
          <DropdownMenuRadioItem className="min-h-10 gap-2 px-2" value="en">
            <span aria-hidden="true">🇺🇸</span>
            {messages.language.english}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem className="min-h-10 gap-2 px-2" value="pt">
            <span aria-hidden="true">🇧🇷</span>
            {messages.language.portuguese}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
