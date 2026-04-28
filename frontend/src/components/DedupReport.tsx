import { useMemo, useState } from "react";
import type { DedupReport, DedupReportEntry } from "../types/api";
import { formatINR, sourceLabel } from "../utils/format";
import { IconAlert, IconCheck, IconLayers, IconUser, IconX } from "./Icon";

interface Props {
  report: DedupReport;
}

interface IsinGroup {
  isin: string;
  name: string;
  affected_users: string[];
  total_kept_value: number;
  total_dropped_value: number;
  kept_source: string;
  dropped_source: string;
}

/** Each (user, ISIN) pair is an independent dedup decision. To make that
 * obvious to a reviewer, we also show a per-ISIN rollup that surfaces
 * "this fund was found in both sources for N distinct users". */
function groupByIsin(entries: DedupReportEntry[]): IsinGroup[] {
  const map = new Map<string, IsinGroup>();
  for (const e of entries) {
    const key = e.isin ?? e.dedup_key;
    let g = map.get(key);
    if (!g) {
      g = {
        isin: e.isin ?? "—",
        name: e.asset_name,
        affected_users: [],
        total_kept_value: 0,
        total_dropped_value: 0,
        kept_source: e.kept_source,
        dropped_source: e.dropped_source,
      };
      map.set(key, g);
    }
    if (!g.affected_users.includes(e.user_email)) g.affected_users.push(e.user_email);
    g.total_kept_value += e.kept_value;
    g.total_dropped_value += e.dropped_value;
  }
  return Array.from(map.values()).sort((a, b) => b.affected_users.length - a.affected_users.length);
}

