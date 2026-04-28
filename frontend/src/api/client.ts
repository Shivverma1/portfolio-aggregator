import type {
  CashflowSummary,
  DedupReport,
  Holding,
  OrderStats,
  PendingOrder,
  PortfolioSummary,
  Transaction,
} from "../types/api";

const BASE = (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ?? "";

async function getJSON<T>(path: string, params?: Record<string, string | undefined>): Promise<T> {
  const url = new URL(`${BASE}${path}`, window.location.origin);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v) url.searchParams.set(k, v);
    }
  }
  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText} on ${path}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  users: () => getJSON<string[]>("/api/portfolio/users"),
  summary: (email?: string) => getJSON<PortfolioSummary>("/api/portfolio/summary", { user_email: email }),
  cashflow: (email?: string) => getJSON<CashflowSummary>("/api/portfolio/cashflow", { user_email: email }),
  holdings: (email?: string, asset_class?: string) =>
    getJSON<Holding[]>("/api/holdings", { user_email: email, asset_class }),
  transactions: (params: { email?: string; asset_class?: string; source?: string; action?: string; limit?: number }) =>
    getJSON<Transaction[]>("/api/transactions", {
      user_email: params.email,
      asset_class: params.asset_class,
      source: params.source,
      action: params.action,
      limit: params.limit?.toString() ?? "1000",
    }),
  dedupReport: () => getJSON<DedupReport>("/api/dedup/report"),
  rawHoldings: () => getJSON<Holding[]>("/api/dedup/raw-holdings"),
  orders: (status?: string) => getJSON<PendingOrder[]>("/api/orders", { status }),
  orderStats: () => getJSON<OrderStats>("/api/orders/stats"),
};
