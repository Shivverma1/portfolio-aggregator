import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CashflowSummary } from "../types/api";
import { assetClassLabel, formatINR } from "../utils/format";

interface Props {
  data: CashflowSummary;
}

const compactINR = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e7) return `₹${(v / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `₹${(v / 1e3).toFixed(1)}K`;
  return `₹${v.toFixed(0)}`;
};

export default function CashflowChart({ data }: Props) {
  const rows = Object.entries(data).map(([k, v]) => ({
    asset_class: assetClassLabel(k),
    Buy: v.buy,
    Sell: v.sell,
    Net: v.net,
  }));

  return (
    <div className="card">
      <h3>
        Cashflow
        <span className="count">buy / sell / net</span>
      </h3>
      <div style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer>
          <BarChart data={rows} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="grad-buy" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#34d399" stopOpacity={0.4} />
              </linearGradient>
              <linearGradient id="grad-sell" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#fb7185" stopOpacity={0.4} />
              </linearGradient>
              <linearGradient id="grad-net" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#818cf8" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#818cf8" stopOpacity={0.4} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis
              dataKey="asset_class"
              stroke="#8a93a8"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
            />
            <YAxis
              stroke="#8a93a8"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => compactINR(v)}
            />
            <Tooltip
              cursor={{ fill: "rgba(255,255,255,0.03)" }}
              contentStyle={{
                background: "rgba(20, 25, 38, 0.95)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 10,
                padding: "10px 14px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
              }}
              labelStyle={{ color: "#e8ecf4", fontSize: 12, fontWeight: 600, marginBottom: 6 }}
              itemStyle={{ fontSize: 12 }}
              formatter={(v: number) => formatINR(v)}
            />
            <Bar dataKey="Buy" fill="url(#grad-buy)" radius={[6, 6, 0, 0]} />
            <Bar dataKey="Sell" fill="url(#grad-sell)" radius={[6, 6, 0, 0]} />
            <Bar dataKey="Net" fill="url(#grad-net)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 8, fontSize: 12, color: "var(--text-muted)" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 10, height: 10, background: "#34d399", borderRadius: 2 }} /> Buy
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 10, height: 10, background: "#fb7185", borderRadius: 2 }} /> Sell
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 10, height: 10, background: "#818cf8", borderRadius: 2 }} /> Net
        </span>
      </div>
    </div>
  );
}
