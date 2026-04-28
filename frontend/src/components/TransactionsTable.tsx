import { useState } from "react";
import type { Action, AssetClass, Transaction } from "../types/api";
import { assetClassLabel, formatDate, formatINR, formatNumber, sourceShort } from "../utils/format";
import { IconAlert } from "./Icon";

interface Props {
  transactions: Transaction[];
}

/** Per-spec mapping context. Deposits use banking semantics (DEBIT/CREDIT) so
 * we surface a hint underneath the BUY/SELL badge — without it a row like
 * "Amazon UPI → SELL" reads as a bug. Equity and MF actions are already
 * self-explanatory. */
function actionHint(action: Action, assetClass: AssetClass): string | null {
  if (assetClass !== "DEPOSIT") return null;
  return action === "BUY" ? "Cash outflow" : "Cash inflow";
}

export default function TransactionsTable({ transactions }: Props) {
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");

  const filtered = transactions.filter((t) => {
    if (classFilter !== "ALL" && t.asset_class !== classFilter) return false;
    if (actionFilter !== "ALL" && t.action !== actionFilter) return false;
    if (sourceFilter !== "ALL" && t.source !== sourceFilter) return false;
    return true;
  });

  return (
    <div className="card">
      <h3>
        Unified Transaction History
        <span className="count">
          {filtered.length} of {transactions.length}
        </span>
      </h3>
      <div className="banner info" style={{ marginBottom: 14 }}>
        <IconAlert />
        <div>
          <strong>Action mapping.</strong> Equity &amp; MF transactions pass through the source's
          <code> BUY</code>/<code>SELL</code>. Deposit rows are mapped per spec — bank
          <code> DEBIT → BUY</code> (cash outflow / investment) and <code>CREDIT → SELL</code>
          (cash inflow / redemption). MF Central <code>trxnSign</code> <code>+</code> →
          <code> BUY</code>, <code>−</code> → <code>SELL</code>.
        </div>
      </div>
      <div className="filter-bar">
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="ALL">All asset classes</option>
          <option value="DEPOSIT">Deposits</option>
          <option value="EQUITY">Equities</option>
          <option value="MUTUAL_FUND">Mutual Funds</option>
        </select>
        <div className="pill-group">
          {[
            { v: "ALL", l: "Buy & Sell" },
            { v: "BUY", l: "Buy" },
            { v: "SELL", l: "Sell" },
          ].map((o) => (
            <button
              key={o.v}
              className={`pill ${actionFilter === o.v ? "active" : ""}`}
              onClick={() => setActionFilter(o.v)}
              type="button"
            >
              {o.l}
            </button>
          ))}
        </div>
        <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
          <option value="ALL">All sources</option>
          <option value="ACCOUNT_AGGREGATOR">Account Aggregator</option>
          <option value="MF_CENTRAL">MF Central</option>
        </select>
      </div>
      <div className="scroll-x scroll-y">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Asset</th>
              <th>Class</th>
              <th>Action</th>
              <th>Source</th>
              <th className="right">Units</th>
              <th className="right">Price</th>
              <th className="right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="empty">
                  No transactions match these filters.
                </td>
              </tr>
            )}
            {filtered.map((t, i) => (
              <tr key={`${t.source}-${t.external_id ?? i}-${i}`}>
                <td className="muted mono" style={{ fontSize: 12 }}>{formatDate(t.txn_date)}</td>
                <td>
                  <div style={{ fontWeight: 500 }}>{t.name}</div>
                  {t.description && (
                    <div className="faint" style={{ fontSize: 11, marginTop: 2 }}>
                      {t.description.length > 60 ? t.description.slice(0, 60) + "…" : t.description}
                    </div>
                  )}
                </td>
                <td>
                  <span className={`badge ${t.asset_class.toLowerCase()}`}>{assetClassLabel(t.asset_class)}</span>
                </td>
                <td>
                  <span className={`badge ${t.action.toLowerCase()}`}>{t.action}</span>
                  {(() => {
                    const hint = actionHint(t.action, t.asset_class);
                    return hint ? (
                      <div className="faint" style={{ fontSize: 10.5, marginTop: 3, fontStyle: "italic" }}>
                        {hint}
                      </div>
                    ) : null;
                  })()}
                </td>
                <td>
                  <span className={`badge ${sourceShort(t.source).toLowerCase()}`}>{sourceShort(t.source)}</span>
                </td>
                <td className="right">{t.units !== null ? formatNumber(t.units) : "—"}</td>
                <td className="right muted">{t.price !== null ? formatINR(t.price, true) : "—"}</td>
                <td className="right">
                  <strong>{formatINR(t.amount)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
