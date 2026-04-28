from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from app.loaders.base import load_json


@dataclass
class AAAccount:
    account_type: str
    profile: dict[str, Any]
    summary: list[dict[str, Any]] | dict[str, Any]
    transactions: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class AAUserBundle:
    email: str
    accounts: list[AAAccount] = field(default_factory=list)


def _profile_dict(profile: Any) -> dict[str, Any]:
    """AA profile is stored as a single-element list per account; flatten it."""
    if isinstance(profile, list) and profile:
        return profile[0]
    if isinstance(profile, dict):
        return profile
    return {}


def load_account_aggregator(path: Path) -> list[AAUserBundle]:
    raw = load_json(path)
    bundles: list[AAUserBundle] = []
    for user in raw.get("users", []):
        email = (user.get("user") or {}).get("email") or ""
        bundle = AAUserBundle(email=email)
        for acct in user.get("accounts") or []:
            profile = _profile_dict(acct.get("profile"))
            account_type = profile.get("account_type") or acct.get("account_type") or "unknown"
            bundle.accounts.append(
                AAAccount(
                    account_type=account_type,
                    profile=profile,
                    summary=acct.get("summary") or [],
                    transactions=acct.get("transactions") or [],
                )
            )
        bundles.append(bundle)
    return bundles
