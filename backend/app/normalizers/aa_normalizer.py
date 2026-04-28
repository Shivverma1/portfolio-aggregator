"""Account Aggregator → unified Holding/Transaction.

Action mapping per spec:
  Deposits  : DEBIT → BUY (inflow/investment), CREDIT → SELL (outflow/redemption).
  Equities  : pass through 'BUY'/'SELL'.
  MFs (AA)  : pass through 'BUY'/'SELL'.
"""

from __future__ import annotations

import logging
from datetime import date

from app.core.enums import Action, AssetClass, Source
from app.loaders.aa_loader import AAAccount, AAUserBundle
from app.models.domain import Holding, Transaction
from app.utils.parsing import (
    first_non_empty,
    parse_epoch_ms_to_date,
    parse_float,
    parse_optional_float,
)

logger = logging.getLogger(__name__)


def _deposit_action(txn_type: str | None) -> Action | None:
    if not txn_type:
        return None
    t = txn_type.strip().upper()
    if t == "DEBIT":
        return Action.BUY
    if t == "CREDIT":
        return Action.SELL
    return None


def _market_action(txn_type: str | None) -> Action | None:
    if not txn_type:
        return None
    t = txn_type.strip().upper()
    if t == "BUY":
        return Action.BUY
    if t == "SELL":
        return Action.SELL
    return None


def _normalize_deposit(account: AAAccount, email: str) -> tuple[list[Holding], list[Transaction]]:
    holdings: list[Holding] = []
    transactions: list[Transaction] = []

    summary = account.summary if isinstance(account.summary, dict) else (account.summary[0] if account.summary else {})
    masked = summary.get("maskedAccNumber") or account.profile.get("maskedAccNumber")
    fip_name = summary.get("fipName") or account.profile.get("fipId")
    balance = parse_float(summary.get("currentBalance"))

    if masked:
        holdings.append(
            Holding(
                user_email=email,
                asset_class=AssetClass.DEPOSIT,
                source=Source.ACCOUNT_AGGREGATOR,
                masked_account=masked,
                name=fip_name or "Bank deposit",
                current_value=balance,
                extra={
                    "ifsc": summary.get("ifscCode"),
                    "branch": summary.get("branch"),
                    "type": summary.get("type"),
                    "fipId": summary.get("fipId"),
                    "currency": summary.get("currency"),
                    "opening_date": summary.get("openingDate"),
                },
            )
        )

    for row in account.transactions:
        action = _deposit_action(row.get("type"))
        if action is None:
            continue
        txn_date = parse_epoch_ms_to_date(first_non_empty(row.get("valueDate"), row.get("transactionTimestamp")))
        if txn_date is None:
            continue
        transactions.append(
            Transaction(
                user_email=email,
                asset_class=AssetClass.DEPOSIT,
                source=Source.ACCOUNT_AGGREGATOR,
                action=action,
                masked_account=row.get("maskedAccNumber") or masked,
                name=fip_name or "Bank deposit",
                txn_date=txn_date,
                amount=parse_float(row.get("amount")),
                external_id=row.get("txnId"),
                description=row.get("narration"),
                extra={
                    "mode": row.get("mode"),
                    "current_balance_after": row.get("currentBalance"),
                    "raw_type": row.get("type"),
                },
            )
        )
    return holdings, transactions


def _normalize_equities(account: AAAccount, email: str) -> tuple[list[Holding], list[Transaction]]:
    holdings: list[Holding] = []
    transactions: list[Transaction] = []
    summaries = account.summary if isinstance(account.summary, list) else [account.summary]
    for row in summaries:
        if not row:
            continue
        value = parse_float(row.get("currentValue"))
        units = parse_optional_float(row.get("units"))
        if value <= 0 and (units is None or units <= 0):
            continue
        holdings.append(
            Holding(
                user_email=email,
                asset_class=AssetClass.EQUITY,
                source=Source.ACCOUNT_AGGREGATOR,
                isin=row.get("isin") or None,
                masked_account=row.get("maskedAccNumber"),
                name=row.get("issuerName") or row.get("isinDescription") or "Unknown equity",
                units=units,
                nav_or_price=parse_optional_float(row.get("lastTradedPrice")),
                current_value=value,
                extra={
                    "isin_description": row.get("isinDescription"),
                    "type": row.get("type"),
                    "fipId": row.get("fipId"),
                },
            )
        )

    for row in account.transactions:
        action = _market_action(row.get("type"))
        if action is None:
            continue
        txn_date = parse_epoch_ms_to_date(row.get("transactionDateTime"))
        if txn_date is None:
            continue
        units = parse_optional_float(row.get("units"))
        price = parse_optional_float(row.get("rate"))
        amount = (units or 0) * (price or 0) if units is not None and price is not None else parse_float(row.get("amount"))
        transactions.append(
            Transaction(
                user_email=email,
                asset_class=AssetClass.EQUITY,
                source=Source.ACCOUNT_AGGREGATOR,
                action=action,
                isin=row.get("isin") or None,
                masked_account=row.get("maskedAccNumber"),
                name=row.get("isinDescription") or row.get("companyName") or "Unknown equity",
                txn_date=txn_date,
                amount=amount,
                units=units,
                price=price,
                external_id=row.get("txnId"),
                description=row.get("narration"),
                extra={
                    "exchange": row.get("exchange"),
                    "category": row.get("equityCategory"),
                    "raw_type": row.get("type"),
                },
            )
        )
    return holdings, transactions


