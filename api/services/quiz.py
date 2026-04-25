from __future__ import annotations

import json
import random
import unicodedata
import uuid

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

try:
    from ..database import Question, QuizSession, Ranking, SessionAnswer, utc_now_iso
    from ..schemas.quiz import (
        AnswerDetail,
        AnswerRequest,
        AnswerResponse,
        Difficulty,
        GenreInfo,
        GenresResponse,
        Mode,
        QuestionResponse,
        QuestionType,
        RankingEntry,
        RankingListResponse,
        RankingRegisterRequest,
        RankingRegisterResponse,
        ResultResponse,
        StartRequest,
        StartResponse,
    )
except ImportError:  # pragma: no cover - script execution fallback
    from database import Question, QuizSession, Ranking, SessionAnswer, utc_now_iso
    from schemas.quiz import (
        AnswerDetail,
        AnswerRequest,
        AnswerResponse,
        Difficulty,
        GenreInfo,
        GenresResponse,
        Mode,
        QuestionResponse,
        QuestionType,
        RankingEntry,
        RankingListResponse,
        RankingRegisterRequest,
        RankingRegisterResponse,
        ResultResponse,
        StartRequest,
        StartResponse,
    )


QUESTION_SET_SIZE = 10
ACTIVE_STATUS = "active"
FINISHED_STATUS = "finished"
DIFFICULTY_ORDER = (
    Difficulty.EASY.value,
    Difficulty.NORMAL.value,
    Difficulty.HARD.value,
    Difficulty.EXPERT.value,
)
DIFFICULTY_LABELS = {
    Difficulty.EASY.value: "初級",
    Difficulty.NORMAL.value: "中級",
    Difficulty.HARD.value: "上級",
    Difficulty.EXPERT.value: "超上級",
}
GENRES = {
    "geography": {"name": "地理", "icon": "🗺️", "public": True},
    "history": {"name": "歴史", "icon": "📜", "public": True},
    "gourmet": {"name": "グルメ・特産品", "icon": "🍊", "public": True},
    "dialect": {"name": "方言", "icon": "💬", "public": True},
    "tourism": {"name": "観光地", "icon": "⛩️", "public": True},
    "people": {"name": "人物", "icon": "👤", "public": True},
    "nature": {"name": "自然・動植物", "icon": "🌿", "public": True},
    "culture": {"name": "文化・祭り", "icon": "🎭", "public": True},
    "mikan": {"name": "みかん", "icon": "🍊", "public": False},
    "wadai": {"name": "和歌山大学", "icon": "🎓", "public": True},
}
PUBLIC_GENRE_KEYS = tuple(
    genre_key
    for genre_key, meta in GENRES.items()
    if meta.get("public", True)
)


def is_public_genre(genre_key: str | None) -> bool:
    if genre_key is None:
        return False

    return bool(GENRES.get(genre_key, {}).get("public", False))


def parse_json_list(raw_value: str | None) -> list:
    if raw_value is None:
        return []

    try:
        parsed = json.loads(raw_value)
    except json.JSONDecodeError as exc:  # pragma: no cover - defensive guard
        raise HTTPException(status_code=500, detail="DB内のJSONデータが不正です。") from exc

    if not isinstance(parsed, list):  # pragma: no cover - defensive guard
        raise HTTPException(status_code=500, detail="DB内のJSONデータが不正です。")

    return parsed


def get_session_or_404(db: Session, session_id: str) -> QuizSession:
    session = db.get(QuizSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="セッションが存在しません。")
    return session


def get_question_or_404(db: Session, question_id: int) -> Question:
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="問題が存在しません。")
    return question


def finish_session(session: QuizSession) -> None:
    session.status = FINISHED_STATUS
    if session.finished_at is None:
        session.finished_at = utc_now_iso()


def normalize_answer(text: str) -> str:
    normalized = unicodedata.normalize("NFKC", text.strip())
    return normalized.casefold()


