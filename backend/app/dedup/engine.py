"""Deduplication engine.

Strategy
--------
Same logical asset can appear in multiple sources. We collapse those into a
single row, with **Account Aggregator winning over MF Central** per the spec.

Identity keys (see Holding/Transaction.dedup_key):
  - Mutual funds : ISIN + folio
  - Equities     : ISIN
  - Deposits     : masked account number
  - Transactions : asset key + date + units + action

When two records share a key, we keep the one whose source has the higher
precedence (`SOURCE_PRECEDENCE`) and emit an audit row to `DedupReport` so
the UI can show side-by-side proof of the merge.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Iterable

from app.core.enums import SOURCE_PRECEDENCE
from app.models.domain import (
    DedupReport,
    DedupReportEntry,
    Holding,
    Transaction,
)

logger = logging.getLogger(__name__)


@dataclass
class DedupResult:
    holdings: list[Holding]
    transactions: list[Transaction]
    report: DedupReport


def _holding_audit(kept: Holding, dropped: Holding) -> DedupReportEntry:
    return DedupReportEntry(
        user_email=kept.user_email,
        dedup_key=kept.dedup_key,
        asset_name=kept.name,
        isin=kept.isin,
        folio=kept.folio,
        kept_source=kept.source,
        dropped_source=dropped.source,
        kept_value=kept.current_value,
        dropped_value=dropped.current_value,
    )


def _txn_audit(kept: Transaction, dropped: Transaction) -> DedupReportEntry:
    return DedupReportEntry(
        user_email=kept.user_email,
        dedup_key=kept.dedup_key,
        asset_name=kept.name,
        isin=kept.isin,
        folio=kept.folio,
        kept_source=kept.source,
        dropped_source=dropped.source,
        kept_value=kept.amount,
        dropped_value=dropped.amount,
    )


def _dedup_holdings(holdings: Iterable[Holding]) -> tuple[list[Holding], list[DedupReportEntry], int]:
    by_key: dict[tuple[str, str], Holding] = {}
    audit: list[DedupReportEntry] = []
    dropped = 0
    for h in holdings:
        key = (h.user_email, h.dedup_key)
        existing = by_key.get(key)
        if existing is None:
            by_key[key] = h
            continue
        if SOURCE_PRECEDENCE[h.source] > SOURCE_PRECEDENCE[existing.source]:
            audit.append(_holding_audit(kept=h, dropped=existing))
            by_key[key] = h
        else:
            audit.append(_holding_audit(kept=existing, dropped=h))
        dropped += 1
    return list(by_key.values()), audit, dropped


def _dedup_transactions(txns: Iterable[Transaction]) -> tuple[list[Transaction], list[DedupReportEntry], int]:
    by_key: dict[tuple[str, str], Transaction] = {}
    audit: list[DedupReportEntry] = []
    dropped = 0
    for t in txns:
        key = (t.user_email, t.dedup_key)
        existing = by_key.get(key)
        if existing is None:
            by_key[key] = t
            continue
        if SOURCE_PRECEDENCE[t.source] > SOURCE_PRECEDENCE[existing.source]:
            audit.append(_txn_audit(kept=t, dropped=existing))
            by_key[key] = t
        else:
            audit.append(_txn_audit(kept=existing, dropped=t))
        dropped += 1
    return list(by_key.values()), audit, dropped


def deduplicate(holdings: list[Holding], transactions: list[Transaction]) -> DedupResult:
    kept_h, audit_h, dropped_h = _dedup_holdings(holdings)
    kept_t, audit_t, dropped_t = _dedup_transactions(transactions)

    report = DedupReport(
        holdings_kept=len(kept_h),
        holdings_dropped=dropped_h,
        transactions_kept=len(kept_t),
        transactions_dropped=dropped_t,
        holding_overlaps=audit_h,
        transaction_overlaps=audit_t,
    )
    logger.info(
        "Dedup: holdings %d→%d (-%d), transactions %d→%d (-%d)",
        len(holdings), len(kept_h), dropped_h,
        len(transactions), len(kept_t), dropped_t,
    )
    return DedupResult(holdings=kept_h, transactions=kept_t, report=report)
