"""Orders represent broker pipeline activity (placed but not yet allotted).
We expose them as `PendingOrder` so they never inflate net worth, but the
matched/allotted ones could later be converted into Transactions if needed."""

from __future__ import annotations

import logging
from typing import Any

from app.models.domain import PendingOrder
from app.utils.parsing import parse_float, parse_iso_datetime, parse_optional_float

logger = logging.getLogger(__name__)


def normalize_orders(rows: list[dict[str, Any]]) -> list[PendingOrder]:
    out: list[PendingOrder] = []
    for row in rows:
        investor = row.get("investor") or {}
        ucc = investor.get("ucc") if isinstance(investor, dict) else None
        out.append(
            PendingOrder(
                order_id=str(row.get("id") or row.get("exch_order_id") or ""),
                investor_ucc=ucc,
                scheme_name=row.get("src_scheme_name") or row.get("scheme") or "Unknown scheme",
                folio=(row.get("folio_num") or "").strip() or None,
                amount=parse_float(row.get("amount")),
                is_units=bool(row.get("is_units")),
                units=parse_optional_float(row.get("all_units")),
                status=row.get("status") or "unknown",
                order_action=row.get("order_action") or "",
                placed_at=parse_iso_datetime(row.get("placed_at")),
                settlement_date=row.get("settlement_date") or None,
                payment_mode=row.get("payment_mode"),
                holding_nature=row.get("holding_nature"),
            )
        )
    logger.info("Orders: normalized %d records", len(out))
    return out
