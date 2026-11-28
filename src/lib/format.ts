const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

export const fmtDate = (d?: string | null) => (d ? dateFmt.format(new Date(d)) : "—");
export const fmtDateTime = (d?: string | null) => (d ? dateTimeFmt.format(new Date(d)) : "—");
export const fmtPence = (p: number) => gbp.format(p / 100);

/** "INFO_REQUESTED" / "kitchen-fitting" → "Info requested" / "Kitchen fitting" */
export function humanize(s?: string | null) {
  if (!s) return "—";
  const t = s.replace(/[_-]+/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const isEmptyPage = (d: { data: unknown[] }) => d.data.length === 0;

const ACTION_LABELS: Record<string, string> = {
  "trade.lead_fee": "Trade lead fee changed",
  "service.lead_fee_bulk": "Lead fee set for every trade in a service",
};

/** "trade.lead_fee" → "Trade lead fee changed"; unknown actions are humanized. */
export const actionLabel = (a: string) => ACTION_LABELS[a] ?? humanize(a.replace(".", " "));

/** Group trades by service, keeping the server's service → trade order. */
export function groupByService<T extends { serviceSlug: string; serviceName: string }>(trades: T[]) {
  const groups = new Map<string, { slug: string; name: string; trades: T[] }>();
  for (const t of trades) {
    const g = groups.get(t.serviceSlug) ?? { slug: t.serviceSlug, name: t.serviceName, trades: [] };
    g.trades.push(t);
    groups.set(t.serviceSlug, g);
  }
  return [...groups.values()];
}
