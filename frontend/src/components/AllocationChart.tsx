import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { AssetClassSummary } from "../types/api";
import { assetClassLabel, formatINR } from "../utils/format";

const COLORS: Record<string, string> = {
  DEPOSIT: "#60a5fa",
  EQUITY: "#fbbf24",
  MUTUAL_FUND: "#34d399",
};

interface Props {
  data: AssetClassSummary[];
}

export default function AllocationChart({ data }: Props) {
  const items = data.filter((d) => d.total_value > 0);
  const total = items.reduce((s, d) => s + d.total_value, 0);

  return (
    <div className="card">
      <h3>
        Asset Allocation
        <span className="count">{items.length} classes</span>
      </h3>
      <div style={{ width: "100%", height: 260, position: "relative" }}>
        <ResponsiveContainer>
          <PieChart>
            <defs>
              {items.map((entry) => (
                <linearGradient key={entry.asset_class} id={`grad-${entry.asset_class}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLORS[entry.asset_class]} stopOpacity={1} />
                  <stop offset="100%" stopColor={COLORS[entry.asset_class]} stopOpacity={0.7} />
                </linearGradient>
              ))}
            </defs>
            <Pie
              data={items}
              dataKey="total_value"
              nameKey="asset_class"
              innerRadius={70}
              outerRadius={100}
              paddingAngle={3}
              stroke="none"
            >
              {items.map((entry) => (
                <Cell key={entry.asset_class} fill={`url(#grad-${entry.asset_class})`} />
              ))}
            </Pie>
            <Tooltip
              cursor={{ fill: "transparent" }}
              contentStyle={{
                background: "rgba(20, 25, 38, 0.95)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 10,
                padding: "10px 14px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
              }}
              labelStyle={{ color: "#8a93a8", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em" }}
              itemStyle={{ color: "#e8ecf4", fontSize: 14, fontWeight: 600 }}
              formatter={(v: number, name: string) => [formatINR(v), assetClassLabel(name)]}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* Center label */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontSize: 11, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 600 }}>
            Total
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>
            {formatINR(total)}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
        {items.map((d) => {
          const pct = total > 0 ? (d.total_value / total) * 100 : 0;
          return (
            <div
              key={d.asset_class}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "6px 0",
                fontSize: 13,
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{
                    display: "inline-block",
                    width: 10,
                    height: 10,
                    background: COLORS[d.asset_class],
                    borderRadius: 3,
                    boxShadow: `0 0 12px ${COLORS[d.asset_class]}66`,
                  }}
                />
                <span style={{ fontWeight: 500 }}>{assetClassLabel(d.asset_class)}</span>
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {formatINR(d.total_value)}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: "var(--text)",
                    background: "rgba(255,255,255,0.06)",
                    padding: "2px 8px",
                    borderRadius: 999,
                    minWidth: 48,
                    textAlign: "right",
                  }}
                >
                  {pct.toFixed(1)}%
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
