"""Application configuration using pydantic-settings."""

from functools import lru_cache
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Database
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/second_brain"
    database_url_sync: str = "postgresql://postgres:postgres@localhost:5432/second_brain"

    # API
    api_v1_prefix: str = "/api/v1"
    debug: bool = False

    # CORS
    cors_origins: list[str] = ["*"]

    # Optimization
    solver_time_limit_seconds: int = 60
    slots_per_hour: int = 4  # 15-minute slots

    # Default user settings
    default_sleep_weekday_start: str = "00:30"
    default_sleep_weekday_end: str = "08:30"
    default_sleep_weekend_start: str = "00:30"
    default_sleep_weekend_end: str = "08:30"
    default_morning_routine_minutes: int = 60
    default_evening_routine_minutes: int = 60
    default_max_outings_per_day: int = 2
    default_travel_minutes: int = 15
    default_max_deep_work_minutes_per_day: int = 240


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
