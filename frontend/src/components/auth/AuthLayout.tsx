import type { ReactNode } from "react";
import { Link } from "react-router";
import { Footer } from "../layout/Footer";

type AuthLayoutProps = {
  titleId: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
};

/**
 * Calm auth shell (spec: page-layouts): brand link, one 420px column, title + one sentence,
 * the form, and the footer. No split hero, no animation.
 */
export function AuthLayout({ titleId, title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-text">
      <header className="mx-auto flex w-full max-w-5xl items-center px-4 py-5 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-text">
          <img src="/bora-ali-mark.svg" alt="" className="h-7 w-7" />
          Boora Ali
        </Link>
      </header>
      <main className="flex flex-1 justify-center px-4 pb-12 pt-4 sm:pt-10">
        <section aria-labelledby={titleId} className="w-full max-w-[420px]">
          <div className="rounded-lg border border-border bg-surface p-6 shadow-soft sm:p-8">
            <h1 id={titleId} className="text-2xl font-semibold leading-tight text-text">
              {title}
            </h1>
            {subtitle && <p className="mt-1.5 text-base text-muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

/** "ou" divider placed before the secondary sign-in option (Google). */
export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-muted" role="separator" aria-label={label}>
      <span className="h-px flex-1 bg-border" aria-hidden="true" />
      <span aria-hidden="true">{label}</span>
      <span className="h-px flex-1 bg-border" aria-hidden="true" />
    </div>
  );
}

export function AuthNotice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="rounded-md border border-border bg-secondary/60 px-4 py-3 text-sm text-text">
      {children}
    </div>
  );
}
