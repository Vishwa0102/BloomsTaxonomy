from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from bson import ObjectId
from models.user import PyObjectId

class QuizCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    question_ids: List[str] = Field(..., min_items=1)
    time_limit: Optional[int] = Field(None, ge=60)  # seconds
    shuffle_questions: bool = True

class Quiz(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    user_id: PyObjectId
    title: str
    description: Optional[str] = None
    question_ids: List[PyObjectId]
    time_limit: Optional[int] = None
    shuffle_questions: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class QuizAnswer(BaseModel):
    question_id: str
    answer_text: str

class QuizSubmission(BaseModel):
    answers: List[QuizAnswer]
    time_taken: Optional[int] = None  # seconds

class QuestionScore(BaseModel):
    question_id: str
    question_text: str
    user_answer: str
    reference_answer: str
    similarity_score: float
    keyword_score: float
    final_score: float
    max_score: float = 10.0
    bloom_level: str
    difficulty: str
    explanation: str
    reasoning_flag: Optional[str] = None  # For Hard questions

class QuizAttempt(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    user_id: PyObjectId
    quiz_id: PyObjectId
    question_scores: List[QuestionScore]
    total_score: float
    max_total_score: float
    percentage_score: float
    time_taken: Optional[int] = None
    submitted_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