export default function DedupReportPanel({ report }: Props) {
  const totalRaw = report.holdings_kept + report.holdings_dropped;
  const totalRawTx = report.transactions_kept + report.transactions_dropped;

  const [filterUser, setFilterUser] = useState<string>("");
  const allUsers = useMemo(() => {
    const u = new Set<string>();
    for (const e of report.holding_overlaps) u.add(e.user_email);
    for (const e of report.transaction_overlaps) u.add(e.user_email);
    return Array.from(u).sort();
  }, [report]);

  const holdingOverlaps = filterUser
    ? report.holding_overlaps.filter((e) => e.user_email === filterUser)
    : report.holding_overlaps;
  const txOverlaps = filterUser
    ? report.transaction_overlaps.filter((e) => e.user_email === filterUser)
    : report.transaction_overlaps;

  const holdingGroups = useMemo(() => groupByIsin(report.holding_overlaps), [report]);

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="banner">
        <IconAlert />
        <div>
          <strong>Dedup is per-user.</strong> A fund held by 7 different users that exists in both AA and MF
          Central produces 7 independent dedup decisions — not one. Each row below is keyed by{" "}
          <code>(user, ISIN)</code>. The rollup above the row-level evidence groups the same ISIN across users,
          so you can see at a glance that the same fund is being merged for every user who holds it.
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card stat info">
          <div className="stat-icon">
            <IconLayers />
          </div>
          <div className="label">Holdings · before</div>
          <div className="value">{totalRaw}</div>
          <div className="delta muted">union of AA and MFC</div>
        </div>
        <div className="card stat good">
          <div className="stat-icon">
            <IconCheck />
          </div>
          <div className="label">Holdings · after dedup</div>
          <div className="value">{report.holdings_kept}</div>
          <div className="delta positive">
            −{report.holdings_dropped} duplicate{report.holdings_dropped === 1 ? "" : "s"}
          </div>
        </div>
        <div className="card stat info">
          <div className="stat-icon">
            <IconLayers />
          </div>
          <div className="label">Transactions · before</div>
          <div className="value">{totalRawTx}</div>
          <div className="delta muted">union of AA and MFC</div>
        </div>
        <div className="card stat good">
          <div className="stat-icon">
            <IconCheck />
          </div>
          <div className="label">Transactions · after dedup</div>
          <div className="value">{report.transactions_kept}</div>
          <div className="delta positive">
            −{report.transactions_dropped} duplicate{report.transactions_dropped === 1 ? "" : "s"}
          </div>
        </div>
      </div>

      {/* Per-ISIN rollup — this is the "grouped" view that makes the per-user repetition obvious */}
      <div className="card">
        <h3>
          Overlap rollup · grouped by ISIN
          <span className="count">{holdingGroups.length} fund{holdingGroups.length === 1 ? "" : "s"}</span>
        </h3>
        {holdingGroups.length === 0 ? (
          <div className="empty">No holding overlaps detected.</div>
        ) : (
          <div className="scroll-x">
            <table>
              <thead>
                <tr>
                  <th>Fund</th>
                  <th>ISIN</th>
                  <th>Found in both</th>
                  <th className="right">Affected users</th>
                  <th className="right">Σ kept (AA)</th>
                  <th className="right">Σ dropped (MFC)</th>
                </tr>
              </thead>
              <tbody>
                {holdingGroups.map((g) => (
                  <tr key={g.isin}>
                    <td style={{ fontWeight: 500 }}>{g.name}</td>
                    <td className="muted mono" style={{ fontSize: 12 }}>
                      {g.isin}
                    </td>
                    <td>
                      <span className="badge aa">{sourceLabel(g.kept_source)}</span>{" "}
                      <span className="muted" style={{ fontSize: 11 }}>vs</span>{" "}
                      <span className="badge mfc">{sourceLabel(g.dropped_source)}</span>
                    </td>
                    <td className="right">
                      <strong>{g.affected_users.length}</strong>{" "}
                      <span className="muted" style={{ fontSize: 11 }}>
                        / {allUsers.length}
                      </span>
                    </td>
                    <td className="right">
                      <strong>{formatINR(g.total_kept_value)}</strong>
                    </td>
                    <td className="right muted">{formatINR(g.total_dropped_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Filter */}
      <div className="filter-bar" style={{ marginBottom: 0 }}>
        <span className="muted" style={{ fontSize: 12, fontWeight: 500 }}>
          Per-row evidence:
        </span>
        <select value={filterUser} onChange={(e) => setFilterUser(e.target.value)}>
          <option value="">All users ({allUsers.length})</option>
          {allUsers.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>

      {/* Holding overlaps row evidence */}
      <div className="card">
        <h3>
          Holding overlaps · row-by-row
          <span className="count">
            {holdingOverlaps.length} of {report.holding_overlaps.length}
          </span>
        </h3>
        {holdingOverlaps.length === 0 ? (
          <div className="empty">No overlaps for this filter.</div>
        ) : (
          <div className="scroll-y">
            {holdingOverlaps.map((e, i) => (
              <div className="proof-pair" key={`${e.user_email}-${e.dedup_key}-${i}`}>
                <div className="proof-side kept">
                  <h4>
                    <IconCheck size={12} /> Kept · {sourceLabel(e.kept_source)}
                  </h4>
                  <div className="proof-asset">{e.asset_name}</div>
                  <div className="kv">
                    <span className="k">User</span>
                    <span className="v" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <IconUser size={12} /> {e.user_email}
                    </span>
                    <span className="k">ISIN</span>
                    <span className="v mono">{e.isin ?? "—"}</span>
                    <span className="k">Folio</span>
                    <span className="v mono">{e.folio ?? "—"}</span>
                    <span className="k">Value</span>
                    <span className="v">
                      <strong>{formatINR(e.kept_value)}</strong>
                    </span>
                  </div>
                </div>
                <div className="proof-side dropped">
                  <h4>
                    <IconX size={12} /> Dropped · {sourceLabel(e.dropped_source)}
                  </h4>
                  <div className="proof-asset">{e.asset_name}</div>
                  <div className="kv">
                    <span className="k">User</span>
                    <span className="v" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <IconUser size={12} /> {e.user_email}
                    </span>
                    <span className="k">ISIN</span>
                    <span className="v mono">{e.isin ?? "—"}</span>
                    <span className="k">Folio</span>
                    <span className="v mono">{e.folio ?? "—"}</span>
                    <span className="k">Value</span>
                    <span className="v">{formatINR(e.dropped_value)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transaction overlaps */}
      <div className="card">
        <h3>
          Transaction overlaps
          <span className="count">
            {txOverlaps.length} of {report.transaction_overlaps.length}
          </span>
        </h3>
        {txOverlaps.length === 0 ? (
          <div className="empty">No transaction overlaps for this filter.</div>
        ) : (
          <div className="scroll-x scroll-y">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Asset</th>
                  <th>ISIN</th>
                  <th>Kept · source &amp; amount</th>
                  <th>Dropped · source &amp; amount</th>
                  <th>Dedup key</th>
                </tr>
              </thead>
              <tbody>
                {txOverlaps.map((e, i) => (
                  <tr key={`${e.user_email}-${e.dedup_key}-${i}`}>
                    <td className="muted" style={{ fontSize: 12 }}>{e.user_email}</td>
                    <td>{e.asset_name}</td>
                    <td className="muted mono" style={{ fontSize: 12 }}>{e.isin ?? "—"}</td>
                    <td>
                      <span className="badge aa">{sourceLabel(e.kept_source)}</span>{" "}
                      <strong>{formatINR(e.kept_value)}</strong>
                    </td>
                    <td className="muted">
                      <span className="badge mfc">{sourceLabel(e.dropped_source)}</span> {formatINR(e.dropped_value)}
                    </td>
                    <td className="muted mono" style={{ fontSize: 11 }}>
                      {e.dedup_key}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
