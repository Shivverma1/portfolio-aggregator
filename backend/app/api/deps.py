"""FastAPI dependency wrappers — keeps route signatures clean."""

from __future__ import annotations

from fastapi import Depends

from app.services.repository import PortfolioRepository, get_repository


def repository_dep() -> PortfolioRepository:
    return get_repository()


RepoDep = Depends(repository_dep)
