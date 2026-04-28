"""FastAPI entry point."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api.routes import dedup, holdings, orders, portfolio, transactions
from app.config import get_settings
from app.services.repository import get_repository

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    repo = get_repository()
    snap = repo.refresh()
    logger.info(
        "Portfolio loaded: %d holdings, %d transactions, %d pending orders",
        len(snap.holdings), len(snap.transactions), len(snap.pending_orders),
    )
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Multi-Source Financial Portfolio Aggregator",
        version=__version__,
        description=(
            "Aggregates Order, MF Central, and Account Aggregator data into a "
            "single deduplicated view. AA wins over MF Central on conflicts."
        ),
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/", tags=["meta"])
    def root() -> dict:
        return {"service": "portfolio-aggregator", "version": __version__, "docs": "/docs"}

    @app.get("/health", tags=["meta"])
    def health() -> dict:
        return {"status": "ok"}

    app.include_router(portfolio.router)
    app.include_router(holdings.router)
    app.include_router(transactions.router)
    app.include_router(orders.router)
    app.include_router(dedup.router)
    return app


app = create_app()
