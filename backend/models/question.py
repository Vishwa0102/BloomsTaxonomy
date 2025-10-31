from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from bson import ObjectId
from models.user import PyObjectId

class QuestionDistribution(BaseModel):
    Easy: int = Field(ge=0)
    Medium: int = Field(ge=0)
    Hard: int = Field(ge=0)

class QuestionGenerate(BaseModel):
    content_id: str
    distribution: QuestionDistribution
    bloom_levels: Optional[List[str]] = Field(
        default=["Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create"]
    )

class QuestionBase(BaseModel):
    question_text: str = Field(..., min_length=10)
    reference_answer: str = Field(..., min_length=5)
    bloom_level: str = Field(..., regex="^(Remember|Understand|Apply|Analyze|Evaluate|Create)$")
    difficulty: str = Field(..., regex="^(Easy|Medium|Hard)$")
    keywords: List[str] = Field(default_factory=list)

class Question(QuestionBase):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    content_id: PyObjectId
    user_id: PyObjectId
    generation_metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class QuestionInDB(Question):
    pass
