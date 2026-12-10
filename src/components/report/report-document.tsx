import type { ReportView } from "./report";

const th = "px-2.5 py-2 font-medium";
const td = "px-2.5 py-2";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 break-inside-avoid">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

/** The printable report. Renders a ReportView only: no fetching, no arithmetic. */
export function ReportDocument({ view }: { view: ReportView }) {
  return (
    <article className="flex flex-col gap-6 text-sm">
      <header className="flex flex-col gap-1 border-b pb-4">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          Scope 1 and 2 emissions report
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">{view.companyName}</h1>
        <p>Reporting period: {view.periodLabel}</p>
      </header>

      <Section title="Summary">
        <p>{view.narrative.text}</p>
      </Section>

      <Section title="Totals (tCO2e)">
        <dl className="grid grid-cols-3 gap-3">
          {[
            ["Scope 1", view.totals.scope1],
            ["Scope 2", view.totals.scope2],
            ["Total", view.totals.total],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border p-3">
              <dt className="text-muted-foreground text-xs">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="By site (tCO2e)">
        <table className="w-full text-xs">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className={th}>Site</th>
              <th className={`${th} text-right`}>Scope 1</th>
              <th className={`${th} text-right`}>Scope 2</th>
              <th className={`${th} text-right`}>Total</th>
            </tr>
          </thead>
          <tbody>
            {view.bySite.map((s) => (
              <tr key={s.siteName} className="border-t">
                <td className={td}>{s.siteName}</td>
                <td className={`${td} text-right tabular-nums`}>{s.scope1}</td>
                <td className={`${td} text-right tabular-nums`}>{s.scope2}</td>
                <td className={`${td} text-right tabular-nums`}>{s.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="By category">
        <table className="w-full text-xs">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className={th}>Category</th>
              <th className={th}>Scope</th>
              <th className={`${th} text-right`}>Quantity</th>
              <th className={`${th} text-right`}>tCO2e</th>
            </tr>
          </thead>
          <tbody>
            {view.byCategory.map((c) => (
              <tr key={c.label} className="border-t">
                <td className={td}>{c.label}</td>
                <td className={td}>{c.scope}</td>
                <td className={`${td} text-right tabular-nums`}>{c.quantity}</td>
                <td className={`${td} text-right tabular-nums`}>{c.tCO2e}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Methodology">
        <p>{view.methodology}</p>
        <p className="font-medium">{view.deterministicStatement}</p>
      </Section>

      <Section title="Emission factor sources">
        <table className="w-full text-xs">
          <thead className="bg-muted/50 text-left align-bottom">
            <tr>
              <th className={th}>Factor</th>
              <th className={th}>Value</th>
              <th className={th}>Basis</th>
              <th className={th}>Source</th>
            </tr>
          </thead>
          <tbody>
            {view.factors.map((f) => (
              <tr key={`${f.id}@${f.version}`} className="border-t align-top">
                <td className={td}>
                  {f.id}
                  <br />
                  <span className="text-muted-foreground">v{f.version}</span>
                </td>
                <td className={td}>{f.value}</td>
                <td className={td}>
                  {f.basis} ({f.year}, GWP {f.gwpSet})
                </td>
                <td className={td}>
                  {f.source.title}, {f.source.locator}
                  <br />
                  <a href={f.source.url} className="text-muted-foreground break-all underline">
                    {f.source.url}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {view.missingData.length > 0 && (
        <Section title="Data gaps">
          <ul className="list-disc pl-5">
            {view.missingData.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Section>
      )}

      <p className="text-muted-foreground border-t pt-3 text-xs">Generated {view.generatedAtLabel}</p>
    </article>
  );
}
