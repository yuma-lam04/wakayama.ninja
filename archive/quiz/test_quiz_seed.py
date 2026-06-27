from __future__ import annotations

import json
from pathlib import Path
import shutil
import unittest
from uuid import uuid4

from sqlalchemy import func, select

import api.database as database
from api.seed import seed as seed_module


class QuizSeedTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_root = Path(".test-tmp")
        self.temp_root.mkdir(exist_ok=True)
        self.temp_dir = self.temp_root / uuid4().hex
        self.temp_dir.mkdir()
        self.db_path = self.temp_dir / "quiz.db"
        database.configure_database(self.db_path)
        database.init_database()

    def tearDown(self) -> None:
        if database.engine is not None:
            database.engine.dispose()
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def write_text(self, relative_path: str, content: str) -> Path:
        file_path = self.temp_dir / relative_path
        file_path.parent.mkdir(parents=True, exist_ok=True)
        file_path.write_text(content, encoding="utf-8")
        return file_path

    def build_choice_question(self, text: str) -> dict:
        return {
            "genre": "geography",
            "difficulty": "easy",
            "type": "choice",
            "text": text,
            "image_path": None,
            "choices": ["和歌山市", "田辺市", "海南市", "新宮市"],
            "answer": "和歌山市",
            "accepted": None,
            "input_hint": None,
            "explanation": "和歌山市が県庁所在地。",
            "source": None,
        }

    def test_load_questions_supports_jsonc_comments(self) -> None:
        jsonc_path = self.write_text(
            "questions.jsonc",
            """
// line comment
[
  /* block comment */
  {
    "genre": "geography",
    "difficulty": "easy",
    "type": "choice",
    "text": "和歌山県の県庁所在地はどこ？",
    "image_path": null,
    "choices": ["和歌山市", "田辺市", "海南市", "新宮市"],
    "answer": "和歌山市",
    "accepted": null,
    "input_hint": null,
    "explanation": "和歌山市が県庁所在地。",
    "source": null
  }
]
""".strip(),
        )

        questions = seed_module.load_questions(jsonc_path)
        self.assertEqual(len(questions), 1)
        self.assertEqual(questions[0]["genre"], "geography")

    def test_load_questions_supports_utf8_bom(self) -> None:
        bom_path = self.write_text(
            "bom.json",
            "\ufeff" + json.dumps([self.build_choice_question("BOM対応確認")], ensure_ascii=False, indent=2),
        )

        questions = seed_module.load_questions(bom_path)
        self.assertEqual(len(questions), 1)
        self.assertEqual(questions[0]["text"], "BOM対応確認")

    def test_seed_questions_dry_run_does_not_insert_rows(self) -> None:
        question_path = self.write_text(
            "dry-run.json",
            json.dumps([self.build_choice_question("dry-runの確認問題")], ensure_ascii=False, indent=2),
        )

        inserted, skipped = seed_module.seed_questions(question_path, dry_run=True)
        self.assertEqual((inserted, skipped), (1, 0))

        with database.SessionLocal() as session:
            total = session.scalar(select(func.count()).select_from(database.Question))

        self.assertEqual(total, 0)

    def test_seed_questions_skips_duplicate_genre_and_text_in_same_batch(self) -> None:
        duplicate_path = self.write_text(
            "duplicate.json",
            json.dumps(
                [
                    self.build_choice_question("同一バッチ重複チェック"),
                    self.build_choice_question("同一バッチ重複チェック"),
                ],
                ensure_ascii=False,
                indent=2,
            ),
        )

        inserted, skipped = seed_module.seed_questions(duplicate_path)
        self.assertEqual((inserted, skipped), (1, 1))

        with database.SessionLocal() as session:
            total = session.scalar(select(func.count()).select_from(database.Question))

        self.assertEqual(total, 1)

    def test_seed_questions_supports_directory_batches(self) -> None:
        batch_dir = self.temp_dir / "batches"
        batch_dir.mkdir()

        self.write_text(
            "batches/geography.jsonc",
            json.dumps([self.build_choice_question("地理まとめ投入")], ensure_ascii=False, indent=2),
        )
        self.write_text(
            "batches/history.json",
            json.dumps(
                [
                    {
                        "genre": "history",
                        "difficulty": "easy",
                        "type": "choice",
                        "text": "歴史まとめ投入",
                        "image_path": None,
                        "choices": ["空海", "最澄", "親鸞", "道元"],
                        "answer": "空海",
                        "accepted": None,
                        "input_hint": None,
                        "explanation": "高野山は空海が開いた。",
                        "source": None,
                    }
                ],
                ensure_ascii=False,
                indent=2,
            ),
        )

        inserted, skipped = seed_module.seed_questions(batch_dir)
        self.assertEqual((inserted, skipped), (2, 0))

        with database.SessionLocal() as session:
            total = session.scalar(select(func.count()).select_from(database.Question))

        self.assertEqual(total, 2)


if __name__ == "__main__":
    unittest.main()
