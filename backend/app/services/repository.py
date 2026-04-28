"""In-memory repository.

Loads all three sources at startup, normalizes, deduplicates, and caches the
result. Re-reads on demand via `refresh()` so a developer can hot-swap data
files without restarting the server."""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass

from app.config import Settings, get_settings
from app.dedup.engine import deduplicate
from app.loaders.aa_loader import load_account_aggregator
from app.loaders.mf_central_loader import load_mf_central
from app.loaders.order_loader import load_orders
from app.models.domain import (
    DedupReport,
    Holding,
    PendingOrder,
    Transaction,
)
from app.normalizers.aa_normalizer import normalize_aa
from app.normalizers.mf_central_normalizer import (
    normalize_mf_central_holdings,
    normalize_mf_central_transactions,
)
from app.normalizers.order_normalizer import normalize_orders

logger = logging.getLogger(__name__)


@dataclass
class _Snapshot:
    holdings: list[Holding]
    transactions: list[Transaction]
    pending_orders: list[PendingOrder]
    dedup_report: DedupReport
    raw_holdings: list[Holding]
    raw_transactions: list[Transaction]


class PortfolioRepository:
    """Thread-safe singleton-style cache of the deduplicated portfolio."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._lock = threading.Lock()
        self._snapshot: _Snapshot | None = None

    def refresh(self) -> _Snapshot:
        with self._lock:
            logger.info("Repository: refreshing snapshot from disk")
            mfc_bundles = load_mf_central(self._settings.mf_central_path)
            aa_bundles = load_account_aggregator(self._settings.account_aggregator_path)
            order_rows = load_orders(self._settings.order_path)

            mfc_holdings = normalize_mf_central_holdings(mfc_bundles)
            mfc_txns = normalize_mf_central_transactions(mfc_bundles)
            aa_holdings, aa_txns = normalize_aa(aa_bundles)
            pending_orders = normalize_orders(order_rows)

            raw_holdings = mfc_holdings + aa_holdings
            raw_transactions = mfc_txns + aa_txns

            dedup = deduplicate(raw_holdings, raw_transactions)

            self._snapshot = _Snapshot(
                holdings=dedup.holdings,
                transactions=dedup.transactions,
                pending_orders=pending_orders,
                dedup_report=dedup.report,
                raw_holdings=raw_holdings,
                raw_transactions=raw_transactions,
            )
            return self._snapshot

    def snapshot(self) -> _Snapshot:
        if self._snapshot is None:
            return self.refresh()
        return self._snapshot

    @property
    def users(self) -> list[str]:
        return sorted({h.user_email for h in self.snapshot().raw_holdings if h.user_email})


_repository: PortfolioRepository | None = None


def get_repository() -> PortfolioRepository:
    global _repository
    if _repository is None:
        _repository = PortfolioRepository(get_settings())
    return _repository
