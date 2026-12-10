import type { AgentResponse } from "@/types/api";
import { formatAllForCopy, formatAnswerForCopy, runnerLabel, statusLabel } from "./answers";
import { CopyButton } from "./copy-button";

/** The draft answers, each with its status, the tools it relied on and any missing-data note. */
export function AnswerList({ response }: { response: AgentResponse }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">
          Answered by <span className="text-foreground font-medium">{runnerLabel(response.runner)}</span>. Check
          every answer before you send it.
        </p>
        <CopyButton text={formatAllForCopy(response.answers)} label="Copy all" />
      </div>

      <ol className="flex flex-col gap-3">
        {response.answers.map((a, i) => (
          <li key={i} className="bg-card flex flex-col gap-2 rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="font-medium">{a.question}</h2>
              <span
                className={
                  a.status === "answered"
                    ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900"
                    : "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900"
                }
              >
                {statusLabel(a.status)}
              </span>
            </div>
            <p className="text-sm whitespace-pre-wrap">{a.answer}</p>
            {a.missing && (
              <p className="text-sm text-amber-900">
                <span className="font-medium">Missing data:</span> {a.missing}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-muted-foreground text-xs">
                {a.toolCitations.length > 0
                  ? `Tools used: ${a.toolCitations.join(", ")}`
                  : "No tools used"}
              </p>
              <CopyButton text={formatAnswerForCopy(a)} label="Copy" />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