def check_choice_answer(user_answer: str, correct_answer: str) -> bool:
    return normalize_answer(user_answer) == normalize_answer(correct_answer)


def check_input_answer(user_answer: str, correct_answer: str, accepted: list[str]) -> bool:
    normalized = normalize_answer(user_answer)
    candidates = [correct_answer, *accepted]
    return any(normalize_answer(candidate) == normalized for candidate in candidates)


def create_question_set(
    db: Session,
    mode: str,
    genre: str | None = None,
    difficulty: str | None = None,
) -> list[int]:
    if mode == Mode.GENRE.value:
        statement = (
            select(Question.id)
            .where(Question.genre == genre, Question.difficulty == difficulty)
            .order_by(func.random())
            .limit(QUESTION_SET_SIZE)
        )
        return list(db.scalars(statement).all())

    if mode == Mode.TOUR.value:
        pools: dict[str, list[int]] = {}
        for genre_key in PUBLIC_GENRE_KEYS:
            statement = (
                select(Question.id)
                .where(Question.genre == genre_key, Question.difficulty == difficulty)
                .order_by(func.random())
            )
            pools[genre_key] = list(db.scalars(statement).all())

        selected_ids: list[int] = []
        while len(selected_ids) < QUESTION_SET_SIZE:
            progressed = False
            for genre_key in PUBLIC_GENRE_KEYS:
                if pools[genre_key]:
                    selected_ids.append(pools[genre_key].pop())
                    progressed = True
                    if len(selected_ids) == QUESTION_SET_SIZE:
                        break
            if not progressed:
                break

        random.shuffle(selected_ids)
        return selected_ids

    if mode == Mode.ENDLESS.value:
        statement = (
            select(Question.id)
            .where(Question.genre.in_(PUBLIC_GENRE_KEYS))
            .order_by(func.random())
        )
        return list(db.scalars(statement).all())

    raise HTTPException(status_code=400, detail="不正なモードです。")


def list_genres(db: Session) -> GenresResponse:
    rows = db.execute(
        select(Question.genre, Question.difficulty, func.count())
        .group_by(Question.genre, Question.difficulty)
        .order_by(Question.genre, Question.difficulty)
    ).all()

    counts = {(genre, difficulty): count for genre, difficulty, count in rows}
    genres: list[GenreInfo] = []

    for genre_key in PUBLIC_GENRE_KEYS:
        meta = GENRES[genre_key]
        question_counts = {
            difficulty: counts.get((genre_key, difficulty), 0)
            for difficulty in DIFFICULTY_ORDER
        }
        genres.append(
            GenreInfo(
                key=genre_key,
                name=meta["name"],
                icon=meta["icon"],
                question_counts=question_counts,
                total=sum(question_counts.values()),
            )
        )

    return GenresResponse(genres=genres)


def start_session(db: Session, payload: StartRequest) -> StartResponse:
    mode = payload.mode.value
    genre: str | None = None
    difficulty: str | None = None

    if payload.mode == Mode.GENRE:
        if payload.genre is None or payload.difficulty is None:
            raise HTTPException(status_code=400, detail="genreモードではgenreとdifficultyが必須です。")
        genre = payload.genre.value
        difficulty = payload.difficulty.value
        if not is_public_genre(genre):
            raise HTTPException(status_code=404, detail="現在公開していないジャンルです。")
    elif payload.mode == Mode.TOUR:
        if payload.difficulty is None:
            raise HTTPException(status_code=400, detail="tourモードではdifficultyが必須です。")
        difficulty = payload.difficulty.value
    elif payload.mode == Mode.ENDLESS:
        genre = None
        difficulty = None
    else:  # pragma: no cover - enum validation should prevent this
        raise HTTPException(status_code=400, detail="不正なモードです。")

    question_ids = create_question_set(db, mode=mode, genre=genre, difficulty=difficulty)
    if not question_ids:
        raise HTTPException(status_code=404, detail="該当する問題がありません。")

    session = QuizSession(
        id=str(uuid.uuid4()),
        mode=mode,
        genre=genre,
        difficulty=difficulty,
        question_ids=json.dumps(question_ids, ensure_ascii=False),
    )
    db.add(session)
    db.commit()

    return StartResponse(
        session_id=session.id,
        total_questions=None if mode == Mode.ENDLESS.value else len(question_ids),
        mode=mode,
        genre=genre,
        genre_name=GENRES[genre]["name"] if mode == Mode.GENRE.value and genre else None,
        difficulty=difficulty,
    )


