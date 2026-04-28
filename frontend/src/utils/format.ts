const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrFormatter2 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const numFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export const formatINR = (n: number, precise = false) =>
  precise ? inrFormatter2.format(n) : inrFormatter.format(n);

export const formatNumber = (n: number) => numFormatter.format(n);

export const formatPct = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;

export const assetClassLabel = (ac: string) =>
  ({ DEPOSIT: "Deposits", EQUITY: "Equities", MUTUAL_FUND: "Mutual Funds" })[ac] ?? ac;

export const sourceLabel = (s: string) =>
  ({ ACCOUNT_AGGREGATOR: "Account Aggregator", MF_CENTRAL: "MF Central", ORDER: "Order" })[s] ?? s;

export const sourceShort = (s: string) =>
  ({ ACCOUNT_AGGREGATOR: "AA", MF_CENTRAL: "MFC", ORDER: "ORD" })[s] ?? s;

export const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "2-digit" });
};
