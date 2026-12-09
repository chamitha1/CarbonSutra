import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <h1 className="text-4xl font-semibold tracking-tight">CarbonSutra</h1>
      <p className="text-muted-foreground text-lg">
        Document-first Scope 1 &amp; 2 carbon accounting for Sri Lankan companies. Upload your CEB/LECO bills
        and fuel receipts; every tonne links back to its source document and a cited emission factor.
      </p>
      <p className="text-sm">
        Foundation deployed. Deploy check:{" "}
        <a className="underline" href="/api/health">
          /api/health
        </a>
      </p>
      <div>
        <Button disabled>Sign in with Google (coming in A1)</Button>
      </div>
    </main>
  );
}
