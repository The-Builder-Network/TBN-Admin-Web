import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Async, PageHeader } from "@/components/shared";
import { api } from "@/lib/api";
import { fmtPence } from "@/lib/format";
import type { JobsByService, Stats } from "@/lib/types";
import { cn } from "@/lib/utils";

function JobsByServiceCard() {
  const q = useQuery({ queryKey: ["stats", "jobs-by-service"], queryFn: () => api<JobsByService>("/admin/stats/jobs-by-service") });
  return (
    <section aria-labelledby="jobs-by-service" className="mt-6 rounded-lg border bg-card p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="jobs-by-service" className="text-base font-semibold">
          Jobs by service
        </h2>
        {q.data && q.data.total > 0 && <p className="text-sm text-muted-foreground">{q.data.total} jobs in total</p>}
      </div>
      <Async q={q} isEmpty={(d) => d.total === 0} empty="No jobs have been posted yet.">
        {(d) => {
          const rows = [...d.services, ...(d.other.count > 0 ? [{ slug: "", name: `Other (${d.other.services} services)`, ...d.other }] : [])];
          const max = Math.max(...rows.map((r) => r.count));
          return (
            <ol className="space-y-3">
              {rows.map((r) => {
                const label = (
                  <>
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{r.name}</span>
                      <span className="shrink-0 tabular-nums">
                        {r.count}
                        <span className="ml-2 text-xs text-muted-foreground">· {r.last30Days} in the last 30 days</span>
                      </span>
                    </span>
                    <span className="mt-1.5 block h-2 rounded-full bg-muted" aria-hidden>
                      <span
                        className={cn("block h-2 rounded-full", r.slug ? "bg-primary" : "bg-muted-foreground/40")}
                        style={{ width: `${Math.max((r.count / max) * 100, 2)}%` }}
                      />
                    </span>
                  </>
                );
                return (
                  <li key={r.slug || "other"}>
                    {r.slug ? (
                      <Link to={`/jobs?service=${r.slug}`} className="block rounded-sm hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {label}
                      </Link>
                    ) : (
                      label
                    )}
                  </li>
                );
              })}
            </ol>
          );
        }}
      </Async>
    </section>
  );
}

export default function Dashboard() {
  const q = useQuery({ queryKey: ["stats"], queryFn: () => api<Stats>("/admin/stats") });

  return (
    <>
      <PageHeader title="Dashboard" description="What needs attention today." />
      <Async q={q}>
        {(s) => {
          const cards: { label: string; value: string | number; to?: string; urgent?: boolean }[] = [
            { label: "Pending verifications", value: s.pendingVerifications, to: "/verifications", urgent: s.pendingVerifications > 0 },
            { label: "Info requested", value: s.infoRequested, to: "/verifications?status=INFO_REQUESTED" },
            { label: "Pending credit requests", value: s.pendingCreditRequests, to: "/credit-requests", urgent: s.pendingCreditRequests > 0 },
            { label: "Approved trades", value: s.approvedTrades, to: "/verifications?status=APPROVED" },
            { label: "Tradespeople", value: s.tradespeople, to: "/users?role=TRADESPERSON" },
            { label: "Homeowners", value: s.homeowners, to: "/users?role=HOMEOWNER" },
            { label: "Active jobs", value: s.activeJobs, to: "/jobs?status=ACTIVE" },
            { label: "Total jobs", value: s.totalJobs, to: "/jobs" },
            { label: "Revenue (completed payments)", value: fmtPence(s.revenuePence) },
          ];
          return (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {cards.map((c) => {
                const body = (
                  <>
                    <p className="text-sm text-muted-foreground">{c.label}</p>
                    <p className={cn("mt-2 text-3xl font-semibold tabular-nums", c.urgent && "text-primary")}>{c.value}</p>
                    {c.to && <ArrowRight className="absolute right-4 top-4 h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />}
                  </>
                );
                const cls = cn("group relative block rounded-lg border bg-card p-5 shadow-card", c.urgent && "border-primary/40");
                return c.to ? (
                  <Link
                    key={c.label}
                    to={c.to}
                    className={cn(cls, "transition-shadow hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
                  >
                    {body}
                  </Link>
                ) : (
                  <div key={c.label} className={cls}>
                    {body}
                  </div>
                );
              })}
            </div>
          );
        }}
      </Async>
      <JobsByServiceCard />
    </>
  );
}
