import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkle } from "@phosphor-icons/react/dist/ssr";
import { AuthForm } from "@/features/auth/auth-form";
import { LanguageSelector } from "@/features/i18n/language-selector";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/messages";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return { title: translate(locale, "Sign in") };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  const locale = await getRequestLocale();
  const redirectTo =
    returnTo?.startsWith("/") &&
    !returnTo.startsWith("//") &&
    !returnTo.includes("\\")
      ? returnTo
      : "/workspace";

  return (
    <main className="login-page min-h-[100dvh] bg-[#191919] px-3 py-3 sm:px-6 sm:py-6 lg:px-10 lg:py-10">
      <div className="mx-auto flex min-h-[calc(100dvh-1.5rem)] w-full max-w-[1500px] flex-col rounded-[32px] bg-[#f2f2f0] p-4 sm:min-h-[calc(100dvh-3rem)] sm:rounded-[42px] sm:p-6 lg:p-6">
        <header className="mb-5 flex items-center justify-between px-1 sm:mb-7 sm:px-2">
          <Link
            aria-label={translate(locale, "Back to home")}
            className="grid size-12 place-items-center rounded-full bg-white text-ink transition-transform hover:-translate-x-0.5 sm:size-16"
            href="/"
          >
            <ArrowLeft aria-hidden="true" size={25} weight="bold" />
          </Link>
          <LanguageSelector className="login-language" variant="compact" />
        </header>

        <section className="login-hero relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[30px] bg-[#6b4ef0] px-6 py-6 text-white sm:min-h-[330px] sm:rounded-[44px] sm:px-10 sm:py-9 lg:min-h-[370px] lg:px-10 lg:py-9">
          <Link className="relative z-10 inline-flex w-fit items-center gap-3" href="/">
            <span className="grid size-14 place-items-center rounded-full bg-white text-[#4a34c4] sm:size-[72px]">
              <Sparkle aria-hidden="true" size={26} weight="fill" />
            </span>
            <span className="text-[25px] font-semibold tracking-[-0.06em] sm:text-[30px]">revoo</span>
          </Link>
          <div className="relative z-10 mt-12 max-w-[560px] sm:mt-16">
            <p className="text-sm font-semibold uppercase tracking-[0.08em] text-white/75 sm:text-[17px]">
              {translate(locale, "Your work, held with care")}
            </p>
            <h1 className="mt-4 text-[clamp(2.5rem,6vw,4.4rem)] font-normal leading-[1.03] tracking-[-0.055em]">
              {translate(locale, "Come back to")}
              <br />
              <span className="text-[#d5e879]">{translate(locale, "your people.")}</span>
            </h1>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-[185px] -right-[100px] size-[400px] rounded-full border border-white/15 sm:-bottom-[210px] sm:-right-[110px] sm:size-[510px]">
            <div className="absolute inset-[58px] rounded-full border border-white/15" />
            <div className="absolute inset-[125px] rounded-full bg-white/10" />
          </div>
        </section>

        <section className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col px-1 pb-4 pt-8 sm:px-3 sm:pb-6 sm:pt-12 lg:px-3 lg:pt-[52px]">
          <AuthForm redirectTo={redirectTo} />
        </section>
        <p className="mt-auto px-2 pb-1 text-center text-[11px] leading-5 text-muted sm:text-sm">
          {translate(locale, "By continuing, you agree to use Revoo in accordance with your business's privacy responsibilities.")}
        </p>
      </div>
    </main>
  );
}
