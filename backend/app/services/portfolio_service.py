"""Portfolio analytics: aggregation, allocation, summaries.

All inputs to this module are already deduplicated, so simple sums are safe."""

from __future__ import annotations

from collections import defaultdict
from typing import Iterable, Optional

from app.core.enums import Action, AssetClass
from app.models.domain import (
    AssetClassSummary,
    Holding,
    PortfolioSummary,
    Transaction,
)


def _filter_user(items: Iterable, email: Optional[str]):
    if email is None:
        return list(items)
    return [x for x in items if x.user_email == email]


def asset_class_summaries(holdings: list[Holding]) -> list[AssetClassSummary]:
    by_class: dict[AssetClass, list[Holding]] = defaultdict(list)
    for h in holdings:
        by_class[h.asset_class].append(h)

    out: list[AssetClassSummary] = []
    for ac in AssetClass:
        bucket = by_class.get(ac, [])
        total_value = sum(h.current_value for h in bucket)
        total_cost = sum((h.cost_value or 0.0) for h in bucket)
        pnl = total_value - total_cost
        pct = (pnl / total_cost * 100) if total_cost > 0 else None
        out.append(
            AssetClassSummary(
                asset_class=ac,
                holding_count=len(bucket),
                total_value=round(total_value, 2),
                total_cost=round(total_cost, 2),
                unrealised_pnl=round(pnl, 2),
                pnl_pct=round(pct, 2) if pct is not None else None,
            )
        )
    return out


def build_summary(
    holdings: list[Holding],
    transactions: list[Transaction],
    user_email: Optional[str] = None,
) -> PortfolioSummary:
    h = _filter_user(holdings, user_email)
    t = _filter_user(transactions, user_email)

    by_class = asset_class_summaries(h)
    net_worth = sum(b.total_value for b in by_class)
    total_cost = sum(b.total_cost for b in by_class)
    pnl = net_worth - total_cost
    pct = (pnl / total_cost * 100) if total_cost > 0 else None

    return PortfolioSummary(
        user_email=user_email,
        net_worth=round(net_worth, 2),
        total_invested=round(total_cost, 2),
        unrealised_pnl=round(pnl, 2),
        pnl_pct=round(pct, 2) if pct is not None else None,
        holding_count=len(h),
        transaction_count=len(t),
        by_asset_class=by_class,
    )


def cashflow_summary(transactions: list[Transaction], user_email: Optional[str] = None) -> dict:
    """Total inflow vs outflow per asset class — useful for the cashflow chart."""
    txns = _filter_user(transactions, user_email)
    flows: dict[str, dict[str, float]] = defaultdict(lambda: {"buy": 0.0, "sell": 0.0, "net": 0.0})
    for t in txns:
        bucket = flows[t.asset_class.value]
        if t.action is Action.BUY:
            bucket["buy"] += t.amount
        else:
            bucket["sell"] += t.amount
    for ac, bucket in flows.items():
        bucket["net"] = bucket["buy"] - bucket["sell"]
        bucket["buy"] = round(bucket["buy"], 2)
        bucket["sell"] = round(bucket["sell"], 2)
        bucket["net"] = round(bucket["net"], 2)
    return flows
