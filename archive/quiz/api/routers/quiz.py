from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

try:
    from ..database import get_db
    from ..schemas.quiz import (
        AnswerRequest,
        AnswerResponse,
        GenresResponse,
        QuestionResponse,
        RankingListResponse,
        RankingRegisterRequest,
        RankingRegisterResponse,
        ResultResponse,
        StartRequest,
        StartResponse,
    )
    from ..services import quiz as quiz_service
except ImportError:  # pragma: no cover - script execution fallback
    from database import get_db
    from schemas.quiz import (
        AnswerRequest,
        AnswerResponse,
        GenresResponse,
        QuestionResponse,
        RankingListResponse,
        RankingRegisterRequest,
        RankingRegisterResponse,
        ResultResponse,
        StartRequest,
        StartResponse,
    )
    from services import quiz as quiz_service


router = APIRouter(prefix="/api/quiz", tags=["quiz"])


@router.get("/genres", response_model=GenresResponse)
def get_genres(db: Session = Depends(get_db)) -> GenresResponse:
    return quiz_service.list_genres(db)


@router.post("/start", response_model=StartResponse)
def start_quiz(payload: StartRequest, db: Session = Depends(get_db)) -> StartResponse:
    return quiz_service.start_session(db, payload)


@router.get("/question", response_model=QuestionResponse)
def get_question(
    session_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
) -> QuestionResponse:
    return quiz_service.get_next_question(db, session_id)


@router.post("/answer", response_model=AnswerResponse)
def submit_answer(payload: AnswerRequest, db: Session = Depends(get_db)) -> AnswerResponse:
    return quiz_service.submit_answer(db, payload)


@router.get("/result", response_model=ResultResponse)
def get_result(
    session_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
) -> ResultResponse:
    return quiz_service.get_result(db, session_id)


@router.post("/ranking", response_model=RankingRegisterResponse)
def register_ranking(
    payload: RankingRegisterRequest,
    db: Session = Depends(get_db),
) -> RankingRegisterResponse:
    return quiz_service.register_ranking(db, payload)


@router.get("/ranking", response_model=RankingListResponse)
def get_ranking(
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> RankingListResponse:
    return quiz_service.list_rankings(db, limit=limit, offset=offset)

