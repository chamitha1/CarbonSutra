"use client";

import { useCompany } from "@/components/company/use-company";
import { QuestionnairePanel } from "@/components/questionnaire/questionnaire-panel";

/** Paste a buyer questionnaire and get draft answers drawn from the ledger. */
export default function QuestionnairePage() {
  const company = useCompany();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Questionnaire</h1>
        <p className="text-muted-foreground max-w-2xl">
          Paste a buyer&apos;s sustainability questionnaire. We draft answers from your ledger and flag
          anything we need more data for. These are drafts: check them before sending.
        </p>
      </div>

      {company.status === "loading" && <p className="text-muted-foreground text-sm">Loading…</p>}
      {company.status === "error" && (
        <p role="alert" className="text-destructive text-sm">
          Could not load your company. Please refresh.
        </p>
      )}
      {company.status === "ready" && company.data && (
        <QuestionnairePanel period={company.data.reportingPeriod} />
      )}
    </section>
  );
}
