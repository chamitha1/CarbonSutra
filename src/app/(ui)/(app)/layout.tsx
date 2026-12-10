import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";

/** Every page in this route group requires sign-in. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
