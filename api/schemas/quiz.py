from __future__ import annotations

from enum import Enum

from pydantic import BaseModel, Field


class Mode(str, Enum):
    GENRE = "genre"
    TOUR = "tour"
    ENDLESS = "endless"


class Difficulty(str, Enum):
    EASY = "easy"
    NORMAL = "normal"
    HARD = "hard"
    EXPERT = "expert"


class Genre(str, Enum):
    GEOGRAPHY = "geography"
    HISTORY = "history"
    GOURMET = "gourmet"
    DIALECT = "dialect"
    TOURISM = "tourism"
    PEOPLE = "people"
    NATURE = "nature"
    CULTURE = "culture"
    MIKAN = "mikan"
    WADAI = "wadai"


class QuestionType(str, Enum):
    CHOICE = "choice"
    INPUT = "input"


class StartRequest(BaseModel):
    mode: Mode
    genre: Genre | None = None
    difficulty: Difficulty | None = None


class AnswerRequest(BaseModel):
    session_id: str
    question_id: int
    answer: str = Field(min_length=1, max_length=200)


class RankingRegisterRequest(BaseModel):
    session_id: str
    nickname: str = Field(min_length=1, max_length=20)


class GenreInfo(BaseModel):
    key: str
    name: str
    icon: str
    question_counts: dict[str, int]
    total: int


class GenresResponse(BaseModel):
    genres: list[GenreInfo]


class StartResponse(BaseModel):
    session_id: str
    total_questions: int | None
    mode: str
    genre: str | None
    genre_name: str | None
    difficulty: str | None


class QuestionResponse(BaseModel):
    question_number: int
    total_questions: int | None
    question_id: int
    text: str
    type: QuestionType
    choices: list[str] | None
    image_url: str | None
    input_hint: str | None


class AnswerResponse(BaseModel):
    correct: bool
    correct_answer: str
    explanation: str
    source: str | None
    score: int
    total_answered: int
    is_finished: bool
    game_over: bool


class AnswerDetail(BaseModel):
    question_id: int
    question_text: str
    user_answer: str
    correct_answer: str
    correct: bool
    explanation: str


class ResultResponse(BaseModel):
    mode: str
    genre: str | None
    genre_name: str | None
    difficulty: str | None
    score: int
    total_questions: int | None
    total_answered: int
    answers: list[AnswerDetail]
    share_text: str


class RankingEntry(BaseModel):
    rank: int
    nickname: str
    score: int
    played_at: str


class RankingRegisterResponse(BaseModel):
    registered: bool
    rank: int
    score: int
    total_entries: int


class RankingListResponse(BaseModel):
    rankings: list[RankingEntry]
    total_entries: int
    limit: int
    offset: int

