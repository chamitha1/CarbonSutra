"use client";
/**
 * The dashboard body for one report: Scope 1, Scope 2 and total tCO2e, the by-site chart, the
 * by-category table and the known data gaps. Every figure is the server's (see toDashboard);
 * formatTco2e only rounds for display, and each tile's title attribute carries the exact value.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "cn";
import type { ReportData, ReportTotals } from "@/types/api";
import type { Period, Scope } from "@/types/domain";
import { formatTco2e, toDashboard, type CategoryRow } from "./dashboard";
import { SiteChart } from "./site-chart";

/**
 * Series colours: dataviz categorical slots 1 and 2, light and dark steps, validated against the
 * app's surfaces. Light orange is under 3:1 on white, so values are also labelled and tabled.
 */
const SCOPE_COLORS =
  "[--scope-1:#257de0] [--scope-2:#f47230] dark:[--scope-1:#338ced] dark:[--scope-2:#e76624]";
const SCOPE_SWATCH: Record<Scope, string> = { 1: "bg-(--scope-1)", 2: "bg-(--scope-2)" };

export function DashboardView({ report }: { report: ReportData }) {
  const dashboard = toDashboard(report);
  return (
    <div className={cn("flex flex-col gap-6", SCOPE_COLORS)}>
      <p className="text-muted-foreground -mt-4 text-sm">
        {report.company.name} · {formatPeriod(report.period)} · {report.activityCount} confirmed{" "}
        {report.activityCount === 1 ? "activity" : "activities"}
      </p>

      {dashboard.isEmpty ? (
        <EmptyPeriod />
      ) : (
        <>
          <ScopeTotals totals={dashboard.totals} />
          <div className="grid gap-6 xl:grid-cols-2">
            <SiteChart sites={dashboard.sites} />
            <CategoryTable rows={dashboard.categories} />
          </div>
        </>
      )}

      <DataGaps gaps={dashboard.gaps} />
    </div>
  );
}

function ScopeTotals({ totals }: { totals: ReportTotals }) {
  return (
    <div className="grid gap-4 md:grid-cols-[1.4fr_1fr_1fr]">
      <Tile label="Total emissions" value={totals.total} hero />
      <Tile label="Scope 1 · direct fuel use" value={totals.scope1} swatch={SCOPE_SWATCH[1]} />
      <Tile label="Scope 2 · purchased electricity" value={totals.scope2} swatch={SCOPE_SWATCH[2]} />
    </div>
  );
}

function Tile({
  label,
  value,
  swatch,
  hero,
}: {
  label: string;
  value: number;
  swatch?: string;
  hero?: boolean;
}) {
  return (
    <div className="bg-card flex flex-col justify-between gap-2 rounded-lg border p-4">
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        {swatch && <span aria-hidden className={cn("size-2.5 rounded-sm", swatch)} />}
        {label}
      </p>
      <p title={`${value} tCO2e`} className="flex items-baseline gap-1.5">
        <span className={cn("font-semibold tracking-tight", hero ? "text-5xl" : "text-3xl")}>
          {formatTco2e(value)}
        </span>
        <span className="text-muted-foreground text-sm">tCO2e</span>
      </p>
    </div>
  );
}

const QUANTITY_FORMAT = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

function CategoryTable({ rows }: { rows: CategoryRow[] }) {
  return (
    <section className="bg-card flex min-w-0 flex-col gap-3 rounded-lg border p-4">
      <h2 className="font-medium">Emissions by category</h2>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Category</th>
              <th className="px-3 py-2 font-medium">Scope</th>
              <th className="px-3 py-2 text-right font-medium">Activity</th>
              <th className="px-3 py-2 text-right font-medium">tCO2e</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.category} className="border-t">
                <td className="px-3 py-2">{r.label}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className={cn("size-2.5 rounded-sm", SCOPE_SWATCH[r.scope])} />
                    Scope {r.scope}
                  </span>
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                  {QUANTITY_FORMAT.format(r.quantity)} {r.unit}
                </td>
                <td className="px-3 py-2 text-right font-medium tabular-nums">{formatTco2e(r.tCO2e)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DataGaps({ gaps }: { gaps: string[] }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 className="font-medium">Known data gaps</h2>
      {gaps.length === 0 ? (
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <CircleCheck aria-hidden className="size-4 text-emerald-600 dark:text-emerald-400" />
          No known data gaps for this period.
        </p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {gaps.map((gap, i) => (
            <li key={`${i}-${gap}`} className="flex items-start gap-2">
              <CircleAlert
                aria-hidden
                className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
              />
              <span>
                <span className="sr-only">Data gap: </span>
                {gap}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EmptyPeriod() {
  return (
    <div className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
      No confirmed activities in this period yet. Upload bills and receipts on{" "}
      <InlineLink href="/documents">Documents</InlineLink>, then confirm them in{" "}
      <InlineLink href="/review">Review</InlineLink>. Totals appear here once they are recorded.
    </div>
  );
}

function InlineLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-foreground font-medium underline underline-offset-4">
      {children}
    </Link>
  );
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "1 Apr 2025 – 31 Mar 2026" */
function formatPeriod(period: Period): string {
  const date = (iso: string) => DATE_FORMAT.format(new Date(`${iso}T00:00:00Z`));
  return `${date(period.start)} – ${date(period.end)}`;
}
