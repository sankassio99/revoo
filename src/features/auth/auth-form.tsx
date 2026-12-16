"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Eye, EyeSlash, LockKey, WarningCircle } from "@phosphor-icons/react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { getClientFirebase } from "@/lib/firebase/client";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

function readableAuthError(error: unknown, locale: "en" | "pt") {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = error.code;
    if (code === "auth/invalid-credential" || code === "auth/user-not-found") {
      return translate(locale, "That email and password combination was not recognized.");
    }
    if (code === "auth/email-already-in-use") {
      return translate(locale, "An account already exists for that email. Sign in instead.");
    }
    if (code === "auth/weak-password") {
      return translate(locale, "Choose a password with at least 8 characters.");
    }
    if (code === "auth/invalid-email") {
      return translate(locale, "Enter a valid email address.");
    }
    if (code === "auth/network-request-failed") {
      return translate(locale, "We could not reach the sign-in service. Check that the local emulators are running.");
    }
  }
  return error instanceof Error
    ? translate(locale, error.message)
    : translate(locale, "We could not complete sign-in. Please try again.");
}

export function AuthForm({ redirectTo = "/workspace" }: { redirectTo?: string }) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [isRegistering, setIsRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setIsSubmitting(true);

    try {
      const { auth } = getClientFirebase();
      if (isRegistering) {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(credential.user);
        await signOut(auth);
        setIsRegistering(false);
        setMessage(translate(locale, "Account created. Verify your email using the link we sent, then sign in."));
        return;
      }

      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!credential.user.emailVerified) {
        await sendEmailVerification(credential.user);
        await signOut(auth);
        setMessage(translate(locale, "Verify your email using the link we sent before signing in."));
        return;
      }
      const idToken = await credential.user.getIdToken(true);
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const detail =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : translate(locale, "Your session could not be established.");
        throw new Error(translate(locale, detail));
      }

      router.replace(redirectTo);
      router.refresh();
    } catch (submitError) {
      setError(readableAuthError(submitError, locale));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-reveal w-full">
      <div className="mb-5 inline-flex size-14 items-center justify-center rounded-full bg-[#e8e3ff] text-[#4a34c4] sm:mb-8 sm:size-16">
        <LockKey size={25} weight="bold" />
      </div>
      <p className="text-sm font-semibold uppercase tracking-[0.08em] text-[#6b4ef0] sm:text-[17px]">
        {translate(locale, "Your workspace awaits")}
      </p>
      <h2 className="mt-3 text-[clamp(2.4rem,5vw,3.8rem)] font-medium leading-[1.05] tracking-[-0.06em] text-ink">
        {translate(locale, isRegistering ? "Create your account." : "Good to see you.")}
      </h2>
      <p className="mt-3 text-base leading-7 text-muted sm:text-lg">
        {isRegistering
          ? translate(locale, "Create an account to get started with Revoo.")
          : translate(locale, "Sign in to get back to the people and plans in your day.")}
      </p>

      <form className="mt-7 space-y-3.5 sm:mt-10 sm:space-y-4" onSubmit={handleSubmit}>
        <label className="flex min-h-[78px] flex-col justify-center gap-0.5 rounded-[24px] bg-white px-5 text-sm font-medium text-muted sm:min-h-[90px] sm:px-8 sm:text-base" htmlFor="email">
          {translate(locale, "Email address")}
          <input
            autoComplete="email"
            className="w-full border-0 bg-transparent p-0 text-[16px] font-normal text-ink outline-none placeholder:text-[#b1b1ad] focus:ring-0 sm:text-lg"
            id="email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder={translate(locale, "you@yourstudio.com")}
            required
            type="email"
            value={email}
          />
        </label>
        <label className="flex min-h-[78px] flex-col justify-center gap-0.5 rounded-[24px] bg-white px-5 text-sm font-medium text-muted sm:min-h-[90px] sm:px-8 sm:text-base" htmlFor="password">
          {translate(locale, "Password")}
          <span className="relative block">
            <input
              autoComplete={isRegistering ? "new-password" : "current-password"}
              className="w-full border-0 bg-transparent p-0 pr-12 text-[16px] font-normal text-ink outline-none placeholder:text-[#b1b1ad] focus:ring-0 sm:text-lg"
              id="password"
              minLength={8}
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder={translate(locale, "At least 8 characters")}
              required
              type={showPassword ? "text" : "password"}
              value={password}
            />
            <button
              aria-label={translate(locale, showPassword ? "Hide password" : "Show password")}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted transition-colors hover:text-ink"
              onClick={() => setShowPassword((visible) => !visible)}
              type="button"
            >
              {showPassword ? <EyeSlash size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>

        {error && (
          <p
            aria-live="polite"
            className="flex items-start gap-2 rounded-xl border border-[#eac8b8] bg-accent-soft px-3.5 py-3 text-xs leading-5 text-[#7f4934]"
            role="alert"
          >
            <WarningCircle className="mt-0.5 shrink-0" size={15} />
            {error}
          </p>
        )}
        {message && (
          <p aria-live="polite" className="rounded-xl border border-forest/15 bg-forest-soft px-3.5 py-3 text-xs leading-5 text-forest">
            {message}
          </p>
        )}

        <button
          className="group inline-flex min-h-[68px] w-full items-center justify-center gap-3 rounded-full bg-[#1e1e1e] px-5 text-lg font-medium text-white transition-all duration-300 hover:-translate-y-px hover:bg-black active:scale-[0.99] disabled:cursor-wait disabled:opacity-65 sm:min-h-[82px] sm:text-xl"
          disabled={isSubmitting}
          type="submit"
        >
          {translate(locale, isSubmitting ? "One moment…" : isRegistering ? "Create account" : "Sign in")}
          {!isSubmitting && (
            <ArrowRight className="transition-transform duration-300 group-hover:translate-x-0.5" size={16} />
          )}
        </button>
      </form>

      <div className="my-5 flex items-center gap-4 sm:my-7">
        <span className="h-px flex-1 bg-line" />
        <span className="text-sm uppercase tracking-[0.1em] text-muted">{translate(locale, "or")}</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <button
        className="min-h-[62px] w-full rounded-full bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-white/80 active:scale-[0.99] sm:min-h-[76px] sm:text-lg"
        onClick={() => {
          setError("");
          setIsRegistering((registering) => !registering);
        }}
        type="button"
      >
        {translate(locale, isRegistering ? "I already have an account" : "Create an account")}
      </button>

      {!isRegistering && (
        <div className="mt-6 text-center sm:mt-8">
          <Link className="text-base text-[#4a34c4] underline decoration-[#4a34c4] underline-offset-4 transition-colors hover:text-[#6b4ef0]" href="/recover">
            {translate(locale, "Forgot password?")}
          </Link>
        </div>
      )}
    </div>
  );
}
