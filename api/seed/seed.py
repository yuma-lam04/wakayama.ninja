from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

from sqlalchemy import select


API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from database import Question, SessionLocal, init_database  # noqa: E402
from services.quiz import DIFFICULTY_ORDER, GENRES  # noqa: E402


VALID_TYPES = {"choice", "input"}


def validate_question_payload(item: dict, index: int) -> None:
    prefix = f"question[{index}]"

    genre = item.get("genre")
    if genre not in GENRES:
        raise ValueError(f"{prefix}: unknown genre {genre!r}")

    difficulty = item.get("difficulty")
    if difficulty not in DIFFICULTY_ORDER:
        raise ValueError(f"{prefix}: unknown difficulty {difficulty!r}")

    question_type = item.get("type")
    if question_type not in VALID_TYPES:
        raise ValueError(f"{prefix}: unknown type {question_type!r}")

    required_text_fields = ("text", "answer", "explanation")
    for field in required_text_fields:
        value = item.get(field)
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"{prefix}: {field} must be a non-empty string")

    choices = item.get("choices")
    accepted = item.get("accepted")
    input_hint = item.get("input_hint")

    if question_type == "choice":
        if not isinstance(choices, list) or len(choices) != 4 or not all(isinstance(choice, str) and choice for choice in choices):
            raise ValueError(f"{prefix}: choice questions need 4 non-empty choices")
        if item["answer"] not in choices:
            raise ValueError(f"{prefix}: answer must match one of the choices")
        if accepted is not None:
            raise ValueError(f"{prefix}: accepted must be null for choice questions")
        if input_hint is not None:
            raise ValueError(f"{prefix}: input_hint must be null for choice questions")
    else:
        if choices is not None:
            raise ValueError(f"{prefix}: choices must be null for input questions")
        if accepted is not None:
            if not isinstance(accepted, list) or not accepted or not all(isinstance(candidate, str) and candidate.strip() for candidate in accepted):
                raise ValueError(f"{prefix}: accepted must be null or a non-empty string list")
        if input_hint is not None and (not isinstance(input_hint, str) or not input_hint.strip()):
            raise ValueError(f"{prefix}: input_hint must be null or a non-empty string")


def load_questions(json_path: Path) -> list[dict]:
    with json_path.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)

    if not isinstance(payload, list):
        raise ValueError("JSON root must be an array")

    for index, item in enumerate(payload):
        if not isinstance(item, dict):
            raise ValueError(f"question[{index}] must be an object")
        validate_question_payload(item, index)

    return payload


def seed_questions(json_path: Path) -> tuple[int, int]:
    questions = load_questions(json_path)
    inserted = 0
    skipped = 0

    init_database()
    with SessionLocal() as db:
        for item in questions:
            existing = db.scalar(
                select(Question.id).where(
                    Question.genre == item["genre"],
                    Question.text == item["text"],
                )
            )
            if existing is not None:
                skipped += 1
                continue

            db.add(
                Question(
                    genre=item["genre"],
                    difficulty=item["difficulty"],
                    type=item["type"],
                    text=item["text"],
                    image_path=item.get("image_path"),
                    choices=json.dumps(item["choices"], ensure_ascii=False) if item.get("choices") is not None else None,
                    answer=item["answer"],
                    accepted=json.dumps(item["accepted"], ensure_ascii=False) if item.get("accepted") is not None else None,
                    input_hint=item.get("input_hint"),
                    explanation=item["explanation"],
                    source=item.get("source"),
                )
            )
            inserted += 1

        db.commit()

    return inserted, skipped


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Seed quiz questions into the SQLite database.")
    parser.add_argument(
        "json_path",
        nargs="?",
        default=Path(__file__).with_name("sample.json"),
        type=Path,
        help="Path to a JSON array of questions.",
    )
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    json_path = args.json_path.resolve()

    if not json_path.exists():
        parser.error(f"{json_path} does not exist")

    inserted, skipped = seed_questions(json_path)
    print(f"seeded: inserted={inserted} skipped={skipped}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

