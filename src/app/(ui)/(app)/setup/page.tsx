"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/company/field";
import { defaultReportingPeriod, validatePeriod, validateSiteName } from "@/components/company/company-form";
import { createCompanyWithSite } from "@/components/company/use-company";

/** First-time setup: the company, its reporting period and its first site. */
export default function SetupPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [period, setPeriod] = useState(() => defaultReportingPeriod(new Date()));
  const [siteName, setSiteName] = useState("");
  const [siteAddress, setSiteAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const problem = !name.trim()
      ? "A company name is required."
      : (validatePeriod(period) ?? validateSiteName(siteName, []));
    setError(problem);
    if (problem) return;

    setBusy(true);
    try {
      // The setup gate in AppShell also redirects once the company snapshot arrives.
      await createCompanyWithSite(
        user.uid,
        { name, reportingPeriod: period },
        { name: siteName, address: siteAddress },
      );
      router.replace("/");
    } catch {
      setError("Could not save your company. Please try again.");
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex max-w-lg flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Set up your company</h1>
        <p className="text-muted-foreground">
          Tell us who is reporting and for which period. You can add more sites later in Settings.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 font-medium">Company</legend>
          <Field
            label="Company name"
            id="company-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ceylon Textiles (Pvt) Ltd"
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Reporting period start"
              id="period-start"
              type="date"
              value={period.start}
              onChange={(e) => setPeriod((p) => ({ ...p, start: e.target.value }))}
              required
            />
            <Field
              label="Reporting period end"
              id="period-end"
              type="date"
              value={period.end}
              onChange={(e) => setPeriod((p) => ({ ...p, end: e.target.value }))}
              required
            />
          </div>
          <p className="text-muted-foreground text-xs">
            12 months, matching your financial year. This can&apos;t be changed after setup.
          </p>
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 font-medium">First site</legend>
          <Field
            label="Site name"
            id="site-name"
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            placeholder="e.g. Colombo HQ"
            required
          />
          <Field
            label="Address (optional)"
            id="site-address"
            value={siteAddress}
            onChange={(e) => setSiteAddress(e.target.value)}
          />
        </fieldset>

        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Saving…" : "Create company"}
        </Button>
      </form>
    </section>
  );
}
