"""MF Central → unified Holding/Transaction.

Action mapping per spec:
  trxnSign '+' → BUY, '-' → SELL.
"""

from __future__ import annotations

import logging

from app.core.enums import Action, AssetClass, Source
from app.loaders.mf_central_loader import MFCentralUserBundle
from app.models.domain import Holding, Transaction
from app.utils.parsing import parse_float, parse_mfc_date, parse_optional_float

logger = logging.getLogger(__name__)


def _action_from_sign(sign: str | None) -> Action | None:
    if sign == "+":
        return Action.BUY
    if sign == "-":
        return Action.SELL
    return None


def normalize_mf_central_holdings(bundles: list[MFCentralUserBundle]) -> list[Holding]:
    out: list[Holding] = []
    for bundle in bundles:
        for row in bundle.summary:
            value = parse_float(row.get("marketValue"))
            units = parse_optional_float(row.get("closingBalance"))
            # Skip fully redeemed folios.
            if value <= 0 and (units is None or units <= 0):
                continue
            out.append(
                Holding(
                    user_email=bundle.email,
                    asset_class=AssetClass.MUTUAL_FUND,
                    source=Source.MF_CENTRAL,
                    isin=row.get("isin") or None,
                    folio=row.get("folio") or None,
                    name=row.get("schemeName") or row.get("scheme") or "Unknown scheme",
                    units=units,
                    nav_or_price=parse_optional_float(row.get("nav")),
                    cost_value=parse_optional_float(row.get("costValue")),
                    current_value=value,
                    extra={
                        "amc": row.get("amcName"),
                        "asset_type": row.get("assetType"),
                        "rta": row.get("rtaCode"),
                        "last_nav_date": row.get("lastNavDate"),
                    },
                )
            )
    logger.info("MF Central: normalized %d holdings", len(out))
    return out


def normalize_mf_central_transactions(bundles: list[MFCentralUserBundle]) -> list[Transaction]:
    out: list[Transaction] = []
    for bundle in bundles:
        for row in bundle.transactions:
            action = _action_from_sign(row.get("trxnSign"))
            if action is None:
                continue
            txn_date = parse_mfc_date(row.get("trxnDate")) or parse_mfc_date(row.get("postedDate"))
            if txn_date is None:
                continue
            out.append(
                Transaction(
                    user_email=bundle.email,
                    asset_class=AssetClass.MUTUAL_FUND,
                    source=Source.MF_CENTRAL,
                    action=action,
                    isin=row.get("isin") or None,
                    folio=row.get("folio") or None,
                    name=row.get("schemeName") or row.get("scheme") or "Unknown scheme",
                    txn_date=txn_date,
                    amount=parse_float(row.get("trxnAmount")),
                    units=parse_optional_float(row.get("trxnUnits")),
                    price=parse_optional_float(row.get("purchasePrice")),
                    description=row.get("trxnDesc"),
                    extra={
                        "amc": row.get("amcName"),
                        "trxn_mode": row.get("trxnMode"),
                    },
                )
            )
    logger.info("MF Central: normalized %d transactions", len(out))
    return out