def _normalize_mutual_funds(account: AAAccount, email: str) -> tuple[list[Holding], list[Transaction]]:
    holdings: list[Holding] = []
    transactions: list[Transaction] = []
    summaries = account.summary if isinstance(account.summary, list) else [account.summary]
    for row in summaries:
        if not row:
            continue
        value = parse_float(row.get("currentValue"))
        units = parse_optional_float(row.get("closingUnits"))
        if value <= 0 and (units is None or units <= 0):
            continue
        holdings.append(
            Holding(
                user_email=email,
                asset_class=AssetClass.MUTUAL_FUND,
                source=Source.ACCOUNT_AGGREGATOR,
                isin=row.get("isin") or None,
                folio=row.get("folioNo") or row.get("maskedFolioNo"),
                masked_account=row.get("maskedAccNumber"),
                name=row.get("isinDescription") or row.get("schemeCode") or "Unknown scheme",
                units=units,
                nav_or_price=parse_optional_float(row.get("nav")),
                cost_value=parse_optional_float(row.get("costValue")),
                current_value=value,
                extra={
                    "amc": row.get("amc"),
                    "registrar": row.get("registrar"),
                    "scheme_category": row.get("schemeCategory"),
                    "fipId": row.get("fipId"),
                },
            )
        )

    for row in account.transactions:
        action = _market_action(row.get("type"))
        if action is None:
            continue
        txn_date = parse_epoch_ms_to_date(first_non_empty(row.get("transactionDate"), row.get("navDate")))
        if txn_date is None:
            continue
        units = parse_optional_float(row.get("units"))
        nav = parse_optional_float(row.get("nav"))
        amount = parse_optional_float(row.get("amount"))
        if amount is None and units is not None and nav is not None:
            amount = units * nav
        transactions.append(
            Transaction(
                user_email=email,
                asset_class=AssetClass.MUTUAL_FUND,
                source=Source.ACCOUNT_AGGREGATOR,
                action=action,
                isin=row.get("isin") or None,
                folio=row.get("folioNo") or row.get("maskedFolioNo"),
                masked_account=row.get("maskedAccNumber"),
                name=row.get("isinDescription") or row.get("schemeCode") or "Unknown scheme",
                txn_date=txn_date,
                amount=amount or 0.0,
                units=units,
                price=nav,
                external_id=row.get("txnId"),
                description=row.get("narration"),
                extra={
                    "amc": row.get("amc"),
                    "mode": row.get("mode"),
                    "raw_type": row.get("type"),
                },
            )
        )
    return holdings, transactions


_DISPATCH = {
    "deposit": _normalize_deposit,
    "equities": _normalize_equities,
    "mutualfunds": _normalize_mutual_funds,
}


def normalize_aa(bundles: list[AAUserBundle]) -> tuple[list[Holding], list[Transaction]]:
    all_holdings: list[Holding] = []
    all_txns: list[Transaction] = []
    for bundle in bundles:
        for account in bundle.accounts:
            handler = _DISPATCH.get(account.account_type)
            if handler is None:
                logger.warning("AA: unknown account_type %r — skipping", account.account_type)
                continue
            h, t = handler(account, bundle.email)
            all_holdings.extend(h)
            all_txns.extend(t)
    logger.info("AA: normalized %d holdings, %d transactions", len(all_holdings), len(all_txns))
    return all_holdings, all_txns
