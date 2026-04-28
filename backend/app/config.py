"""Application settings loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="APP_", env_file=".env", extra="ignore")

    data_dir: Path = Field(default=Path("/app/data"))
    order_file: str = "order.json"
    mf_central_file: str = "mf_central.json"
    account_aggregator_file: str = "account_aggregator.json"

    cors_origins: list[str] = Field(default_factory=lambda: ["*"])

    @property
    def order_path(self) -> Path:
        return self.data_dir / self.order_file

    @property
    def mf_central_path(self) -> Path:
        return self.data_dir / self.mf_central_file

    @property
    def account_aggregator_path(self) -> Path:
        return self.data_dir / self.account_aggregator_file


@lru_cache
def get_settings() -> Settings:
    return Settings()
