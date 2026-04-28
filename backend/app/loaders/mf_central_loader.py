from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from app.loaders.base import load_json


@dataclass
class MFCentralUserBundle:
    email: str
    pan: str | None
    statics: list[dict[str, Any]] = field(default_factory=list)
    transactions: list[dict[str, Any]] = field(default_factory=list)
    summary: list[dict[str, Any]] = field(default_factory=list)


def load_mf_central(path: Path) -> list[MFCentralUserBundle]:
    """Flatten the nested `users[].validateQRCode.data[].dt{Static,Transaction,Summary}`
    layout into one bundle per user."""
    raw = load_json(path)
    users = raw.get("users", [])
    bundles: list[MFCentralUserBundle] = []
    for user in users:
        vqr = user.get("validateQRCode") or {}
        email = (user.get("user") or {}).get("email") or vqr.get("email") or ""
        pan = vqr.get("pan")
        bundle = MFCentralUserBundle(email=email, pan=pan)
        for entry in vqr.get("data") or []:
            bundle.statics.extend(entry.get("dtStatic") or [])
            bundle.transactions.extend(entry.get("dtTransaction") or [])
            bundle.summary.extend(entry.get("dtSummary") or [])
        bundles.append(bundle)
    return bundles
