import { useState } from "react";
import type { Holding } from "../types/api";
import { assetClassLabel, formatINR, formatNumber, sourceShort } from "../utils/format";

interface Props {
  holdings: Holding[];
}

const ASSET_CLASS_FILTERS = ["ALL", "DEPOSIT", "EQUITY", "MUTUAL_FUND"] as const;

export default function HoldingsTable({ holdings }: Props) {
  const [filter, setFilter] = useState<(typeof ASSET_CLASS_FILTERS)[number]>("ALL");
  const filtered = filter === "ALL" ? holdings : holdings.filter((h) => h.asset_class === filter);

  return (
    <div className="card">
      <h3>
        Deduplicated Holdings
        <span className="count">{filtered.length} of {holdings.length}</span>
      </h3>
      <div className="filter-bar">
        <div className="pill-group">
          {ASSET_CLASS_FILTERS.map((f) => (
            <button
              key={f}
              className={`pill ${filter === f ? "active" : ""}`}
              onClick={() => setFilter(f)}
              type="button"
            >
              {f === "ALL" ? "All" : assetClassLabel(f)}
            </button>
          ))}
        </div>
      </div>
      <div className="scroll-x scroll-y">
        <table>
          <thead>
            <tr>
              <th>Asset</th>
              <th>Class</th>
              <th>Source</th>
              <th>ISIN / Account</th>
              <th className="right">Units</th>
              <th className="right">NAV / LTP</th>
              <th className="right">Cost</th>
              <th className="right">Current Value</th>
              <th className="right">P&amp;L</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="empty">
                  No holdings match this filter.
                </td>
              </tr>
            )}
            {filtered.map((h, i) => {
              const cost = h.cost_value ?? 0;
              const pnl = cost > 0 ? h.current_value - cost : 0;
              const pnlPct = cost > 0 ? (pnl / cost) * 100 : null;
              return (
                <tr key={`${h.user_email}-${h.isin ?? h.masked_account ?? h.name}-${i}`}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{h.name}</div>
                    <div className="faint" style={{ fontSize: 11, marginTop: 2 }}>
                      {h.user_email}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${h.asset_class.toLowerCase()}`}>{assetClassLabel(h.asset_class)}</span>
                  </td>
                  <td>
                    <span className={`badge ${sourceShort(h.source).toLowerCase()}`}>{sourceShort(h.source)}</span>
                  </td>
                  <td className="muted mono" style={{ fontSize: 12 }}>
                    {h.isin ?? h.masked_account ?? "—"}
                  </td>
                  <td className="right">{h.units !== null ? formatNumber(h.units) : "—"}</td>
                  <td className="right muted">{h.nav_or_price !== null ? formatINR(h.nav_or_price, true) : "—"}</td>
                  <td className="right muted">{cost > 0 ? formatINR(cost) : "—"}</td>
                  <td className="right">
                    <strong>{formatINR(h.current_value)}</strong>
                  </td>
                  <td className={`right ${pnl > 0 ? "delta positive" : pnl < 0 ? "delta negative" : ""}`}>
                    {cost > 0 ? (
                      <>
                        {formatINR(pnl)}
                        {pnlPct !== null && (
                          <div style={{ fontSize: 11, opacity: 0.8 }}>{pnlPct.toFixed(1)}%</div>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
