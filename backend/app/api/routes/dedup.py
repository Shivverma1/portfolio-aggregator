"""Endpoints that produce the 'proof of dedup' evidence for the dashboard."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.deps import RepoDep
from app.models.domain import DedupReport, Holding, Transaction
from app.services.repository import PortfolioRepository

router = APIRouter(prefix="/api/dedup", tags=["dedup"])


@router.get("/report", response_model=DedupReport)
def dedup_report(repo: PortfolioRepository = RepoDep) -> DedupReport:
    return repo.snapshot().dedup_report


@router.get("/raw-holdings", response_model=list[Holding])
def raw_holdings(repo: PortfolioRepository = RepoDep) -> list[Holding]:
    """Pre-deduplication holdings — proves the merger isn't faked."""
    return repo.snapshot().raw_holdings


@router.get("/raw-transactions", response_model=list[Transaction])
def raw_transactions(repo: PortfolioRepository = RepoDep) -> list[Transaction]:
    return repo.snapshot().raw_transactions
