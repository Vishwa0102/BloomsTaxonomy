from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from bson import ObjectId
from models.user import PyObjectId

class Progress(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    user_id: PyObjectId
    bloom_level: str = Field(..., regex="^(Remember|Understand|Apply|Analyze|Evaluate|Create)$")
    total_questions: int = Field(default=0, ge=0)
    correct_answers: int = Field(default=0, ge=0)
    total_score: float = Field(default=0.0, ge=0.0)
    average_score: float = Field(default=0.0, ge=0.0)
    last_updated: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class BloomLevelStats(BaseModel):
    bloom_level: str
    total_questions: int
    correct_answers: int
    accuracy_percentage: float
    average_score: float
    difficulty_breakdown: Dict[str, Dict[str, Any]]  # Easy/Medium/Hard stats

class ProgressDashboard(BaseModel):
    user_id: str
    overall_stats: Dict[str, Any]
    bloom_level_stats: List[BloomLevelStats]
    recent_quiz_attempts: List[Dict[str, Any]]
    improvement_trends: Dict[str, List[float]]
    generated_at: datetime = Field(default_factory=datetime.utcnow)
