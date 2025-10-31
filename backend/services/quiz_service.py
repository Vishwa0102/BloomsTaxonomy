import re
from typing import List, Optional, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from sentence_transformers import SentenceTransformer
import numpy as np
import structlog
from datetime import datetime

from models.quiz import Quiz, QuizCreate, QuizSubmission, QuizAttempt, QuestionScore
from models.question import Question

logger = structlog.get_logger()

class QuizService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.sentence_model = None
        self.sim_high = 0.78
        self.sim_low = 0.4
        self.load_sentence_model()

    def load_sentence_model(self):
        """Load sentence transformer model for answer grading"""
        try:
            model_name = "all-mpnet-base-v2"
            logger.info("Loading sentence transformer model", model=model_name)
            self.sentence_model = SentenceTransformer(model_name)
            logger.info("Sentence transformer model loaded successfully")
        except Exception as e:
            logger.error("Failed to load sentence transformer model", error=str(e))
            raise

    async def create_quiz(self, quiz_data: QuizCreate, user_id: str) -> Quiz:
        """Create a new quiz"""
        try:
            # Validate question IDs exist and belong to user
            question_ids = [ObjectId(qid) for qid in quiz_data.question_ids]
            
            questions_count = await self.db.questions.count_documents({
                "_id": {"$in": question_ids},
                "user_id": ObjectId(user_id)
            })
            
            if questions_count != len(question_ids):
                raise ValueError("Some questions not found or don't belong to user")

            # Create quiz document
            quiz_doc = {
                "user_id": ObjectId(user_id),
                "title": quiz_data.title,
                "description": quiz_data.description,
                "question_ids": question_ids,
                "time_limit": quiz_data.time_limit,
                "shuffle_questions": quiz_data.shuffle_questions,
                "created_at": datetime.utcnow()
            }

            # Insert into database
            result = await self.db.quizzes.insert_one(quiz_doc)
            quiz_doc["_id"] = result.inserted_id

            logger.info("Quiz created successfully", 
                       quiz_id=str(result.inserted_id),
                       question_count=len(question_ids))

            return Quiz(**quiz_doc)

        except Exception as e:
            logger.error("Failed to create quiz", error=str(e))
            raise

    async def get_quiz(self, quiz_id: str, user_id: str) -> Optional[Quiz]:
        """Get quiz by ID"""
        try:
            quiz_data = await self.db.quizzes.find_one({
                "_id": ObjectId(quiz_id),
                "user_id": ObjectId(user_id)
            })
            if quiz_data:
                return Quiz(**quiz_data)
            return None
        except Exception as e:
            logger.error("Failed to get quiz", quiz_id=quiz_id, error=str(e))
            return None

    def calculate_similarity_score(self, student_answer: str, reference_answer: str) -> float:
        """Calculate semantic similarity between student and reference answers"""
        try:
            # Clean and normalize answers
            student_clean = self.clean_text(student_answer)
            reference_clean = self.clean_text(reference_answer)
            
            if not student_clean or not reference_clean:
                return 0.0

            # Generate embeddings
            embeddings = self.sentence_model.encode([student_clean, reference_clean])
            
            # Calculate cosine similarity
            similarity = np.dot(embeddings[0], embeddings[1]) / (
                np.linalg.norm(embeddings[0]) * np.linalg.norm(embeddings[1])
            )
            
            return float(similarity)
            
        except Exception as e:
            logger.error("Failed to calculate similarity score", error=str(e))
            return 0.0

    def calculate_keyword_score(self, student_answer: str, keywords: List[str]) -> float:
        """Calculate keyword overlap score"""
        if not keywords:
            return 0.0
        
        student_words = set(self.clean_text(student_answer).lower().split())
        keyword_set = set([kw.lower() for kw in keywords])
        
        overlap = len(student_words.intersection(keyword_set))
        return min(overlap / len(keyword_set), 1.0)

    def clean_text(self, text: str) -> str:
        """Clean and normalize text for comparison"""
        # Remove extra whitespace and normalize
        text = re.sub(r'\s+', ' ', text.strip())
        # Remove special characters but keep basic punctuation
        text = re.sub(r'[^\w\s.,!?-]', '', text)
        return text

    def check_reasoning_requirement(self, answer: str, difficulty: str) -> Optional[str]:
        """Check if Hard questions have sufficient reasoning"""
        if difficulty != "Hard":
            return None
        
        # Look for reasoning indicators
        reasoning_indicators = [
            'because', 'since', 'therefore', 'thus', 'consequently', 'as a result',
            'due to', 'owing to', 'for this reason', 'this is why', 'explains',
            'leads to', 'causes', 'results in', 'demonstrates', 'shows that',
            'indicates', 'suggests', 'implies', 'proves', 'evidence'
        ]
        
        answer_lower = answer.lower()
        reasoning_count = sum(1 for indicator in reasoning_indicators if indicator in answer_lower)
        
        # Require at least 2 reasoning indicators and minimum length for Hard questions
        if len(answer.split()) < 20 or reasoning_count < 1:
            return "insufficient_reasoning"
        
        return None

    def calculate_final_score(
        self, 
        similarity_score: float, 
        keyword_score: float, 
        difficulty: str,
        reasoning_flag: Optional[str] = None
    ) -> float:
        """Calculate final score based on similarity, keywords, and difficulty"""
        
        # Base score calculation
        if similarity_score >= self.sim_high:
            base_score = 10.0
        elif similarity_score >= self.sim_low:
            # Linear interpolation between sim_low and sim_high
            score_range = self.sim_high - self.sim_low
            similarity_range = similarity_score - self.sim_low
            base_score = 5.0 + (5.0 * similarity_range / score_range)
        else:
            base_score = max(similarity_score * 5.0, 0.0)
        
        # Keyword bonus (up to 2 points)
        keyword_bonus = keyword_score * 2.0
        
        # Combine scores
        total_score = min(base_score + keyword_bonus, 10.0)
        
        # Apply reasoning penalty for Hard questions
        if reasoning_flag == "insufficient_reasoning":
            total_score *= 0.5  # 50% penalty for insufficient reasoning
        
        # Difficulty adjustment
        if difficulty == "Easy":
            total_score *= 1.0  # No adjustment
        elif difficulty == "Medium":
            total_score *= 1.1  # 10% bonus for medium questions
        elif difficulty == "Hard":
            total_score *= 1.2  # 20% bonus for hard questions
        
        return min(total_score, 10.0)

    def generate_explanation(
        self, 
        similarity_score: float, 
        keyword_score: float, 
        final_score: float,
        reasoning_flag: Optional[str] = None
    ) -> str:
        """Generate explanation for the score"""
        
        explanations = []
        
        # Similarity explanation
        if similarity_score >= self.sim_high:
            explanations.append("Excellent semantic match with reference answer.")
        elif similarity_score >= self.sim_low:
            explanations.append("Good semantic similarity to reference answer.")
        else:
            explanations.append("Limited semantic similarity to reference answer.")
        
        # Keyword explanation
        if keyword_score > 0.7:
            explanations.append("Strong keyword coverage.")
        elif keyword_score > 0.3:
            explanations.append("Moderate keyword coverage.")
        else:
            explanations.append("Limited keyword coverage.")
        
        # Reasoning explanation
        if reasoning_flag == "insufficient_reasoning":
            explanations.append("Answer lacks sufficient reasoning and explanation for a Hard question.")
        
        # Overall assessment
        if final_score >= 8.0:
            explanations.append("Excellent answer!")
        elif final_score >= 6.0:
            explanations.append("Good answer with room for improvement.")
        elif final_score >= 4.0:
            explanations.append("Adequate answer but could be more comprehensive.")
        else:
            explanations.append("Answer needs significant improvement.")
        
        return " ".join(explanations)

    async def submit_quiz(self, quiz_id: str, submission: QuizSubmission, user_id: str) -> QuizAttempt:
        """Submit quiz answers and calculate scores"""
        start_time = datetime.utcnow()
        
        try:
            # Get quiz
            quiz = await self.get_quiz(quiz_id, user_id)
            if not quiz:
                raise ValueError("Quiz not found")

            # Get questions
            questions_data = await self.db.questions.find({
                "_id": {"$in": quiz.question_ids}
            }).to_list(None)
            
            questions = {str(q["_id"]): Question(**q) for q in questions_data}
            
            # Validate submission
            submitted_question_ids = {answer.question_id for answer in submission.answers}
            expected_question_ids = {str(qid) for qid in quiz.question_ids}
            
            if submitted_question_ids != expected_question_ids:
                raise ValueError("Submitted answers don't match quiz questions")

            # Grade each answer
            question_scores = []
            total_score = 0.0
            max_total_score = len(submission.answers) * 10.0

            for answer in submission.answers:
                question = questions[answer.question_id]
                
                # Calculate scores
                similarity_score = self.calculate_similarity_score(
                    answer.answer_text, question.reference_answer
                )
                
                keyword_score = self.calculate_keyword_score(
                    answer.answer_text, question.keywords
                )
                
                reasoning_flag = self.check_reasoning_requirement(
                    answer.answer_text, question.difficulty
                )
                
                final_score = self.calculate_final_score(
                    similarity_score, keyword_score, question.difficulty, reasoning_flag
                )
                
                explanation = self.generate_explanation(
                    similarity_score, keyword_score, final_score, reasoning_flag
                )
                
                question_score = QuestionScore(
                    question_id=answer.question_id,
                    question_text=question.question_text,
                    user_answer=answer.answer_text,
                    reference_answer=question.reference_answer,
                    similarity_score=similarity_score,
                    keyword_score=keyword_score,
                    final_score=final_score,
                    bloom_level=question.bloom_level,
                    difficulty=question.difficulty,
                    explanation=explanation,
                    reasoning_flag=reasoning_flag
                )
                
                question_scores.append(question_score)
                total_score += final_score

            # Calculate percentage
            percentage_score = (total_score / max_total_score) * 100

            # Create quiz attempt
            attempt_doc = {
                "user_id": ObjectId(user_id),
                "quiz_id": ObjectId(quiz_id),
                "question_scores": [score.dict() for score in question_scores],
                "total_score": total_score,
                "max_total_score": max_total_score,
                "percentage_score": percentage_score,
                "time_taken": submission.time_taken,
                "submitted_at": datetime.utcnow()
            }

            # Insert into database
            result = await self.db.quiz_attempts.insert_one(attempt_doc)
            attempt_doc["_id"] = result.inserted_id

            # Update user progress
            await self.update_user_progress(user_id, question_scores)

            grading_time = (datetime.utcnow() - start_time).total_seconds()

            logger.info("Quiz graded successfully", 
                       quiz_id=quiz_id,
                       user_id=user_id,
                       total_score=total_score,
                       percentage_score=percentage_score,
                       grading_time=grading_time)

            return QuizAttempt(**attempt_doc)

        except Exception as e:
            logger.error("Failed to submit quiz", quiz_id=quiz_id, error=str(e))
            raise

    async def update_user_progress(self, user_id: str, question_scores: List[QuestionScore]):
        """Update user progress based on quiz results"""
        try:
            # Group scores by Bloom level
            bloom_stats = {}
            for score in question_scores:
                bloom_level = score.bloom_level
                if bloom_level not in bloom_stats:
                    bloom_stats[bloom_level] = {
                        "total_questions": 0,
                        "total_score": 0.0,
                        "correct_answers": 0
                    }
                
                bloom_stats[bloom_level]["total_questions"] += 1
                bloom_stats[bloom_level]["total_score"] += score.final_score
                
                # Consider score >= 6.0 as correct
                if score.final_score >= 6.0:
                    bloom_stats[bloom_level]["correct_answers"] += 1

            # Update progress for each Bloom level
            for bloom_level, stats in bloom_stats.items():
                await self.db.progress.update_one(
                    {
                        "user_id": ObjectId(user_id),
                        "bloom_level": bloom_level
                    },
                    {
                        "$inc": {
                            "total_questions": stats["total_questions"],
                            "correct_answers": stats["correct_answers"],
                            "total_score": stats["total_score"]
                        },
                        "$set": {
                            "last_updated": datetime.utcnow()
                        }
                    },
                    upsert=True
                )

                # Update average score
                progress_doc = await self.db.progress.find_one({
                    "user_id": ObjectId(user_id),
                    "bloom_level": bloom_level
                })
                
                if progress_doc:
                    average_score = progress_doc["total_score"] / progress_doc["total_questions"]
                    await self.db.progress.update_one(
                        {"_id": progress_doc["_id"]},
                        {"$set": {"average_score": average_score}}
                    )

        except Exception as e:
            logger.error("Failed to update user progress", user_id=user_id, error=str(e))