def get_next_question(db: Session, session_id: str) -> QuestionResponse:
    session = get_session_or_404(db, session_id)
    if session.status != ACTIVE_STATUS:
        raise HTTPException(status_code=400, detail="セッションは既に終了しています。")

    question_ids = parse_json_list(session.question_ids)
    if session.current_index >= len(question_ids):
        finish_session(session)
        db.commit()
        raise HTTPException(status_code=400, detail="全問回答済みです。")

    question = get_question_or_404(db, question_ids[session.current_index])
    choices = None
    if question.type == QuestionType.CHOICE.value:
        choices = parse_json_list(question.choices)
        random.shuffle(choices)

    return QuestionResponse(
        question_number=session.current_index + 1,
        total_questions=None if session.mode == Mode.ENDLESS.value else len(question_ids),
        question_id=question.id,
        text=question.text,
        type=question.type,
        choices=choices,
        image_url=question.image_path,
        input_hint=question.input_hint,
    )


def submit_answer(db: Session, payload: AnswerRequest) -> AnswerResponse:
    session = get_session_or_404(db, payload.session_id)
    if session.status != ACTIVE_STATUS:
        raise HTTPException(status_code=400, detail="セッションは既に終了しています。")

    question_ids = parse_json_list(session.question_ids)
    if session.current_index >= len(question_ids):
        finish_session(session)
        db.commit()
        raise HTTPException(status_code=400, detail="全問回答済みです。")

    if db.scalar(
        select(SessionAnswer.id).where(
            SessionAnswer.session_id == session.id,
            SessionAnswer.question_id == payload.question_id,
        )
    ):
        raise HTTPException(status_code=400, detail="この問題には既に回答済みです。")

    if payload.question_id not in question_ids:
        raise HTTPException(status_code=400, detail="question_id が現在のセッションの出題対象ではありません。")

    current_question_id = question_ids[session.current_index]
    if payload.question_id != current_question_id:
        raise HTTPException(status_code=400, detail="現在の出題問題ではありません。")

    question = get_question_or_404(db, payload.question_id)
    user_answer = payload.answer.strip()
    if not user_answer:
        raise HTTPException(status_code=400, detail="answerは空にできません。")

    if question.type == QuestionType.CHOICE.value:
        is_correct = check_choice_answer(user_answer, question.answer)
    else:
        is_correct = check_input_answer(user_answer, question.answer, parse_json_list(question.accepted))

    db.add(
        SessionAnswer(
            session_id=session.id,
            question_id=question.id,
            user_answer=user_answer,
            is_correct=1 if is_correct else 0,
        )
    )

    session.current_index += 1
    if is_correct:
        session.score += 1

    game_over = session.mode == Mode.ENDLESS.value and not is_correct
    is_finished = game_over or session.current_index >= len(question_ids)
    if is_finished:
        finish_session(session)

    db.commit()

    return AnswerResponse(
        correct=is_correct,
        correct_answer=question.answer,
        explanation=question.explanation,
        source=question.source,
        score=session.score,
        total_answered=session.current_index,
        is_finished=is_finished,
        game_over=game_over,
    )


