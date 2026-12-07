import Link from "next/link";
import { Sparkle } from "@phosphor-icons/react/dist/ssr";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { CreateWorkspaceForm } from "@/features/workspaces/create-workspace-form";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/messages";

export async function NewWorkspaceContent() {
  const locale = await getRequestLocale();

  return (
    <main className="mx-auto w-full max-w-[840px]">
      <header className="flex items-center justify-between gap-4">
        <Link
          aria-label={translate(locale, "Revoo home")}
          className="flex items-center gap-3"
          href="/"
        >
          <span className="grid size-12 place-items-center rounded-full bg-ink text-white">
            <Sparkle size={21} weight="fill" />
          </span>
          <span className="text-xl font-semibold tracking-[-0.06em] text-ink">revoo</span>
        </Link>
        <SignOutButton
          className="min-h-10 w-auto justify-center px-2 text-sm font-medium text-brand hover:bg-transparent hover:text-brand"
          showIcon={false}
        />
      </header>

      <section
        aria-labelledby="create-workspace-heading"
        className="relative mt-5 flex min-h-[280px] flex-col justify-between overflow-hidden rounded-[2rem] bg-brand px-6 py-6 text-white sm:min-h-[320px] sm:px-8 sm:py-7"
      >
        <span className="relative z-10 w-fit rounded-full bg-white px-4 py-2 text-sm font-medium text-brand">
          {translate(locale, "Less than 2 minutes")}
        </span>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 bottom-[-5.5rem] size-64 rounded-full border border-white/15 sm:size-72"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-1 bottom-[-3.75rem] size-48 rounded-full border border-white/15 sm:size-56"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-8 top-8 size-11 rounded-full bg-sun sm:right-12 sm:top-9 sm:size-14"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-1.5rem] right-5 size-28 rounded-full bg-leaf sm:bottom-[-2rem] sm:right-6 sm:size-36"
        />
        <div className="relative z-10 mt-12 max-w-[600px] sm:mt-16">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/80">
            {translate(locale, "A place of your own")}
          </p>
          <h1
            className="mt-3 max-w-[560px] text-4xl font-medium leading-[1.05] tracking-[-0.055em] sm:text-5xl"
            id="create-workspace-heading"
          >
            {translate(locale, "Start with the")} {translate(locale, "heart of it.")}
          </h1>
        </div>
      </section>

      <CreateWorkspaceForm />
    </main>
  );
}
