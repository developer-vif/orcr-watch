import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen text-foreground">
      <SiteHeader />
      <div className="mx-auto w-full max-w-6xl px-5 py-8 md:py-12">{children}</div>
    </main>
  );
}
