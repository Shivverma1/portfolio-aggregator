import type { OrderStats, PendingOrder } from "../types/api";
import { formatDate, formatINR } from "../utils/format";

interface Props {
  orders: PendingOrder[];
  stats?: OrderStats;
}

export default function OrdersTable({ orders, stats }: Props) {
  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="banner">
        Orders represent the broker pipeline. Mostly <code>payment_pending</code> SIPs that have not yet been allotted,
        so they are <strong>excluded from net worth</strong> and shown here as a separate stream.
      </div>
      {stats && (
        <div className="grid grid-3">
          <div className="card stat">
            <div className="label">Total orders</div>
            <div className="value">{stats.total}</div>
          </div>
          <div className="card stat">
            <div className="label">Pending payment value</div>
            <div className="value">{formatINR(stats.pending_amount)}</div>
            <div className="delta muted">amount in flight</div>
          </div>
          <div className="card stat">
            <div className="label">Status mix</div>
            <div className="value" style={{ fontSize: 14, fontWeight: 500 }}>
              {Object.entries(stats.by_status).map(([k, v]) => (
                <div key={k}>
                  <span className="muted">{k}</span> · {v}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <h3>Pending Orders ({orders.length})</h3>
        <div className="scroll-x scroll-y">
          <table>
            <thead>
              <tr>
                <th>Placed at</th>
                <th>Scheme</th>
                <th>UCC</th>
                <th>Action</th>
                <th>Status</th>
                <th className="right">Amount</th>
                <th>Mode</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty">
                    No pending orders.
                  </td>
                </tr>
              )}
              {orders.map((o) => (
                <tr key={o.order_id}>
                  <td className="muted">{o.placed_at ? formatDate(o.placed_at) : "—"}</td>
                  <td>{o.scheme_name}</td>
                  <td className="muted" style={{ fontFamily: "ui-monospace, monospace", fontSize: 12 }}>
                    {o.investor_ucc ?? "—"}
                  </td>
                  <td>
                    <span className="badge ord">{o.order_action}</span>
                  </td>
                  <td>
                    <span className={`badge ${o.status === "matched" ? "buy" : "mfc"}`}>{o.status}</span>
                  </td>
                  <td className="right">
                    <strong>{formatINR(o.amount)}</strong>
                  </td>
                  <td className="muted">{o.payment_mode ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
