from fastapi import FastAPI, HTTPException, Depends, status, UploadFile, File, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
# Rate limiting imports disabled for development
# from slowapi import Limiter, _rate_limit_exceeded_handler
# from slowapi.util import get_remote_address
# from slowapi.errors import RateLimitExceeded
# from slowapi.middleware import SlowAPIMiddleware
import structlog
import time
from contextlib import asynccontextmanager
from typing import List, Optional, Dict, Any
import os
from dotenv import load_dotenv

from database.connection import get_database, connect_to_mongo, close_mongo_connection
from models.user import User, UserCreate, UserLogin, Token
from models.content import Content, ContentCreate
from models.question import Question, QuestionGenerate, QuestionDistribution
from models.quiz import Quiz, QuizCreate, QuizSubmission, QuizAttempt
from models.progress import Progress, ProgressDashboard
from services.auth_service import AuthService
from services.content_service import ContentService
from services.question_service import QuestionService
from services.quiz_service import QuizService
from services.progress_service import ProgressService
from utils.logging_config import setup_logging

# Load environment variables
load_dotenv()

# Setup logging
logger = setup_logging()

# Rate limiting disabled for development
# limiter = Limiter(key_func=get_remote_address)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    logger.info("Starting Bloom's Taxonomy Q&A Generator API")
    
    # Initialize database connection
    await connect_to_mongo()
    db = await get_database()
    logger.info("Database connection established")
    
    # Initialize services
    app.state.auth_service = AuthService(db)
    app.state.content_service = ContentService(db)
    app.state.question_service = QuestionService(db)
    app.state.quiz_service = QuizService(db)
    app.state.progress_service = ProgressService(db)
    
    logger.info("Services initialized successfully")
    
    yield
    
    # Cleanup
    await close_mongo_connection()
    logger.info("Shutting down Bloom's Taxonomy Q&A Generator API")

# Create FastAPI app
app = FastAPI(
    title="Bloom's Taxonomy Q&A Generator",
    description="AI-powered question generation and grading system based on Bloom's taxonomy",
    version="1.0.0",
    lifespan=lifespan
)

