import { ApiStatus } from "@/components/api-status";
import { ComingSoon } from "@/components/app-shell";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <ComingSoon title="Dashboard" ticket="A6">
        Scope 1 and Scope 2 totals for the reporting period, broken down by site and category.
      </ComingSoon>
      <ApiStatus />
    </div>
  );
}