def build_share_text(session: QuizSession, total_questions: int | None) -> str:
    if session.mode == Mode.GENRE.value:
        genre_name = GENRES[session.genre]["name"] if session.genre else "不明"
        difficulty_label = DIFFICULTY_LABELS.get(session.difficulty or "", session.difficulty or "")
        return (
            f"和歌山クイズ【{genre_name}・{difficulty_label}】"
            f"{session.score}/{total_questions}問正解！ #wakayamaninja https://wakayama.ninja/quiz"
        )

    if session.mode == Mode.TOUR.value:
        difficulty_label = DIFFICULTY_LABELS.get(session.difficulty or "", session.difficulty or "")
        return (
            f"和歌山クイズ【和歌山ツアー・{difficulty_label}】"
            f"{session.score}/{total_questions}問正解！ #wakayamaninja https://wakayama.ninja/quiz"
        )

    return f"和歌山クイズ エンドレスモード {session.score}問連続正解！ #wakayamaninja https://wakayama.ninja/quiz"


def get_result(db: Session, session_id: str) -> ResultResponse:
    session = get_session_or_404(db, session_id)
    question_ids = parse_json_list(session.question_ids)

    rows = db.execute(
        select(SessionAnswer, Question)
        .join(Question, SessionAnswer.question_id == Question.id)
        .where(SessionAnswer.session_id == session.id)
        .order_by(SessionAnswer.id.asc())
    ).all()

    answers = [
        AnswerDetail(
            question_id=question.id,
            question_text=question.text,
            user_answer=answer.user_answer,
            correct_answer=question.answer,
            correct=bool(answer.is_correct),
            explanation=question.explanation,
        )
        for answer, question in rows
    ]

    total_questions = None if session.mode == Mode.ENDLESS.value else len(question_ids)
    return ResultResponse(
        mode=session.mode,
        genre=session.genre,
        genre_name=GENRES[session.genre]["name"] if session.genre else None,
        difficulty=session.difficulty,
        score=session.score,
        total_questions=total_questions,
        total_answered=len(answers),
        answers=answers,
        share_text=build_share_text(session, total_questions),
    )


def register_ranking(db: Session, payload: RankingRegisterRequest) -> RankingRegisterResponse:
    session = get_session_or_404(db, payload.session_id)
    if session.mode != Mode.ENDLESS.value or session.status != FINISHED_STATUS:
        raise HTTPException(status_code=400, detail="終了済みのエンドレスセッションのみ登録できます。")
    if session.score <= 0:
        raise HTTPException(status_code=400, detail="ランキング登録は1問以上正解したセッションのみ可能です。")

    nickname = payload.nickname.strip()
    if not nickname:
        raise HTTPException(status_code=400, detail="nicknameは空白のみにはできません。")

    existing_ranking = db.scalar(select(Ranking.id).where(Ranking.session_id == session.id))
    if existing_ranking is not None:
        raise HTTPException(status_code=409, detail="このセッションは既にランキング登録済みです。")

    ranking = Ranking(session_id=session.id, nickname=nickname, score=session.score)
    db.add(ranking)
    db.commit()
    db.refresh(ranking)

    ordered_ids = list(
        db.scalars(
            select(Ranking.id).order_by(Ranking.score.desc(), Ranking.played_at.asc(), Ranking.id.asc())
        ).all()
    )
    return RankingRegisterResponse(
        registered=True,
        rank=ordered_ids.index(ranking.id) + 1,
        score=session.score,
        total_entries=len(ordered_ids),
    )


def list_rankings(db: Session, limit: int = 20, offset: int = 0) -> RankingListResponse:
    total_entries = db.scalar(select(func.count()).select_from(Ranking)) or 0
    rows = list(
        db.scalars(
            select(Ranking)
            .order_by(Ranking.score.desc(), Ranking.played_at.asc(), Ranking.id.asc())
            .offset(offset)
            .limit(limit)
        ).all()
    )

    rankings = [
        RankingEntry(
            rank=offset + index + 1,
            nickname=row.nickname,
            score=row.score,
            played_at=row.played_at,
        )
        for index, row in enumerate(rows)
    ]

    return RankingListResponse(
        rankings=rankings,
        total_entries=total_entries,
        limit=limit,
        offset=offset,
    )
