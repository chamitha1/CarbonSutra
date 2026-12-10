"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { periodId, type Period } from "@/types/domain";
import { AnswerList } from "./answer-list";
import { MAX_QUESTIONNAIRE_CHARS } from "./ask-flow";
import { useQuestionnaire } from "./use-questionnaire";

/** Paste a buyer questionnaire, send it with the reporting period, and show the draft answers. */
export function QuestionnairePanel({ period }: { period: Period }) {
  const { ask, busy, result } = useQuestionnaire();
  const [text, setText] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(text, periodId(period));
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSubmit} noValidate className="bg-card flex flex-col gap-3 rounded-lg border p-4">
        <label htmlFor="questionnaire-text" className="text-sm font-medium">
          Buyer questionnaire
        </label>
        <textarea
          id="questionnaire-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          disabled={busy}
          placeholder="Paste the questions here, one per line or numbered."
          className="border-input bg-background focus-visible:ring-ring rounded-md border p-3 text-sm outline-none focus-visible:ring-2"
        />
        <p className="text-muted-foreground text-xs">
          Answers use your ledger for {period.start} to {period.end}. Up to{" "}
          {MAX_QUESTIONNAIRE_CHARS.toLocaleString("en-US")} characters.
        </p>

        {result && !result.ok && (
          <p role="alert" className="text-destructive text-sm">
            {result.error}
          </p>
        )}

        <div>
          <Button type="submit" disabled={busy}>
            {busy ? "Drafting answers…" : "Draft answers"}
          </Button>
        </div>
      </form>

      {result?.ok && <AnswerList response={result.response} />}
    </div>
  );
}
