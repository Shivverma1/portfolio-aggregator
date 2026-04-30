import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api/client";
import StatTile from "./components/StatTile";
import AllocationChart from "./components/AllocationChart";
import CashflowChart from "./components/CashflowChart";
import HoldingsTable from "./components/HoldingsTable";
import TransactionsTable from "./components/TransactionsTable";
import DedupReportPanel from "./components/DedupReport";
import OrdersTable from "./components/OrdersTable";
import {
  IconBank,
  IconChart,
  IconClock,
  IconCoins,
  IconLayers,
  IconLogo,
  IconShield,
  IconTrendDown,
  IconTrendUp,
  IconUser,
  IconWallet,
} from "./components/Icon";
import { assetClassLabel, formatINR, formatPct } from "./utils/format";

type Tab = "overview" | "holdings" | "transactions" | "dedup" | "orders";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <IconChart size={14} /> },
  { id: "holdings", label: "Holdings", icon: <IconLayers size={14} /> },
  { id: "transactions", label: "Transactions", icon: <IconCoins size={14} /> },
  { id: "dedup", label: "Dedup Proof", icon: <IconShield size={14} /> },
  { id: "orders", label: "Order Pipeline", icon: <IconClock size={14} /> },
];

const ALLOCATION_COLOURS: Record<string, string> = {
  DEPOSIT: "#60a5fa",
  EQUITY: "#fbbf24",
  MUTUAL_FUND: "#34d399",
};

