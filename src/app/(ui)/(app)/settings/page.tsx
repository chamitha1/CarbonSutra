"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/company/field";
import { validateSiteName } from "@/components/company/company-form";
import { addSite, renameCompany, renameSite, useCompany, useSites } from "@/components/company/use-company";
import type { Company, Site } from "@/types/domain";

export default function SettingsPage() {
  const { user } = useAuth();
  const company = useCompany();
  const sites = useSites();

  if (!user || company.status === "loading" || sites.status === "loading") {
    return <p className="text-muted-foreground text-sm">Loading…</p>;
  }
  if (company.status === "error" || sites.status === "error" || !company.data) {
    return (
      <p role="alert" className="text-destructive text-sm">
        Could not load your settings. Refresh to try again.
      </p>
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <CompanySection uid={user.uid} company={company.data} />
      <SitesSection uid={user.uid} sites={sites.data} />
    </div>
  );
}

const Alert = ({ children }: { children: string | null }) =>
  children && (
    <p role="alert" className="text-destructive text-sm">
      {children}
    </p>
  );

function CompanySection({ uid, company }: { uid: string; company: Company }) {
  const [name, setName] = useState(company.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const unchanged = name.trim() === company.name;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (!name.trim()) return setError("A company name is required.");
    setError(null);
    setBusy(true);
    try {
      await renameCompany(uid, name);
      setSaved(true);
    } catch {
      setError("Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Company</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
        <Field
          label="Company name"
          id="company-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
        />
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={busy || unchanged}>
            {busy ? "Saving…" : "Save name"}
          </Button>
          {saved && <span className="text-muted-foreground text-sm">Saved.</span>}
        </div>
        <Alert>{error}</Alert>
      </form>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Reporting period</span>
        <span className="text-sm">
          {company.reportingPeriod.start} to {company.reportingPeriod.end}
        </span>
        <span className="text-muted-foreground text-xs">Set at setup. Changing it is planned for V2.</span>
      </div>
    </section>
  );
}

function SitesSection({ uid, sites }: { uid: string; sites: Site[] }) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const problem = validateSiteName(
      name,
      sites.map((s) => s.name),
    );
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await addSite(uid, name, address);
      setName("");
      setAddress("");
    } catch {
      setError("Could not add the site. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Sites</h2>
      {sites.length === 0 ? (
        <p className="text-muted-foreground text-sm">No sites yet. Add your first one below.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {sites.map((site) => (
            <SiteRow
              key={site.id}
              uid={uid}
              site={site}
              otherNames={sites.filter((s) => s.id !== site.id).map((s) => s.name)}
            />
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="flex flex-col gap-3" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="New site name"
            id="new-site-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Field
            label="Address (optional)"
            id="new-site-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
        <div>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? "Adding…" : "Add site"}
          </Button>
        </div>
        <Alert>{error}</Alert>
      </form>
    </section>
  );
}

function SiteRow({ uid, site, otherNames }: { uid: string; site: Site; otherNames: string[] }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(site.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const problem = validateSiteName(name, otherNames);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await renameSite(uid, site.id, name);
      setEditing(false);
    } catch {
      setError("Could not rename the site. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <li className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{site.name}</span>
          {site.address && <span className="text-muted-foreground truncate text-sm">{site.address}</span>}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setName(site.name);
            setError(null);
            setEditing(true);
          }}
        >
          Rename
        </Button>
      </li>
    );
  }

  return (
    <li className="px-4 py-3">
      <form onSubmit={handleSave} className="flex flex-col gap-2" noValidate>
        <Field
          label={`Rename ${site.name}`}
          id={`rename-${site.id}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)} disabled={busy}>
            Cancel
          </Button>
        </div>
        <Alert>{error}</Alert>
      </form>
    </li>
  );
}
