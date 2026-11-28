import { useState } from "react";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ActionButton, Async, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errMsg } from "@/lib/api";
import { groupByService } from "@/lib/format";
import { TRADES_KEY, useListParams, useTrades } from "@/lib/hooks";
import type { TradeRow } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_FEE = 500;

/** "12" → 12 when it's a whole number in range, else null. */
function parseFee(v: string) {
  const n = Number(v);
  return v.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= MAX_FEE ? n : null;
}

/** Write fees into the cached trade list (optimistic updates, rollback, bulk results). */
function patchFees(qc: QueryClient, match: (t: TradeRow) => boolean, fee: number) {
  qc.setQueryData<{ data: TradeRow[] }>(TRADES_KEY, (d) =>
    d && { data: d.data.map((t) => (match(t) ? { ...t, leadFeeCredits: fee } : t)) },
  );
}

export default function LeadFees() {
  const q = useTrades();
  const p = useListParams();
  const search = p.get("q");
  const needle = search.trim().toLowerCase();
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const toggle = (slug: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(slug)) next.add(slug);
      return next;
    });

  return (
    <>
      <PageHeader
        title="Lead fees"
        description="Credits charged per trade when a tradesperson is shortlisted. Changes apply to jobs posted afterwards; existing jobs keep the fee they were posted with."
      >
        <Input
          type="search"
          aria-label="Search trades or services"
          placeholder="Search trades or services"
          value={search}
          onChange={(e) => p.set({ q: e.target.value })}
          className="w-full bg-background sm:w-72"
        />
      </PageHeader>
      <Async q={q} isEmpty={(d) => d.length === 0} empty="No trades found.">
        {(all) => {
          const groups = groupByService(all)
            .map((g) => ({
              ...g,
              shown:
                !needle || g.name.toLowerCase().includes(needle)
                  ? g.trades
                  : g.trades.filter((t) => t.name.toLowerCase().includes(needle) || t.slug.includes(needle)),
            }))
            .filter((g) => g.shown.length);
          if (!groups.length) return <p className="text-sm text-muted-foreground">No trades or services match “{search}”.</p>;
          return (
            <div className="space-y-2">
              {groups.map((g) => (
                <ServiceGroup
                  key={g.slug}
                  slug={g.slug}
                  name={g.name}
                  trades={g.trades}
                  shown={g.shown}
                  expanded={!!needle || open.has(g.slug)}
                  onToggle={() => toggle(g.slug)}
                />
              ))}
            </div>
          );
        }}
      </Async>
    </>
  );
}

function ServiceGroup({
  slug,
  name,
  trades,
  shown,
  expanded,
  onToggle,
}: {
  slug: string;
  name: string;
  trades: TradeRow[];
  shown: TradeRow[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const qc = useQueryClient();
  const [bulk, setBulk] = useState("");
  const bulkFee = parseFee(bulk);
  const fees = trades.map((t) => t.leadFeeCredits);
  const min = Math.min(...fees);
  const max = Math.max(...fees);
  const setAll = useMutation({
    mutationFn: (fee: number) =>
      api<{ updated: number }>(`/admin/services/${slug}/lead-fee`, { method: "POST", body: { leadFeeCredits: fee } }),
    onSuccess: (r, fee) => {
      patchFees(qc, (t) => t.serviceSlug === slug, fee);
      qc.invalidateQueries({ queryKey: ["audit-log"] });
      toast.success(`${name}: ${r.updated} trades set to ${fee} credits`);
      setBulk("");
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  const panelId = `fees-${slug}`;

  return (
    <section className="rounded-lg border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-90")} />
          <span className="font-medium">{name}</span>
          <span className="text-xs text-muted-foreground">
            {shown.length === trades.length ? `${trades.length} trades` : `${shown.length} of ${trades.length} trades`} ·{" "}
            {min === max ? `${min} credits` : `${min}–${max} credits`}
          </span>
        </button>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={0}
            max={MAX_FEE}
            step={1}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            aria-label={`Fee for every trade in ${name}`}
            aria-invalid={bulk !== "" && bulkFee === null}
            placeholder="Fee"
            className="h-9 w-20"
          />
          <ActionButton
            label="Set all in this service"
            size="sm"
            variant="outline"
            disabled={bulkFee === null}
            title={`Set all ${trades.length} ${name} trades to ${bulkFee} credits?`}
            description="This overwrites every trade's current fee in this service. It applies to jobs posted afterwards; the previous fees are kept in the audit log."
            confirmLabel="Set fees"
            onConfirm={() => setAll.mutateAsync(bulkFee!)}
          />
        </div>
      </div>
      {expanded && (
        <ul id={panelId} className="divide-y border-t">
          {shown.map((t) => (
            <FeeRow key={t.slug} trade={t} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FeeRow({ trade }: { trade: TradeRow }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(String(trade.leadFeeCredits));
  // Reset the input when the saved fee changes elsewhere (bulk set, rollback).
  const [synced, setSynced] = useState(trade.leadFeeCredits);
  if (synced !== trade.leadFeeCredits) {
    setSynced(trade.leadFeeCredits);
    setValue(String(trade.leadFeeCredits));
  }
  const save = useMutation({
    mutationFn: (fee: number) => api<TradeRow>(`/admin/trades/${trade.slug}`, { method: "PATCH", body: { leadFeeCredits: fee } }),
    onMutate: async (fee) => {
      await qc.cancelQueries({ queryKey: TRADES_KEY });
      const prev = trade.leadFeeCredits;
      patchFees(qc, (t) => t.slug === trade.slug, fee);
      return prev;
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["audit-log"] });
      toast.success(`${r.name}: lead fee set to ${r.leadFeeCredits}`);
    },
    onError: (e, _fee, prev) => {
      if (prev !== undefined) patchFees(qc, (t) => t.slug === trade.slug, prev);
      toast.error(`${trade.name}: ${errMsg(e)}`);
    },
  });
  const fee = parseFee(value);
  const dirty = value !== String(trade.leadFeeCredits);
  const id = `fee-${trade.slug}`;

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 pl-9">
      <label htmlFor={id} className="min-w-0">
        <span className="text-sm font-medium">{trade.name}</span>
        <span className="ml-2 text-xs text-muted-foreground">{trade.slug}</span>
      </label>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (fee !== null && dirty) save.mutate(fee);
        }}
      >
        {dirty && fee === null && <span className="text-xs text-destructive">Whole number, 0–{MAX_FEE}</span>}
        <Input
          id={id}
          type="number"
          min={0}
          max={MAX_FEE}
          step={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={fee === null}
          className="h-9 w-20"
        />
        {save.isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Saving" />}
        {dirty && (
          <>
            <Button type="submit" size="sm" disabled={fee === null}>
              Save
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setValue(String(trade.leadFeeCredits))}>
              Cancel
            </Button>
          </>
        )}
      </form>
    </li>
  );
}