export default function App() {
  const [tab, setTab] = useState<Tab>("overview");
  // null  = not yet initialised (waiting for the users list)
  // ""    = user explicitly picked "All users (aggregated)"
  // other = a specific user email
  const [email, setEmail] = useState<string | null>(null);

  const usersQ = useQuery({ queryKey: ["users"], queryFn: api.users });

  // Default the picker to the first user *once*, on first load. After that the
  // user is in control — distinguishing null (uninitialised) from "" (the
  // explicit "All users" choice) prevents this effect from snapping the
  // selection back every time someone picks the aggregated view.
  useEffect(() => {
    if (email === null && usersQ.data && usersQ.data.length > 0) {
      setEmail(usersQ.data[0]);
    }
  }, [usersQ.data, email]);
  const summaryQ = useQuery({
    queryKey: ["summary", email],
    queryFn: () => api.summary(email || undefined),
  });
  const cashflowQ = useQuery({
    queryKey: ["cashflow", email],
    queryFn: () => api.cashflow(email || undefined),
  });
  const holdingsQ = useQuery({
    queryKey: ["holdings", email],
    queryFn: () => api.holdings(email || undefined),
  });
  const transactionsQ = useQuery({
    queryKey: ["transactions", email],
    queryFn: () => api.transactions({ email: email || undefined, limit: 1000 }),
  });
  const dedupQ = useQuery({ queryKey: ["dedup"], queryFn: api.dedupReport });
  const ordersQ = useQuery({ queryKey: ["orders"], queryFn: () => api.orders() });
  const orderStatsQ = useQuery({ queryKey: ["orderStats"], queryFn: api.orderStats });

  const summary = summaryQ.data;
  const totalAlloc = summary?.by_asset_class.reduce((s, ac) => s + ac.total_value, 0) ?? 0;

  return (
    <div className="app-shell">
      {/* Header */}
      <div className="header">
        <div className="brand">
          <div className="brand-mark">
            <IconLogo />
          </div>
          <div>
            <h1>
              <span className="accent-word">Portfolio</span> Aggregator
            </h1>
            <div className="sub">Order · MF Central · Account Aggregator — unified &amp; deduplicated</div>
          </div>
        </div>
        <div className="user-picker">
          <IconUser />
          <label htmlFor="user">User</label>
          <select id="user" value={email ?? ""} onChange={(e) => setEmail(e.target.value)}>
            <option value="">All users (aggregated)</option>
            {(usersQ.data ?? []).map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${tab === t.id ? "active" : ""}`}
            onClick={() => setTab(t.id)}
            type="button"
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="grid fade-in" style={{ gap: 16 }}>
          {/* Hero net worth card */}
          {summary && (
            <div className="card hero">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: 4,
                }}
              >
                <div className="hero-label">Net Worth · Deduplicated</div>
                <div className="live-pill">Live</div>
              </div>
              <div className="hero-row">
                <div>
                  <div className="hero-value">{formatINR(summary.net_worth)}</div>
                  <div className="hero-meta">
                    {summary.total_invested > 0 && (
                      <>
                        <div className="hero-meta-item">
                          <div className="k">Invested</div>
                          <div className="v">{formatINR(summary.total_invested)}</div>
                        </div>
                        <div className="hero-meta-item">
                          <div className="k">Unrealised P&amp;L</div>
                          <div className={`v ${summary.unrealised_pnl >= 0 ? "positive" : "negative"}`}>
                            {formatINR(summary.unrealised_pnl)}{" "}
                            {summary.pnl_pct !== null && (
                              <span style={{ fontSize: 13, fontWeight: 500 }}>({formatPct(summary.pnl_pct)})</span>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                    <div className="hero-meta-item">
                      <div className="k">Holdings · Txns</div>
                      <div className="v">
                        {summary.holding_count} <span className="muted">·</span> {summary.transaction_count}
                      </div>
                    </div>
                    <div className="hero-meta-item">
                      <div className="k">Scope</div>
                      <div className="v" style={{ fontSize: 14 }}>
                        {email ? email : "All users"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Allocation bar */}
              {totalAlloc > 0 && (
                <>
                  <div className="alloc-bar">
                    {summary.by_asset_class
                      .filter((ac) => ac.total_value > 0)
                      .map((ac) => {
                        const pct = (ac.total_value / totalAlloc) * 100;
                        return (
                          <span
                            key={ac.asset_class}
                            style={{
                              width: `${pct}%`,
                              background: `linear-gradient(180deg, ${ALLOCATION_COLOURS[ac.asset_class]}, ${ALLOCATION_COLOURS[ac.asset_class]}aa)`,
                            }}
                            title={`${assetClassLabel(ac.asset_class)} · ${formatINR(ac.total_value)} · ${pct.toFixed(1)}%`}
                          />
                        );
                      })}
                  </div>
                  <div className="alloc-legend">
                    {summary.by_asset_class
                      .filter((ac) => ac.total_value > 0)
                      .map((ac) => {
                        const pct = (ac.total_value / totalAlloc) * 100;
                        return (
                          <div className="alloc-legend-item" key={ac.asset_class}>
                            <span
                              className="dot"
                              style={{ background: ALLOCATION_COLOURS[ac.asset_class] }}
                            />
                            {assetClassLabel(ac.asset_class)}
                            <span style={{ color: "var(--text)", fontWeight: 600 }}>{pct.toFixed(1)}%</span>
                          </div>
                        );
                      })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Stat tiles */}
          {summary && (
            <div className="grid grid-4">
              <StatTile
                variant="info"
                icon={<IconBank />}
                label="Deposits"
                value={formatINR(
                  summary.by_asset_class.find((a) => a.asset_class === "DEPOSIT")?.total_value ?? 0
                )}
                hint={`${summary.by_asset_class.find((a) => a.asset_class === "DEPOSIT")?.holding_count ?? 0} accounts`}
              />
              <StatTile
                variant="warn"
                icon={<IconChart />}
                label="Equities"
                value={formatINR(
                  summary.by_asset_class.find((a) => a.asset_class === "EQUITY")?.total_value ?? 0
                )}
                hint={`${summary.by_asset_class.find((a) => a.asset_class === "EQUITY")?.holding_count ?? 0} positions`}
              />
              <StatTile
                variant="good"
                icon={<IconLayers />}
                label="Mutual Funds"
                value={formatINR(
                  summary.by_asset_class.find((a) => a.asset_class === "MUTUAL_FUND")?.total_value ?? 0
                )}
                hint={`${summary.by_asset_class.find((a) => a.asset_class === "MUTUAL_FUND")?.holding_count ?? 0} schemes`}
              />
              <StatTile
                variant="accent"
                icon={summary.unrealised_pnl >= 0 ? <IconTrendUp /> : <IconTrendDown />}
                label="Unrealised P&L"
                value={summary.total_invested > 0 ? formatINR(summary.unrealised_pnl) : "—"}
                delta={summary.pnl_pct !== null ? formatPct(summary.pnl_pct) : ""}
                deltaClass={summary.unrealised_pnl >= 0 ? "positive" : "negative"}
              />
            </div>
          )}

          {/* Charts */}
          {summary && (
            <div className="grid grid-2">
              <AllocationChart data={summary.by_asset_class} />
              {cashflowQ.data && <CashflowChart data={cashflowQ.data} />}
            </div>
          )}

          {/* Asset class breakdown table */}
          {summary && (
            <div className="card">
              <h3>
                Asset Class Breakdown
                <span className="count">{summary.by_asset_class.length} classes</span>
              </h3>
              <div className="scroll-x">
                <table>
                  <thead>
                    <tr>
                      <th>Class</th>
                      <th className="right">Holdings</th>
                      <th className="right">Cost</th>
                      <th className="right">Current Value</th>
                      <th className="right">Unrealised P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.by_asset_class.map((ac) => (
                      <tr key={ac.asset_class}>
                        <td>
                          <span className={`badge ${ac.asset_class.toLowerCase()}`}>
                            {assetClassLabel(ac.asset_class)}
                          </span>
                        </td>
                        <td className="right">{ac.holding_count}</td>
                        <td className="right muted">{ac.total_cost > 0 ? formatINR(ac.total_cost) : "—"}</td>
                        <td className="right">
                          <strong>{formatINR(ac.total_value)}</strong>
                        </td>
                        <td
                          className={`right ${
                            ac.unrealised_pnl > 0
                              ? "delta positive"
                              : ac.unrealised_pnl < 0
                              ? "delta negative"
                              : ""
                          }`}
                        >
                          {ac.total_cost > 0
                            ? `${formatINR(ac.unrealised_pnl)} (${formatPct(ac.pnl_pct)})`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {summaryQ.isLoading && (
            <div className="card">
              <div className="skel" style={{ height: 24, width: 160, marginBottom: 12 }} />
              <div className="skel" style={{ height: 56, width: 320, marginBottom: 16 }} />
              <div className="skel" style={{ height: 8, width: "100%" }} />
            </div>
          )}
          {summaryQ.isError && (
            <div className="card empty">
              <IconWallet size={28} />
              <div style={{ marginTop: 8 }}>
                Failed to load portfolio. Make sure the backend is running on <code>:8000</code>.
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "holdings" && (
        <div className="fade-in">
          {holdingsQ.data && <HoldingsTable holdings={holdingsQ.data} />}
        </div>
      )}
      {tab === "transactions" && (
        <div className="fade-in">
          {transactionsQ.data && <TransactionsTable transactions={transactionsQ.data} />}
        </div>
      )}
      {tab === "dedup" && (
        <div className="fade-in">{dedupQ.data && <DedupReportPanel report={dedupQ.data} />}</div>
      )}
      {tab === "orders" && (
        <div className="fade-in">
          {ordersQ.data && <OrdersTable orders={ordersQ.data} stats={orderStatsQ.data} />}
        </div>
      )}
    </div>
  );
}
