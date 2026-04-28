from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.api.deps import RepoDep
from app.core.enums import Action, AssetClass, Source
from app.models.domain import Transaction
from app.services.repository import PortfolioRepository

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


@router.get("", response_model=list[Transaction])
def list_transactions(
    user_email: Optional[str] = Query(None),
    asset_class: Optional[AssetClass] = Query(None),
    source: Optional[Source] = Query(None),
    action: Optional[Action] = Query(None),
    limit: int = Query(500, ge=1, le=5000),
    repo: PortfolioRepository = RepoDep,
) -> list[Transaction]:
    txns = repo.snapshot().transactions
    if user_email:
        txns = [t for t in txns if t.user_email == user_email]
    if asset_class:
        txns = [t for t in txns if t.asset_class == asset_class]
    if source:
        txns = [t for t in txns if t.source == source]
    if action:
        txns = [t for t in txns if t.action == action]
    txns = sorted(txns, key=lambda t: t.txn_date, reverse=True)
    return txns[:limit]
