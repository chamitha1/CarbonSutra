"use client";
/**
 * Emissions by site: one horizontal bar per site with Scope 1 and Scope 2 stacked. Segment lengths,
 * the label at each bar's tip and the tooltip all show the server's figures; the tip label is the
 * server's site total, never a client-side sum. The table view gives every value without hovering.
 * Series colours come from --scope-1 / --scope-2 (see SCOPE_COLORS in dashboard-view.tsx).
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
import type { ReportData } from "@/types/api";
import { formatTco2e } from "./dashboard";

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
  const longestName = Math.max(...sites.map((s) => s.siteName.length));
  const yAxisWidth = Math.min(180, Math.max(80, longestName * 7 + 12));

  return (
    <figure className="bg-card flex min-w-0 flex-col gap-3 rounded-lg border p-4">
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
              fill="var(--scope-1)"
              {...SURFACE_GAP}
              shape={Scope1Segment}
              isAnimationActive={false}
            />
            <Bar
              dataKey="scope2"
              name="Scope 2"
              stackId="scope"
              fill="var(--scope-2)"
              {...SURFACE_GAP}
              radius={END_RADIUS}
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

/** Scope 1 is the bar's end, and so rounded, only where the site has no Scope 2. */
function Scope1Segment(props: BarShapeProps) {
  const site = props.payload as SiteRow;
  return (
    <Rectangle
      x={props.x}
      y={props.y}
      width={props.width}
      height={props.height}
      fill={props.fill}
      stroke={props.stroke}
      strokeWidth={props.strokeWidth}
      radius={site.scope2 > 0 ? 0 : END_RADIUS}
    />
  );
}

export function ScopeLegend() {
  return (
    <span className="text-muted-foreground flex gap-4 text-xs">
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-sm bg-(--scope-1)" />
        Scope 1 · direct fuel
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-sm bg-(--scope-2)" />
        Scope 2 · grid electricity
      </span>
    </span>
  );
}

function SiteTooltip({ active, payload }: TooltipContentProps) {
  const site = payload?.[0]?.payload as SiteRow | undefined;
  if (!active || !site) return null;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-3 py-2 text-xs shadow-md">
      <p className="text-muted-foreground mb-1">{site.siteName}</p>
      <TooltipLine colour="bg-(--scope-1)" value={site.scope1} label="Scope 1" />
      <TooltipLine colour="bg-(--scope-2)" value={site.scope2} label="Scope 2" />
      <TooltipLine colour="bg-transparent" value={site.total} label="Total" />
    </div>
  );
}

function TooltipLine({ colour, value, label }: { colour: string; value: number; label: string }) {
  return (
    <p className="flex items-center gap-2">
      <span aria-hidden className={`h-0.5 w-3 rounded-full ${colour}`} />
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
