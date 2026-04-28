from __future__ import annotations

from pathlib import Path
from typing import Any

from app.loaders.base import load_json


def load_orders(path: Path) -> list[dict[str, Any]]:
    """order.json is a flat list of broker orders."""
    raw = load_json(path)
    if not isinstance(raw, list):
        raise ValueError(f"Expected a JSON list in {path.name}, got {type(raw).__name__}")
    return raw
