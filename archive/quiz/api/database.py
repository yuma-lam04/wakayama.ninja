from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import ForeignKey, Index, Integer, String, Text, UniqueConstraint, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

try:
    from .config import get_settings
except ImportError:  # pragma: no cover - script execution fallback
    from config import get_settings


def utc_now_iso() -> str:
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0).isoformat()


class Base(DeclarativeBase):
    pass


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (
        Index("idx_questions_genre_difficulty", "genre", "difficulty"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    genre: Mapped[str] = mapped_column(String, nullable=False)
    difficulty: Mapped[str] = mapped_column(String, nullable=False)
    type: Mapped[str] = mapped_column(String, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    image_path: Mapped[str | None] = mapped_column(String, nullable=True)
    choices: Mapped[str | None] = mapped_column(Text, nullable=True)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    accepted: Mapped[str | None] = mapped_column(Text, nullable=True)
    input_hint: Mapped[str | None] = mapped_column(Text, nullable=True)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(String, nullable=False, default=utc_now_iso)


class QuizSession(Base):
    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    mode: Mapped[str] = mapped_column(String, nullable=False)
    genre: Mapped[str | None] = mapped_column(String, nullable=True)
    difficulty: Mapped[str | None] = mapped_column(String, nullable=True)
    question_ids: Mapped[str] = mapped_column(Text, nullable=False)
    current_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String, nullable=False, default="active")
    started_at: Mapped[str] = mapped_column(String, nullable=False, default=utc_now_iso)
    finished_at: Mapped[str | None] = mapped_column(String, nullable=True)


class SessionAnswer(Base):
    __tablename__ = "session_answers"
    __table_args__ = (
        UniqueConstraint("session_id", "question_id", name="uq_session_answers_session_question"),
        Index("idx_session_answers_session", "session_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("sessions.id"), nullable=False)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id"), nullable=False)
    user_answer: Mapped[str] = mapped_column(Text, nullable=False)
    is_correct: Mapped[int] = mapped_column(Integer, nullable=False)
    answered_at: Mapped[str] = mapped_column(String, nullable=False, default=utc_now_iso)


class Ranking(Base):
    __tablename__ = "rankings"
    __table_args__ = (
        Index("idx_rankings_score", "score"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("sessions.id"), unique=True, nullable=False)
    nickname: Mapped[str] = mapped_column(String(20), nullable=False)
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    played_at: Mapped[str] = mapped_column(String, nullable=False, default=utc_now_iso)


engine: Engine | None = None
current_db_path: Path | None = None
SessionLocal = sessionmaker(autoflush=False, autocommit=False, expire_on_commit=False)


def configure_database(db_path: str | Path | None = None) -> Engine:
    global current_db_path, engine

    settings = get_settings()
    selected_path = Path(db_path).expanduser() if db_path else settings.db_path
    if not selected_path.is_absolute():
        selected_path = (settings.db_path.parent / selected_path).resolve()

    selected_path.parent.mkdir(parents=True, exist_ok=True)

    if engine is not None:
        engine.dispose()

    current_db_path = selected_path.resolve()
    engine = create_engine(
        f"sqlite:///{current_db_path.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    SessionLocal.configure(bind=engine)
    return engine


def init_database() -> None:
    if engine is None or current_db_path is None:
        configure_database()

    assert current_db_path is not None
    assert engine is not None

    current_db_path.parent.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


configure_database()

