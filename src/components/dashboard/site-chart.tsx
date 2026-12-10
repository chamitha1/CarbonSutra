"use client";
/**
 * Emissions by site: one horizontal bar per site with Scope 1 and Scope 2 stacked. Segment lengths,
 * the label at each bar's tip and the tooltip all show the server's figures; the tip label is the
 * server's site total, never a client-side sum. The table view gives every value without hovering.
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
  type TooltipContentProps,
} from "recharts";
import { cn } from "cn";
import type { ReportData } from "@/types/api";
import type { Scope } from "@/types/domain";
import { formatTco2e } from "./dashboard";
import { SCOPE_COLORS, SCOPE_FILL, SCOPE_LABEL, ScopeSwatch } from "./scope";

type SiteRow = ReportData["bySite"][number];

const ROW_HEIGHT = 44;
const AXIS_HEIGHT = 32;
const BAR_THICKNESS = 20;
/** Rounded data end, square at the baseline. */
const END_RADIUS: [number, number, number, number] = [0, 4, 4, 0];
const TICK = { fill: "var(--muted-foreground)", fontSize: 12 };
/** A 2px stroke in the card colour opens the gap between stacked segments. */
const SURFACE_GAP = { stroke: "var(--card)", strokeWidth: 2 };

export function SiteChart({ sites }: { sites: SiteRow[] }) {
  const longestName = sites.reduce((longest, s) => Math.max(longest, s.siteName.length), 0);
  const yAxisWidth = Math.min(180, Math.max(80, longestName * 7 + 12));

  return (
    <figure className={cn("bg-card flex min-w-0 flex-col gap-3 rounded-lg border p-4", SCOPE_COLORS)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-medium">Emissions by site</span>
        <ScopeLegend />
      </figcaption>

      <div style={{ height: sites.length * ROW_HEIGHT + AXIS_HEIGHT }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={sites}
            layout="vertical"
            barSize={BAR_THICKNESS}
            margin={{ top: 4, right: 64, bottom: 0, left: 0 }}
          >
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" tickFormatter={formatTco2e} tick={TICK} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="siteName"
              width={yAxisWidth}
              tick={TICK}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <Tooltip content={SiteTooltip} cursor={{ fill: "var(--muted)" }} isAnimationActive={false} />
            <Bar
              dataKey="scope1"
              name="Scope 1"
              stackId="scope"
              fill={SCOPE_FILL[1]}
              {...SURFACE_GAP}
              shape={Scope1Segment}
              isAnimationActive={false}
            />
            <Bar
              dataKey="scope2"
              name="Scope 2"
              stackId="scope"
              fill={SCOPE_FILL[2]}
              {...SURFACE_GAP}
              shape={Scope2Segment}
              isAnimationActive={false}
            >
              <LabelList
                position="right"
                valueAccessor={(entry) => formatTco2e((entry.payload as SiteRow).total)}
                fill="var(--foreground)"
                fontSize={12}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <SiteTable sites={sites} />
    </figure>
  );
}

/**
 * A stacked segment, rounded where it is the bar's end. Both bars need a custom shape: without one
 * Recharts drops zero-width segments, and with them the tip label of a site with no Scope 2.
 * A zero-width Rectangle paints nothing.
 */
function segment(isBarEnd: (site: SiteRow) => boolean) {
  return function Segment(props: BarShapeProps) {
    return (
      <Rectangle
        x={props.x}
        y={props.y}
        width={props.width}
        height={props.height}
        fill={props.fill}
        stroke={props.stroke}
        strokeWidth={props.strokeWidth}
        radius={isBarEnd(props.payload as SiteRow) ? END_RADIUS : 0}
      />
    );
  };
}
const Scope1Segment = segment((site) => site.scope2 === 0);
const Scope2Segment = segment(() => true);

function ScopeLegend() {
  return (
    <span className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {([1, 2] as const).map((scope) => (
        <span key={scope} className="flex items-center gap-1.5">
          <ScopeSwatch scope={scope} />
          {SCOPE_LABEL[scope]}
        </span>
      ))}
    </span>
  );
}

function SiteTooltip({ active, payload }: TooltipContentProps) {
  const site = payload?.[0]?.payload as SiteRow | undefined;
  if (!active || !site) return null;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-3 py-2 text-xs shadow-md">
      <p className="text-muted-foreground mb-1">{site.siteName}</p>
      <TooltipLine scope={1} value={site.scope1} label="Scope 1" />
      <TooltipLine scope={2} value={site.scope2} label="Scope 2" />
      <TooltipLine value={site.total} label="Total" />
    </div>
  );
}

function TooltipLine({ scope, value, label }: { scope?: Scope; value: number; label: string }) {
  return (
    <p className="flex items-center gap-2">
      {scope ? <ScopeSwatch scope={scope} line /> : <span aria-hidden className="w-3 shrink-0" />}
      <span className="font-semibold tabular-nums">{formatTco2e(value)} tCO2e</span>
      <span className="text-muted-foreground">{label}</span>
    </p>
  );
}

/** Every chart value, readable without hovering or telling colours apart. */
function SiteTable({ sites }: { sites: SiteRow[] }) {
  return (
    <details className="text-sm">
      <summary className="text-muted-foreground hover:text-foreground cursor-pointer text-xs">
        View as table
      </summary>
      <div className="mt-2 overflow-x-auto rounded-md border">
        <table className="w-full">
          <thead className="bg-muted/50 text-muted-foreground text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Site</th>
              <th className="px-3 py-2 text-right font-medium">Scope 1</th>
              <th className="px-3 py-2 text-right font-medium">Scope 2</th>
              <th className="px-3 py-2 text-right font-medium">Total (tCO2e)</th>
            </tr>
          </thead>
          <tbody>
            {sites.map((s) => (
              <tr key={s.siteId} className="border-t">
                <td className="px-3 py-2">{s.siteName}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatTco2e(s.scope1)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatTco2e(s.scope2)}</td>
                <td className="px-3 py-2 text-right font-medium tabular-nums">{formatTco2e(s.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
