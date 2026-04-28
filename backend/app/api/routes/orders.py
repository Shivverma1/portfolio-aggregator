from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.api.deps import RepoDep
from app.models.domain import PendingOrder
from app.services.repository import PortfolioRepository

router = APIRouter(prefix="/api/orders", tags=["orders"])


@router.get("", response_model=list[PendingOrder])
def list_orders(
    status: Optional[str] = Query(None, description="e.g. payment_pending, matched"),
    repo: PortfolioRepository = RepoDep,
) -> list[PendingOrder]:
    orders = repo.snapshot().pending_orders
    if status:
        orders = [o for o in orders if o.status == status]
    return sorted(orders, key=lambda o: o.placed_at or 0, reverse=True)


@router.get("/stats")
def order_stats(repo: PortfolioRepository = RepoDep) -> dict:
    orders = repo.snapshot().pending_orders
    by_status: dict[str, int] = {}
    by_action: dict[str, int] = {}
    pending_value = 0.0
    for o in orders:
        by_status[o.status] = by_status.get(o.status, 0) + 1
        by_action[o.order_action] = by_action.get(o.order_action, 0) + 1
        if o.status == "payment_pending":
            pending_value += o.amount
    return {
        "total": len(orders),
        "by_status": by_status,
        "by_action": by_action,
        "pending_amount": round(pending_value, 2),
    }
