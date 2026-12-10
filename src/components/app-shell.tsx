"use client";
/**
 * Protected app shell: sends signed-out users to /sign-in, and gives signed-in users the
 * header (brand, email, sign-out) and navigation. A UI guard only; the API routes verify
 * the bearer token themselves. Signed-in users without a company are sent to /setup first.
 */
import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardCheck,
  FileChartColumn,
  FileText,
  LayoutDashboard,
  Leaf,
  LogOut,
  MessageSquareText,
  Settings,
  Table,
} from "lucide-react";
import { cn } from "cn";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { useCompany } from "@/components/company/use-company";
import { SETUP_PATH, setupRedirect } from "@/components/company/setup-gate";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/review", label: "Review", icon: ClipboardCheck },
  { href: "/ledger", label: "Ledger", icon: Table },
  { href: "/report", label: "Report", icon: FileChartColumn },
  { href: "/questionnaire", label: "Questionnaire", icon: MessageSquareText },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { status, user, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "signed-out") router.replace("/sign-in");
  }, [status, router]);

  if (status !== "signed-in") return <FullScreenMessage busy>Loading…</FullScreenMessage>;
  return (
    <SetupGate pathname={pathname}>
      <ShellChrome
        email={user.email}
        pathname={pathname}
        onSignOut={() => void signOut()}
        hideNav={pathname === SETUP_PATH}
      >
        {children}
      </ShellChrome>
    </SetupGate>
  );
}

function FullScreenMessage({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <div
      className="text-muted-foreground flex min-h-screen items-center justify-center px-6 text-center text-sm"
      aria-busy={busy}
    >
      {children}
    </div>
  );
}

/** Sends users without a company to /setup, and returning users away from it. */
function SetupGate({ pathname, children }: { pathname: string; children: ReactNode }) {
  const company = useCompany();
  const router = useRouter();
  const target = company.status === "ready" ? setupRedirect(pathname, company.data !== null) : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (company.status === "error") {
    return (
      <FullScreenMessage>Could not load your company. Check your connection and refresh.</FullScreenMessage>
    );
  }
  if (company.status === "loading" || target) return <FullScreenMessage busy>Loading…</FullScreenMessage>;
  return children;
}

function ShellChrome({
  email,
  pathname,
  onSignOut,
  hideNav,
  children,
}: {
  email: string | null;
  pathname: string;
  onSignOut: () => void;
  hideNav: boolean;
  children: ReactNode;
}) {
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b print:hidden">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <Leaf className="size-5 text-green-600" aria-hidden />
            CarbonSutra
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            <span className="text-muted-foreground hidden truncate text-sm sm:inline">{email}</span>
            <Button variant="outline" size="sm" onClick={onSignOut}>
              <LogOut aria-hidden />
              Sign out
            </Button>
          </div>
        </div>
        {!hideNav && (
          <nav aria-label="Main" className="mx-auto max-w-6xl overflow-x-auto px-4">
            <ul className="flex gap-1 pb-2">
              {NAV.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
                      isActive(href)
                        ? "bg-muted text-foreground font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}

/** Placeholder body for pages a later ticket fills in. */
export function ComingSoon({
  title,
  ticket,
  children,
}: {
  title: string;
  ticket: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground max-w-2xl">{children}</p>
      <p className="text-muted-foreground text-xs">Coming in {ticket}.</p>
    </section>
  );
}
