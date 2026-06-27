from __future__ import annotations

import json
from pathlib import Path
import shutil
import unittest
from uuid import uuid4

from fastapi.testclient import TestClient

import api.database as database
from api.database import Question, SessionLocal
from api.main import app
from api.services import quiz as quiz_service


class QuizApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_root = Path(".test-tmp")
        self.temp_root.mkdir(exist_ok=True)
        self.temp_dir = self.temp_root / uuid4().hex
        self.temp_dir.mkdir()
        self.db_path = self.temp_dir / "quiz.db"
        database.configure_database(self.db_path)
        database.init_database()
        self._seed_questions()
        self.client = TestClient(app)
        self.client.__enter__()

    def tearDown(self) -> None:
        self.client.__exit__(None, None, None)
        if database.engine is not None:
            database.engine.dispose()
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def _seed_questions(self) -> None:
        question_payloads = [
            {
                "genre": "geography",
                "difficulty": "easy",
                "type": "choice",
                "text": "和歌山県の県庁所在地はどこ？",
                "choices": ["和歌山市", "田辺市", "海南市", "新宮市"],
                "answer": "和歌山市",
                "accepted": None,
                "input_hint": None,
                "explanation": "和歌山市が県庁所在地。",
            },
            {
                "genre": "geography",
                "difficulty": "easy",
                "type": "choice",
                "text": "本州最南端の潮岬がある町はどこ？",
                "choices": ["串本町", "白浜町", "那智勝浦町", "すさみ町"],
                "answer": "串本町",
                "accepted": None,
                "input_hint": None,
                "explanation": "潮岬は串本町にある。",
            },
            {
                "genre": "history",
                "difficulty": "easy",
                "type": "choice",
                "text": "高野山を開いた僧侶は誰？",
                "choices": ["空海", "最澄", "親鸞", "道元"],
                "answer": "空海",
                "accepted": None,
                "input_hint": None,
                "explanation": "高野山は空海が開いた。",
            },
            {
                "genre": "gourmet",
                "difficulty": "easy",
                "type": "choice",
                "text": "和歌山ラーメンで有名な味は？",
                "choices": ["豚骨しょうゆ", "味噌", "塩", "担々麺"],
                "answer": "豚骨しょうゆ",
                "accepted": None,
                "input_hint": None,
                "explanation": "和歌山ラーメンは豚骨しょうゆ系で有名。",
            },
            {
                "genre": "dialect",
                "difficulty": "easy",
                "type": "input",
                "text": "和歌山弁で「ものすごく」を意味する言葉は？",
                "choices": None,
                "answer": "やにこい",
                "accepted": ["やにこー"],
                "input_hint": "ひらがなで答えてください",
                "explanation": "やにこいは「ものすごく」。",
            },
            {
                "genre": "tourism",
                "difficulty": "easy",
                "type": "choice",
                "text": "白浜町で有名な温泉は？",
                "choices": ["白浜温泉", "龍神温泉", "勝浦温泉", "花山温泉"],
                "answer": "白浜温泉",
                "accepted": None,
                "input_hint": None,
                "explanation": "白浜町は白浜温泉で有名。",
            },
            {
                "genre": "people",
                "difficulty": "easy",
                "type": "choice",
                "text": "和歌山県出身の作家として知られるのは誰？",
                "choices": ["有吉佐和子", "夏目漱石", "太宰治", "芥川龍之介"],
                "answer": "有吉佐和子",
                "accepted": None,
                "input_hint": None,
                "explanation": "有吉佐和子は和歌山市出身。",
            },
            {
                "genre": "nature",
                "difficulty": "easy",
                "type": "choice",
                "text": "和歌山県を流れる一級河川は？",
                "choices": ["紀の川", "信濃川", "最上川", "利根川"],
                "answer": "紀の川",
                "accepted": None,
                "input_hint": None,
                "explanation": "紀の川は和歌山県を代表する河川。",
            },
            {
                "genre": "culture",
                "difficulty": "easy",
                "type": "choice",
                "text": "紀州東照宮の例祭は？",
                "choices": ["和歌祭", "那智の火祭り", "粉河祭", "お燈まつり"],
                "answer": "和歌祭",
                "accepted": None,
                "input_hint": None,
                "explanation": "紀州東照宮の例祭は和歌祭。",
            },
            {
                "genre": "mikan",
                "difficulty": "easy",
                "type": "choice",
                "text": "和歌山県の名産果物は？",
                "choices": ["みかん", "りんご", "ぶどう", "なし"],
                "answer": "みかん",
                "accepted": None,
                "input_hint": None,
                "explanation": "和歌山県はみかんの名産地。",
            },
            {
                "genre": "wadai",
                "difficulty": "easy",
                "type": "choice",
                "text": "和歌山大学の一般的な略称は？",
                "choices": ["和大", "和学", "歌大", "紀大"],
                "answer": "和大",
                "accepted": None,
                "input_hint": None,
                "explanation": "和歌山大学は和大と略される。",
            },
        ]

        with SessionLocal() as session:
            for payload in question_payloads:
                session.add(
                    Question(
                        genre=payload["genre"],
                        difficulty=payload["difficulty"],
                        type=payload["type"],
                        text=payload["text"],
                        image_path=None,
                        choices=json.dumps(payload["choices"], ensure_ascii=False) if payload["choices"] is not None else None,
                        answer=payload["answer"],
                        accepted=json.dumps(payload["accepted"], ensure_ascii=False) if payload["accepted"] is not None else None,
                        input_hint=payload["input_hint"],
                        explanation=payload["explanation"],
                        source=None,
                    )
                )
            session.commit()

            self.answer_map = {
                question.id: question.answer
                for question in session.query(Question).all()
            }

    def test_genres_endpoint_returns_counts(self) -> None:
        response = self.client.get("/api/quiz/genres")
        self.assertEqual(response.status_code, 200)

        genres = {item["key"]: item for item in response.json()["genres"]}
        self.assertNotIn("mikan", genres)
        self.assertEqual(genres["geography"]["question_counts"]["easy"], 2)
        self.assertEqual(genres["geography"]["total"], 2)
        self.assertEqual(genres["history"]["question_counts"]["easy"], 1)
        self.assertEqual(genres["history"]["question_counts"]["normal"], 0)

    def test_tour_mode_collects_ten_questions(self) -> None:
        with SessionLocal() as session:
            question_ids = quiz_service.create_question_set(session, mode="tour", difficulty="easy")
            selected_genres = {
                row.genre
                for row in session.query(Question).filter(Question.id.in_(question_ids)).all()
            }

        self.assertEqual(len(question_ids), 10)
        self.assertEqual(len(selected_genres), 9)
        self.assertNotIn("mikan", selected_genres)

    def test_hidden_mikan_genre_cannot_start(self) -> None:
        response = self.client.post(
            "/api/quiz/start",
            json={"mode": "genre", "genre": "mikan", "difficulty": "easy"},
        )

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "現在公開していないジャンルです。")

    def test_genre_mode_flow_and_result(self) -> None:
        start = self.client.post(
            "/api/quiz/start",
            json={"mode": "genre", "genre": "geography", "difficulty": "easy"},
        )
        self.assertEqual(start.status_code, 200)
        session_id = start.json()["session_id"]
        self.assertEqual(start.json()["total_questions"], 2)

        asked_ids: list[int] = []
        for expected_index in (1, 2):
            question = self.client.get("/api/quiz/question", params={"session_id": session_id})
            self.assertEqual(question.status_code, 200)
            payload = question.json()
            self.assertEqual(payload["question_number"], expected_index)
            self.assertNotIn("answer", payload)
            asked_ids.append(payload["question_id"])

            answer = self.client.post(
                "/api/quiz/answer",
                json={
                    "session_id": session_id,
                    "question_id": payload["question_id"],
                    "answer": self.answer_map[payload["question_id"]],
                },
            )
            self.assertEqual(answer.status_code, 200)
            if expected_index == 1:
                self.assertFalse(answer.json()["is_finished"])
            else:
                self.assertTrue(answer.json()["is_finished"])

        result = self.client.get("/api/quiz/result", params={"session_id": session_id})
        self.assertEqual(result.status_code, 200)
        payload = result.json()
        self.assertEqual(payload["score"], 2)
        self.assertEqual(payload["total_questions"], 2)
        self.assertEqual(payload["total_answered"], 2)
        self.assertEqual(len(payload["answers"]), 2)
        self.assertIn("和歌山クイズ【地理・初級】2/2問正解！", payload["share_text"])
        self.assertCountEqual([item["question_id"] for item in payload["answers"]], asked_ids)

    def test_endless_ranking_registration_requires_positive_score(self) -> None:
        start = self.client.post("/api/quiz/start", json={"mode": "endless"})
        self.assertEqual(start.status_code, 200)
        session_id = start.json()["session_id"]
        self.assertIsNone(start.json()["total_questions"])

        question = self.client.get("/api/quiz/question", params={"session_id": session_id})
        self.assertEqual(question.status_code, 200)
        question_id = question.json()["question_id"]

        answer = self.client.post(
            "/api/quiz/answer",
            json={"session_id": session_id, "question_id": question_id, "answer": "__wrong__"},
        )
        self.assertEqual(answer.status_code, 200)
        self.assertTrue(answer.json()["is_finished"])
        self.assertTrue(answer.json()["game_over"])
        self.assertEqual(answer.json()["score"], 0)

        register = self.client.post(
            "/api/quiz/ranking",
            json={"session_id": session_id, "nickname": "わかやまん"},
        )
        self.assertEqual(register.status_code, 400)
        self.assertEqual(register.json()["detail"], "ランキング登録は1問以上正解したセッションのみ可能です。")

    def test_endless_ranking_registration_flow(self) -> None:
        start = self.client.post("/api/quiz/start", json={"mode": "endless"})
        self.assertEqual(start.status_code, 200)
        session_id = start.json()["session_id"]

        question = self.client.get("/api/quiz/question", params={"session_id": session_id})
        self.assertEqual(question.status_code, 200)
        first_question_id = question.json()["question_id"]

        answer = self.client.post(
            "/api/quiz/answer",
            json={
                "session_id": session_id,
                "question_id": first_question_id,
                "answer": self.answer_map[first_question_id],
            },
        )
        self.assertEqual(answer.status_code, 200)
        self.assertFalse(answer.json()["is_finished"])
        self.assertEqual(answer.json()["score"], 1)

        question = self.client.get("/api/quiz/question", params={"session_id": session_id})
        self.assertEqual(question.status_code, 200)
        second_question_id = question.json()["question_id"]

        answer = self.client.post(
            "/api/quiz/answer",
            json={"session_id": session_id, "question_id": second_question_id, "answer": "__wrong__"},
        )
        self.assertEqual(answer.status_code, 200)
        self.assertTrue(answer.json()["is_finished"])
        self.assertTrue(answer.json()["game_over"])
        self.assertEqual(answer.json()["score"], 1)

        register = self.client.post(
            "/api/quiz/ranking",
            json={"session_id": session_id, "nickname": "わかやまん"},
        )
        self.assertEqual(register.status_code, 200)
        self.assertEqual(register.json()["registered"], True)
        self.assertEqual(register.json()["rank"], 1)
        self.assertEqual(register.json()["score"], 1)

        rankings = self.client.get("/api/quiz/ranking")
        self.assertEqual(rankings.status_code, 200)
        payload = rankings.json()
        self.assertEqual(payload["total_entries"], 1)
        self.assertEqual(payload["rankings"][0]["nickname"], "わかやまん")
        self.assertEqual(payload["rankings"][0]["score"], 1)


if __name__ == "__main__":
    unittest.main()
