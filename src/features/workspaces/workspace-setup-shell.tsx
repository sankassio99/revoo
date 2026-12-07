import type { ReactNode } from "react";

export function WorkspaceSetupShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-ink sm:grid sm:place-items-center sm:px-6 sm:py-8">
      <div className="min-h-dvh w-full max-w-[920px] bg-canvas px-[max(1rem,env(safe-area-inset-left))] pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:min-h-0 sm:rounded-[2rem] sm:px-7 sm:py-7 md:px-8 md:py-8">
        {children}
      </div>
    </div>
  );
}
