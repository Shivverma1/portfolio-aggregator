export type AssetClass = "DEPOSIT" | "EQUITY" | "MUTUAL_FUND";
export type Action = "BUY" | "SELL";
export type Source = "ORDER" | "MF_CENTRAL" | "ACCOUNT_AGGREGATOR";

export interface Holding {
  user_email: string;
  asset_class: AssetClass;
  source: Source;
  isin: string | null;
  folio: string | null;
  masked_account: string | null;
  name: string;
  units: number | null;
  nav_or_price: number | null;
  cost_value: number | null;
  current_value: number;
  extra: Record<string, unknown>;
}

export interface Transaction {
  user_email: string;
  asset_class: AssetClass;
  source: Source;
  action: Action;
  isin: string | null;
  folio: string | null;
  masked_account: string | null;
  name: string;
  txn_date: string;
  amount: number;
  units: number | null;
  price: number | null;
  external_id: string | null;
  description: string | null;
  extra: Record<string, unknown>;
}

export interface AssetClassSummary {
  asset_class: AssetClass;
  holding_count: number;
  total_value: number;
  total_cost: number;
  unrealised_pnl: number;
  pnl_pct: number | null;
}

export interface PortfolioSummary {
  user_email: string | null;
  net_worth: number;
  total_invested: number;
  unrealised_pnl: number;
  pnl_pct: number | null;
  holding_count: number;
  transaction_count: number;
  by_asset_class: AssetClassSummary[];
}

export interface DedupReportEntry {
  user_email: string;
  dedup_key: string;
  asset_name: string;
  isin: string | null;
  folio: string | null;
  kept_source: Source;
  dropped_source: Source;
  kept_value: number;
  dropped_value: number;
}

export interface DedupReport {
  holdings_kept: number;
  holdings_dropped: number;
  transactions_kept: number;
  transactions_dropped: number;
  holding_overlaps: DedupReportEntry[];
  transaction_overlaps: DedupReportEntry[];
}

export interface PendingOrder {
  order_id: string;
  investor_ucc: string | null;
  scheme_name: string;
  folio: string | null;
  amount: number;
  is_units: boolean;
  units: number | null;
  status: string;
  order_action: string;
  placed_at: string | null;
  settlement_date: string | null;
  payment_mode: string | null;
  holding_nature: string | null;
}

export interface OrderStats {
  total: number;
  by_status: Record<string, number>;
  by_action: Record<string, number>;
  pending_amount: number;
}

export type CashflowSummary = Record<string, { buy: number; sell: number; net: number }>;
