"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { cn } from "cn";
import type { G1FieldName, G2Classification } from "@/types/ai";
import type { Extraction } from "@/types/api";
import { FactorIdSchema, UnitSchema, type FactorId, type Site, type Unit } from "@/types/domain";
import type { Loadable } from "@/components/loadable";
import { useCompany } from "@/components/company/use-company";
import { Button } from "@/components/ui/button";
import {
  FACTOR_UNITS,
  applySuggestion,
  outsideReportingPeriodWarning,
  toCreateActivityRequest,
  validateReviewForm,
  type ConfirmResult,
  type ReviewFormErrors,
  type ReviewFormField,
  type ReviewFormValues,
  type ReviewSource,
} from "./review-form";
import { useConfirmActivity } from "./use-review";

export const FACTOR_LABEL: Record<FactorId, string> = {
  LK_GRID_AVG: "Grid electricity (Sri Lanka average)",
  IPCC_DIESEL_STATIONARY: "Diesel, generators",
  IPCC_DIESEL_MOBILE: "Diesel, vehicles",
  IPCC_PETROL_MOBILE: "Petrol, vehicles",
  IPCC_LPG_STATIONARY: "LPG, cooking and heating",
};

const inputClass =
  "border-input bg-background focus-visible:ring-ring h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-2";
const flaggedClass = "border-amber-500 bg-amber-50 dark:bg-amber-950/40";

/** Extracted fields shown read-only for checking against the original (not sent to the engine). */
const READ_ONLY: { name: G1FieldName; label: string }[] = [
  { name: "docType", label: "Document type" },
  { name: "supplier", label: "Supplier" },
  { name: "accountNumber", label: "Account (masked)" },
  { name: "language", label: "Language" },
];

type Props = {
  initial: ReviewFormValues;
  sites: Site[];
  source: ReviewSource;
  /** Shown read-only beside the editable fields; null for manual entry. */
  extraction: Extraction | null;
  /** Shown above the form, e.g. why the AI suggestion is missing. */
  notice?: ReactNode;
  /** The classify route's suggestion; it may arrive after the form is shown. */
  suggestion?: Loadable<G2Classification | null>;
  /** Called once the engine has saved the activity. */
  onConfirmed?: () => void;
};

