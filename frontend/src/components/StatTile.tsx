import type { ReactNode } from "react";

interface Props {
  label: string;
  value: string;
  delta?: string;
  deltaClass?: "positive" | "negative" | "";
  hint?: string;
  icon?: ReactNode;
  variant?: "" | "accent" | "good" | "warn" | "info";
}

export default function StatTile({ label, value, delta, deltaClass = "", hint, icon, variant = "" }: Props) {
  return (
    <div className={`card stat ${variant}`}>
      {icon && <div className="stat-icon">{icon}</div>}
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {(delta || hint) && (
        <div className={`delta ${deltaClass}`}>
          {delta && <span>{delta}</span>}
          {hint && <span className="muted">{hint}</span>}
        </div>
      )}
    </div>
  );
}
