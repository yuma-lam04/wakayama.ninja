from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
import os
from pathlib import Path


API_ROOT = Path(__file__).resolve().parent
REPO_ROOT = API_ROOT.parent
DEFAULT_DB_PATH = REPO_ROOT / "data" / "quiz.db"


@dataclass(frozen=True)
class Settings:
    db_path: Path
    api_title: str = "Wakayama Quiz API"
    api_version: str = "0.1.0"

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.db_path.as_posix()}"

    @property
    def data_dir(self) -> Path:
        return self.db_path.parent


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    raw_db_path = os.getenv("QUIZ_DB_PATH")
    db_path = Path(raw_db_path).expanduser() if raw_db_path else DEFAULT_DB_PATH
    if not db_path.is_absolute():
        db_path = REPO_ROOT / db_path

    return Settings(db_path=db_path.resolve())

