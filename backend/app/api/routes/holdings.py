from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.api.deps import RepoDep
from app.core.enums import AssetClass
from app.models.domain import Holding
from app.services.repository import PortfolioRepository

router = APIRouter(prefix="/api/holdings", tags=["holdings"])


@router.get("", response_model=list[Holding])
def list_holdings(
    user_email: Optional[str] = Query(None),
    asset_class: Optional[AssetClass] = Query(None),
    repo: PortfolioRepository = RepoDep,
) -> list[Holding]:
    holdings = repo.snapshot().holdings
    if user_email:
        holdings = [h for h in holdings if h.user_email == user_email]
    if asset_class:
        holdings = [h for h in holdings if h.asset_class == asset_class]
    return sorted(holdings, key=lambda h: h.current_value, reverse=True)
