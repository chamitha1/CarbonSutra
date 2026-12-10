/**
 * How each scope looks on the dashboard, in one place. Series colours are dataviz categorical slots
 * 1 and 2 (light and dark steps), validated against the app's surfaces; light orange is under 3:1
 * on white, so every value is also shown as text (labels, tables), never by colour alone.
 */
import { cn } from "cn";
import type { Scope } from "@/types/domain";

/** Defines --scope-1 and --scope-2 for everything inside the element that carries these classes. */
export const SCOPE_COLORS =
  "[--scope-1:#257de0] [--scope-2:#f47230] dark:[--scope-1:#338ced] dark:[--scope-2:#e76624]";

/** SVG fills for the chart; they read the variables SCOPE_COLORS defines. */
export const SCOPE_FILL: Record<Scope, string> = { 1: "var(--scope-1)", 2: "var(--scope-2)" };

export const SCOPE_LABEL: Record<Scope, string> = {
  1: "Scope 1 · direct fuel use",
  2: "Scope 2 · purchased electricity",
};

const SWATCH_BG: Record<Scope, string> = { 1: "bg-(--scope-1)", 2: "bg-(--scope-2)" };

/** The colour key beside a scope's label or value: a square, or a short line in tooltips. */
export function ScopeSwatch({ scope, line }: { scope: Scope; line?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("shrink-0", line ? "h-0.5 w-3 rounded-full" : "size-2.5 rounded-sm", SWATCH_BG[scope])}
    />
  );
}
