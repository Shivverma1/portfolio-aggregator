from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.api.deps import RepoDep
from app.models.domain import PortfolioSummary
from app.services.portfolio_service import build_summary, cashflow_summary
from app.services.repository import PortfolioRepository

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])


@router.get("/users", response_model=list[str])
def list_users(repo: PortfolioRepository = RepoDep) -> list[str]:
    return repo.users


@router.get("/summary", response_model=PortfolioSummary)
def get_summary(
    user_email: Optional[str] = Query(None, description="Filter by user; omit for aggregated view"),
    repo: PortfolioRepository = RepoDep,
) -> PortfolioSummary:
    snap = repo.snapshot()
    return build_summary(snap.holdings, snap.transactions, user_email)


@router.get("/cashflow")
def get_cashflow(
    user_email: Optional[str] = Query(None),
    repo: PortfolioRepository = RepoDep,
) -> dict:
    snap = repo.snapshot()
    return cashflow_summary(snap.transactions, user_email)


@router.post("/refresh")
def refresh(repo: PortfolioRepository = RepoDep) -> dict:
    snap = repo.refresh()
    return {
        "holdings": len(snap.holdings),
        "transactions": len(snap.transactions),
        "pending_orders": len(snap.pending_orders),
    }
