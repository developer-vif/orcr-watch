import { SubmitSection } from "@/components/submit-section";
import { BranchListing } from "@/components/branch-listing";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowDown, MapPinned, ShieldCheck, Timer } from "lucide-react";
import { getGlobalReportSummary } from "@/lib/data";
import { formatDays } from "@/lib/format";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; error?: string }>;
}) {
  const { error: submitError } = await searchParams;
  const { summary } = await getGlobalReportSummary();
  const orcrBarWidth = summary.median_orcr_days == null
    ? "0%"
    : `${Math.max(10, Math.min(100, (summary.median_orcr_days / 90) * 100))}%`;
  const plateBarWidth = summary.median_plate_days == null
    ? "0%"
    : `${Math.max(10, Math.min(100, (summary.median_plate_days / 180) * 100))}%`;

  return (
    <PageShell>
      <div className="grid gap-16 md:gap-20">

        {/* Hero */}
        <section className="relative overflow-hidden rounded-lg border bg-card shadow-xl shadow-primary/5">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-black via-neutral-500 to-neutral-200" />
          <div className="grid gap-8 p-5 md:grid-cols-[1fr_21rem] md:p-8 lg:p-10">
            <div className="grid max-w-3xl content-center gap-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="border-primary/10 bg-primary/10 text-primary">
                  Crowdsourced registration data
                </Badge>
                <Badge variant="outline" className="bg-card">
                  Philippines
                </Badge>
              </div>
              <div className="grid gap-4">
                <h1 className="text-4xl font-bold tracking-tight text-balance md:text-5xl lg:text-6xl">
                  See which dealerships move OR/CR paperwork faster.
                </h1>
                <p className="max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
                  Buyer reports turn registration delays into comparable public signals, so
                  slow paperwork, plate waits, and branch-level performance are easier to spot.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <a href="#dealerships">
                    <MapPinned aria-hidden="true" />
                    View nearby dealerships
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#submit">
                    <ArrowDown aria-hidden="true" />
                    Submit report
                  </a>
                </Button>
              </div>
            </div>
            <div className="grid gap-3 rounded-lg border bg-secondary/55 p-4">
              <div className="rounded-md border bg-card p-4 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase text-muted-foreground">Public signal</p>
                    <p className="text-2xl font-bold">Report Summary</p>
                  </div>
                  <span className="grid size-11 place-items-center rounded-md bg-primary/10 text-primary">
                    <Timer aria-hidden="true" />
                  </span>
                </div>
                <div className="grid gap-2">
                  <div className="rounded-md border bg-secondary/40 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground">OR/CR median</span>
                      <span className="text-xl font-bold">{formatDays(summary.median_orcr_days)}</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-muted">
                      <div className="h-2 rounded-full bg-primary" style={{ width: orcrBarWidth }} />
                    </div>
                  </div>
                  <div className="rounded-md border bg-secondary/40 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground">Plate median</span>
                      <span className="text-xl font-bold">{formatDays(summary.median_plate_days)}</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-muted">
                      <div className="h-2 rounded-full bg-neutral-500" style={{ width: plateBarWidth }} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border bg-card p-4">
                  <p className="text-2xl font-bold">Free</p>
                  <p className="text-sm text-muted-foreground">Anonymous reports</p>
                </div>
                <div className="rounded-md border bg-card p-4">
                  <p className="text-2xl font-bold">Open</p>
                  <a
                    href="https://www.openstreetmap.org/about"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    OSM locations
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-md border bg-card p-4 text-sm text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
                <p>Reports are verified by email and reviewed before affecting public ratings.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Dealerships */}
        <section id="dealerships" className="grid scroll-mt-24 gap-6">
          <div className="grid gap-1">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              Live map
            </p>
            <h2 className="text-3xl font-semibold tracking-tight">Dealerships near you</h2>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Car and motorcycle dealerships within 20 km · scores from approved buyer reports only.
            </p>
          </div>
          <BranchListing />
        </section>

        {/* Submit */}
        {submitError ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-950">{submitError}</div>
        ) : null}

        <SubmitSection />
      </div>
    </PageShell>
  );
}