/** Check, correct and confirm one activity. Shared by AI review and manual entry. */
export function ReviewForm({
  initial,
  sites,
  source,
  extraction,
  notice,
  suggestion: incoming,
  onConfirmed,
}: Props) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<ReviewFormErrors>({});
  const [result, setResult] = useState<ConfirmResult | null>(null);

  // Apply a late suggestion once, during render (no effect), without overwriting the reviewer's edits.
  const arrived = incoming?.status === "ready" ? incoming.data : null;
  const [applied, setApplied] = useState<G2Classification | null>(initial.suggestion);
  if (arrived && arrived !== applied) {
    setApplied(arrived);
    setValues((v) => applySuggestion(v, arrived));
  }
  const { confirm, busy } = useConfirmActivity();
  const company = useCompany();
  const periodWarning = outsideReportingPeriodWarning(
    values.periodStart,
    company.status === "ready" && company.data ? company.data.reportingPeriod : null,
  );
  const flagged = new Set(values.flagged);

  const set = <K extends ReviewFormField>(field: K, value: ReviewFormValues[K]) =>
    setValues((v) => ({ ...v, [field]: value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problems = validateReviewForm(values);
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    const r = await confirm(toCreateActivityRequest(values, source));
    setResult(r);
    if (r.kind === "confirmed") onConfirmed?.();
  }

  if (result?.kind === "confirmed") return <ConfirmedPanel result={result} />;

  const field = (name: ReviewFormField, label: string, input: ReactNode, hint?: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`review-${name}`} className="flex items-center gap-2 text-sm font-medium">
        {label}
        {flagged.has(name as G1FieldName) && <LowConfidenceTag />}
      </label>
      {input}
      {hint && !errors[name] && <p className="text-muted-foreground text-xs">{hint}</p>}
      {errors[name] && (
        <p id={`review-${name}-error`} className="text-destructive text-xs">
          {errors[name]}
        </p>
      )}
    </div>
  );
  const inputProps = (name: ReviewFormField) => ({
    id: `review-${name}`,
    disabled: busy,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `review-${name}-error` : undefined,
    className: cn(inputClass, flagged.has(name as G1FieldName) && flaggedClass),
  });

  const units: readonly Unit[] = values.factorId ? FACTOR_UNITS[values.factorId] : UnitSchema.options;
  const suggestion = values.suggestion;
  // The confirm route rejects a site that differs from the source document's site.
  const siteLocked = source !== null;

  return (
    <form onSubmit={handleSubmit} noValidate className="bg-card flex flex-col gap-4 rounded-lg border p-4">
      {notice}
      {incoming?.status === "loading" && (
        <p className="text-muted-foreground text-sm">Getting a factor suggestion…</p>
      )}
      {incoming?.status === "ready" && incoming.data === null && (
        <p className="text-sm">No factor suggestion is available. Choose the factor yourself.</p>
      )}

      {extraction && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {READ_ONLY.map(({ name, label }) => {
            const read = extraction.fields[name];
            return (
              <div key={name} className={cn("rounded-md px-2 py-1", flagged.has(name) && flaggedClass)}>
                <dt className="text-muted-foreground flex items-center gap-2 text-xs">
                  {label}
                  {flagged.has(name) && <LowConfidenceTag />}
                </dt>
                <dd>
                  {read.value ?? "Not read"}{" "}
                  <span className="text-muted-foreground text-xs">
                    ({Math.round(read.confidence * 100)}%)
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {field(
          "siteId",
          "Site",
          <select
            {...inputProps("siteId")}
            disabled={busy || siteLocked}
            value={values.siteId}
            onChange={(e) => set("siteId", e.target.value)}
          >
            <option value="">Choose a site…</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>,
        )}
        {field(
          "factorId",
          "Emission factor",
          <select
            {...inputProps("factorId")}
            value={values.factorId}
            onChange={(e) => set("factorId", e.target.value as FactorId | "")}
          >
            <option value="">Choose a factor…</option>
            {FactorIdSchema.options.map((id) => (
              <option key={id} value={id}>
                {FACTOR_LABEL[id]}
                {suggestion?.factorId === id ? " (suggested)" : ""}
              </option>
            ))}
          </select>,
        )}
      </div>

      {suggestion && (
        <p className="bg-muted/50 rounded-md px-3 py-2 text-sm">
          <span className="font-medium">
            {suggestion.factorId === "unclassifiable"
              ? "AI could not suggest a factor: "
              : `AI suggested ${FACTOR_LABEL[suggestion.factorId]}: `}
          </span>
          {suggestion.reason}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {field(
          "periodStart",
          "Period start",
          <input
            type="date"
            {...inputProps("periodStart")}
            value={values.periodStart}
            onChange={(e) => set("periodStart", e.target.value)}
          />,
        )}
        {field(
          "periodEnd",
          "Period end",
          <input
            type="date"
            {...inputProps("periodEnd")}
            value={values.periodEnd}
            onChange={(e) => set("periodEnd", e.target.value)}
          />,
        )}
        {periodWarning && (
          <p
            role="status"
            className="col-span-full rounded-md border border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
          >
            {periodWarning}
          </p>
        )}
        {field(
          "quantity",
          "Quantity",
          <input
            inputMode="decimal"
            {...inputProps("quantity")}
            value={values.quantity}
            onChange={(e) => set("quantity", e.target.value)}
          />,
        )}
        {field(
          "unit",
          "Unit",
          <select
            {...inputProps("unit")}
            value={values.unit}
            onChange={(e) => set("unit", e.target.value as Unit | "")}
          >
            <option value="">Choose a unit…</option>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
            {values.unit && !units.includes(values.unit) && (
              <option value={values.unit}>{values.unit}</option>
            )}
          </select>,
        )}
        {field(
          "amountLkr",
          "Amount (LKR)",
          <input
            inputMode="decimal"
            {...inputProps("amountLkr")}
            value={values.amountLkr}
            onChange={(e) => set("amountLkr", e.target.value)}
          />,
          "Optional.",
        )}
      </div>

      {result?.kind === "needs-review" && (
        <p role="alert" className="text-destructive text-sm">
          {result.message}
        </p>
      )}

      <div>
        <Button type="submit" disabled={busy}>
          {busy ? "Confirming…" : "Confirm activity"}
        </Button>
      </div>
    </form>
  );
}

function LowConfidenceTag() {
  return (
    <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[0.65rem] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-300">
      Check
    </span>
  );
}

/** The engine's result. tCO2e is shown exactly as the server computed it. */
function ConfirmedPanel({ result }: { result: Extract<ConfirmResult, { kind: "confirmed" }> }) {
  const a = result.activity;
  return (
    <div role="status" className="bg-card flex flex-col gap-2 rounded-lg border p-4">
      <p className="text-sm font-medium">Activity confirmed and added to the ledger.</p>
      <p className="text-3xl font-semibold tracking-tight">
        {result.tCO2e.toLocaleString("en-GB", { maximumFractionDigits: 4 })}{" "}
        <span className="text-muted-foreground text-base font-normal">tCO2e</span>
      </p>
      <p className="text-muted-foreground text-xs">
        Computed by the engine from {a.quantity.toLocaleString("en-GB")} {a.unit} with factor {a.factorId}{" "}
        (version {a.factorVersion}), Scope {a.scope}.
      </p>
    </div>
  );
}
