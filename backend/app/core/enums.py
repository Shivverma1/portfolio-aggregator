"""Domain enums shared across loaders, dedup, and API layers."""

from __future__ import annotations

from enum import Enum


class AssetClass(str, Enum):
    DEPOSIT = "DEPOSIT"
    EQUITY = "EQUITY"
    MUTUAL_FUND = "MUTUAL_FUND"


class Action(str, Enum):
    BUY = "BUY"
    SELL = "SELL"


class Source(str, Enum):
    ORDER = "ORDER"
    MF_CENTRAL = "MF_CENTRAL"
    ACCOUNT_AGGREGATOR = "ACCOUNT_AGGREGATOR"


# Source precedence for deduplication. Higher index = wins on conflict.
# Spec rule: "Account Aggregator data takes precedence" over MF Central.
SOURCE_PRECEDENCE: dict[Source, int] = {
    Source.MF_CENTRAL: 1,
    Source.ACCOUNT_AGGREGATOR: 2,
    Source.ORDER: 0,
}
