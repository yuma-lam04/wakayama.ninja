from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

from sqlalchemy import select

try:
    from ..database import Question, SessionLocal, init_database
    from ..services.quiz import DIFFICULTY_ORDER, GENRES
except ImportError:  # pragma: no cover - direct script execution fallback
    API_ROOT = Path(__file__).resolve().parents[1]
    if str(API_ROOT) not in sys.path:
        sys.path.insert(0, str(API_ROOT))

    from database import Question, SessionLocal, init_database  # noqa: E402
    from services.quiz import DIFFICULTY_ORDER, GENRES  # noqa: E402


VALID_TYPES = {"choice", "input"}
VALID_EXTENSIONS = {".json", ".jsonc"}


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


def strip_jsonc_comments(raw_text: str) -> str:
    stripped: list[str] = []
    index = 0
    in_string = False
    escape = False

    while index < len(raw_text):
        char = raw_text[index]
        next_char = raw_text[index + 1] if index + 1 < len(raw_text) else ""

        if in_string:
            stripped.append(char)
            if escape:
                escape = False
            elif char == "\\":
                escape = True
            elif char == '"':
                in_string = False
            index += 1
            continue

        if char == '"':
            in_string = True
            stripped.append(char)
            index += 1
            continue

        if char == "/" and next_char == "/":
            index += 2
            while index < len(raw_text) and raw_text[index] not in "\r\n":
                index += 1
            continue

        if char == "/" and next_char == "*":
            index += 2
            while index + 1 < len(raw_text) and not (raw_text[index] == "*" and raw_text[index + 1] == "/"):
                index += 1
            index += 2 if index + 1 < len(raw_text) else 0
            continue

        stripped.append(char)
        index += 1

    return "".join(stripped)


def load_questions(json_path: Path) -> list[dict]:
    with json_path.open("r", encoding="utf-8-sig") as handle:
        payload = json.loads(strip_jsonc_comments(handle.read()))

    if not isinstance(payload, list):
        raise ValueError("JSON root must be an array")

    for index, item in enumerate(payload):
        if not isinstance(item, dict):
            raise ValueError(f"question[{index}] must be an object")
        validate_question_payload(item, index)

    return payload


def collect_seed_files(target_path: Path) -> list[Path]:
    if target_path.is_dir():
        return sorted(
            path
            for path in target_path.rglob("*")
            if path.is_file() and path.suffix.lower() in VALID_EXTENSIONS
        )

    return [target_path]


def seed_questions_with_report(target_path: Path, dry_run: bool = False) -> tuple[list[tuple[Path, int, int]], int, int]:
    json_paths = collect_seed_files(target_path)
    if not json_paths:
        raise ValueError("JSON/JSONC ファイルが見つかりません。")

    inserted = 0
    skipped = 0
    seen_pairs: set[tuple[str, str]] = set()
    report: list[tuple[Path, int, int]] = []

    init_database()
    with SessionLocal() as db:
        for json_path in json_paths:
            questions = load_questions(json_path)
            file_inserted = 0
            file_skipped = 0

            for item in questions:
                identity = (item["genre"], item["text"])
                if identity in seen_pairs:
                    skipped += 1
                    file_skipped += 1
                    continue

                seen_pairs.add(identity)
                existing = db.scalar(
                    select(Question.id).where(
                        Question.genre == item["genre"],
                        Question.text == item["text"],
                    )
                )
                if existing is not None:
                    skipped += 1
                    file_skipped += 1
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
                file_inserted += 1

            report.append((json_path, file_inserted, file_skipped))

        if dry_run:
            db.rollback()
        else:
            db.commit()

    return report, inserted, skipped


def seed_questions(target_path: Path, dry_run: bool = False) -> tuple[int, int]:
    _, inserted, skipped = seed_questions_with_report(target_path, dry_run=dry_run)
    return inserted, skipped


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Seed quiz questions into the SQLite database.")
    parser.add_argument(
        "json_path",
        nargs="?",
        default=Path(__file__).with_name("sample.json"),
        type=Path,
        help="Path to a JSON/JSONC file or a directory containing batch files.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and count rows without writing to the database.",
    )
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    json_path = args.json_path.resolve()

    if not json_path.exists():
        parser.error(f"{json_path} does not exist")

    prefix = "seeded (dry-run)" if args.dry_run else "seeded"
    report, inserted, skipped = seed_questions_with_report(json_path, dry_run=args.dry_run)

    if len(report) == 1:
        print(f"{prefix}: inserted={inserted} skipped={skipped}")
        return 0

    for file_path, file_inserted, file_skipped in report:
        display_path = file_path.relative_to(json_path) if json_path.is_dir() else file_path.name
        print(f"{prefix}: {display_path} inserted={file_inserted} skipped={file_skipped}")

    print(f"{prefix} total: inserted={inserted} skipped={skipped}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
