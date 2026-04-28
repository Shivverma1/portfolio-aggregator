"""Unified domain models. All sources normalize into these shapes before any
business logic runs, so downstream code never branches on source format."""

from __future__ import annotations

from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.core.enums import Action, AssetClass, Source


class Holding(BaseModel):
    """A current position in an asset (deposit balance / share lot / MF folio)."""

    user_email: str
    asset_class: AssetClass
    source: Source

    isin: Optional[str] = None
    folio: Optional[str] = None
    masked_account: Optional[str] = None

    name: str
    units: Optional[float] = None
    nav_or_price: Optional[float] = None
    cost_value: Optional[float] = None
    current_value: float = 0.0

    extra: dict = Field(default_factory=dict)

    @property
    def dedup_key(self) -> str:
        """Cross-source identity key.

        Mutual funds: ISIN only. Folio formats differ between sources — MFC
        carries the full folio (e.g. ``488456837215``) while AA carries a
        masked one (e.g. ``XXXXXXXX7916``) — so folio cannot participate in
        the key. ISIN per user is sufficient for the assignment's dedup goal.

        Equities: ISIN. Deposits: masked account number. Otherwise fall back
        to (source, name) so unmatched rows still survive dedup."""
        if self.asset_class is AssetClass.MUTUAL_FUND and self.isin:
            return f"MF::{self.isin}"
        if self.asset_class is AssetClass.EQUITY and self.isin:
            return f"EQ::{self.isin}"
        if self.asset_class is AssetClass.DEPOSIT and self.masked_account:
            return f"DP::{self.masked_account}"
        return f"{self.asset_class.value}::{self.source.value}::{self.name}"


class Transaction(BaseModel):
    """A single buy/sell-like activity, normalized across all three sources."""

    user_email: str
    asset_class: AssetClass
    source: Source
    action: Action

    isin: Optional[str] = None
    folio: Optional[str] = None
    masked_account: Optional[str] = None

    name: str
    txn_date: date
    amount: float
    units: Optional[float] = None
    price: Optional[float] = None

    external_id: Optional[str] = None
    description: Optional[str] = None

    extra: dict = Field(default_factory=dict)

    @property
    def dedup_key(self) -> str:
        """Identity key for cross-source transaction match.

        Mutual funds: (isin, action, units rounded 3dp). Across MFC and AA the
        same SIP installment shares ISIN and units exactly (units are
        NAV-driven and hard to coincide), but the date and amount differ —
        AA reports the settlement date plus a cash-leg amount, MFC reports
        the trade date plus the gross amount including stamp duty. Including
        date or amount in the key would miss the match.

        Equities: (isin, date, units, action). Single-source today (only AA
        carries equity data) so this just protects against future overlap.

        Fallback: source-scoped external id, never matches across sources."""
        if self.asset_class is AssetClass.MUTUAL_FUND and self.isin and self.units is not None:
            return f"MF::{self.isin}::{self.action.value}::{round(self.units, 3)}"
        if self.asset_class is AssetClass.EQUITY and self.isin and self.units is not None:
            return (
                f"EQ::{self.isin}::{self.txn_date.isoformat()}"
                f"::{int(self.units)}::{self.action.value}"
            )
        return f"{self.source.value}::{self.external_id or id(self)}"


class PendingOrder(BaseModel):
    """An order from the broker pipeline that has not yet settled / been
    allotted. Kept separate from `Transaction` so it never inflates net worth."""

    order_id: str
    investor_ucc: Optional[str] = None
    scheme_name: str
    folio: Optional[str] = None
    amount: float
    is_units: bool = False
    units: Optional[float] = None
    status: str
    order_action: str
    placed_at: Optional[datetime] = None
    settlement_date: Optional[str] = None
    payment_mode: Optional[str] = None
    holding_nature: Optional[str] = None


class AssetClassSummary(BaseModel):
    asset_class: AssetClass
    holding_count: int
    total_value: float
    total_cost: float
    unrealised_pnl: float
    pnl_pct: Optional[float] = None


class PortfolioSummary(BaseModel):
    user_email: Optional[str]
    net_worth: float
    total_invested: float
    unrealised_pnl: float
    pnl_pct: Optional[float]
    holding_count: int
    transaction_count: int
    by_asset_class: list[AssetClassSummary]


class DedupReportEntry(BaseModel):
    """One audit row: shows that an MFC record was suppressed because the
    same logical asset was found in AA. Powers the 'proof of dedup' UI.

    `user_email` is part of the audit because dedup is scoped per user — the
    same ISIN held by two different users is two independent dedup decisions,
    not a duplicate decision."""

    user_email: str
    dedup_key: str
    asset_name: str
    isin: Optional[str]
    folio: Optional[str]
    kept_source: Source
    dropped_source: Source
    kept_value: float
    dropped_value: float


class DedupReport(BaseModel):
    holdings_kept: int
    holdings_dropped: int
    transactions_kept: int
    transactions_dropped: int
    holding_overlaps: list[DedupReportEntry]
    transaction_overlaps: list[DedupReportEntry]
