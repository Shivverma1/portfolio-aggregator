"""Loaders are intentionally dumb: open the file, parse JSON, hand back the
raw structure. All shape-bending happens in the normalizer layer."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


def load_json(path: Path) -> Any:
    if not path.exists():
        raise FileNotFoundError(f"Data file not found: {path}")
    logger.info("Loading %s (%.1f KB)", path.name, path.stat().st_size / 1024)
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)