# Rate limiting middleware disabled for development
# app.state.limiter = limiter
# app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
# app.add_middleware(SlowAPIMiddleware)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> User:
    """Get current authenticated user"""
    auth_service = app.state.auth_service
    user = await auth_service.get_current_user(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user

# Health check
@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": time.time()}

# Authentication endpoints
@app.post("/auth/register", response_model=Token)
# @limiter.limit("5/minute")  # Rate limit disabled
async def register(request: Request, user_data: UserCreate):
    """Register a new user"""
    start_time = time.time()
    try:
        auth_service = app.state.auth_service
        token = await auth_service.register_user(user_data)
        
        logger.info("User registered successfully", 
                   email=user_data.email, 
                   duration=time.time() - start_time)
        
        return token
    except Exception as e:
        logger.error("Registration failed", 
                    email=user_data.email, 
                    error=str(e),
                    duration=time.time() - start_time)
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/auth/login", response_model=Token)
# @limiter.limit("10/minute")  # Rate limit disabled
async def login(request: Request, user_credentials: UserLogin):
    """Login user"""
    start_time = time.time()
    try:
        auth_service = app.state.auth_service
        token = await auth_service.authenticate_user(user_credentials)
        
        logger.info("User logged in successfully", 
                   email=user_credentials.email,
                   duration=time.time() - start_time)
        
        return token
    except Exception as e:
        logger.error("Login failed", 
                    email=user_credentials.email, 
                    error=str(e),
                    duration=time.time() - start_time)
        raise HTTPException(status_code=401, detail="Invalid credentials")

@app.post("/auth/refresh", response_model=Token)
async def refresh_token(current_user: User = Depends(get_current_user)):
    """Refresh JWT token"""
    auth_service = app.state.auth_service
    return await auth_service.refresh_token(current_user)

# Content management endpoints
@app.post("/content/upload", response_model=Content)
# @limiter.limit("10/hour")  # Rate limit disabled
async def upload_content(
    request: Request,
    file: UploadFile = File(...),
    title: str = None,
    description: str = None,
    current_user: User = Depends(get_current_user)
):
    """Upload and process content (PDF/TXT)"""
    start_time = time.time()
    try:
        content_service = app.state.content_service
        content = await content_service.upload_content(
            file, title, description, current_user.id
        )
        
        logger.info("Content uploaded successfully", 
                   content_id=str(content.id),
                   filename=file.filename,
                   user_id=str(current_user.id),
                   duration=time.time() - start_time)
        
        return content
    except Exception as e:
        logger.error("Content upload failed", 
                    filename=file.filename,
                    user_id=str(current_user.id),
                    error=str(e),
                    duration=time.time() - start_time)
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/content/list", response_model=List[Content])
async def list_content(current_user: User = Depends(get_current_user)):
    """List user's uploaded content"""
    content_service = app.state.content_service
    return await content_service.list_user_content(current_user.id)

@app.get("/content/{content_id}", response_model=Content)
async def get_content(content_id: str, current_user: User = Depends(get_current_user)):
    """Get content details"""
    content_service = app.state.content_service
    content = await content_service.get_content(content_id, current_user.id)
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")
    return content

# Question generation endpoints
@app.post("/questions/generate", response_model=List[Question])
# @limiter.limit("5/hour")  # Rate limit disabled
async def generate_questions(
    request: Request,
    question_data: QuestionGenerate,
    current_user: User = Depends(get_current_user)
):
    """Generate questions from content"""
    start_time = time.time()
    try:
        question_service = app.state.question_service
        questions = await question_service.generate_questions(
            question_data, current_user.id
        )
        
        logger.info("Questions generated successfully", 
                   content_id=question_data.content_id,
                   question_count=len(questions),
                   user_id=str(current_user.id),
                   duration=time.time() - start_time)
        
        return questions
    except Exception as e:
        logger.error("Question generation failed", 
                    content_id=question_data.content_id,
                    user_id=str(current_user.id),
                    error=str(e),
                    duration=time.time() - start_time)
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/questions/list", response_model=List[Question])
async def list_questions(
    content_id: Optional[str] = None,
    bloom_level: Optional[str] = None,
    difficulty: Optional[str] = None,
    current_user: User = Depends(get_current_user)
):
    """List questions with optional filters"""
    question_service = app.state.question_service
    return await question_service.list_questions(
        current_user.id, content_id, bloom_level, difficulty
    )

@app.get("/questions/{question_id}", response_model=Question)
async def get_question(question_id: str, current_user: User = Depends(get_current_user)):
    """Get question details"""
    question_service = app.state.question_service
    question = await question_service.get_question(question_id, current_user.id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    return question

# Quiz management endpoints
@app.post("/quiz/create", response_model=Quiz)
async def create_quiz(
    quiz_data: QuizCreate,
    current_user: User = Depends(get_current_user)
):
    """Create a new quiz"""
    quiz_service = app.state.quiz_service
    return await quiz_service.create_quiz(quiz_data, current_user.id)

@app.get("/quiz/{quiz_id}", response_model=Quiz)
async def get_quiz(quiz_id: str, current_user: User = Depends(get_current_user)):
    """Get quiz details"""
    quiz_service = app.state.quiz_service
    quiz = await quiz_service.get_quiz(quiz_id, current_user.id)
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    return quiz

@app.post("/quiz/{quiz_id}/submit", response_model=QuizAttempt)
# @limiter.limit("30/hour")  # Rate limit disabled
async def submit_quiz(
    request: Request,
    quiz_id: str,
    submission: QuizSubmission,
    current_user: User = Depends(get_current_user)
):
    """Submit quiz answers and get graded results"""
    start_time = time.time()
    try:
        quiz_service = app.state.quiz_service
        attempt = await quiz_service.submit_quiz(quiz_id, submission, current_user.id)
        
        logger.info("Quiz submitted successfully", 
                   quiz_id=quiz_id,
                   user_id=str(current_user.id),
                   score=attempt.total_score,
                   duration=time.time() - start_time)
        
        return attempt
    except Exception as e:
        logger.error("Quiz submission failed", 
                    quiz_id=quiz_id,
                    user_id=str(current_user.id),
                    error=str(e),
                    duration=time.time() - start_time)
        raise HTTPException(status_code=400, detail=str(e))

# Progress tracking endpoints
@app.get("/progress/dashboard", response_model=ProgressDashboard)
async def get_progress_dashboard(current_user: User = Depends(get_current_user)):
    """Get user progress dashboard"""
    progress_service = app.state.progress_service
    return await progress_service.get_dashboard(current_user.id)

@app.get("/progress/bloom-levels", response_model=Dict[str, Any])
async def get_bloom_level_progress(current_user: User = Depends(get_current_user)):
    """Get progress by Bloom's taxonomy level"""
    progress_service = app.state.progress_service
    return await progress_service.get_bloom_level_progress(current_user.id)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)