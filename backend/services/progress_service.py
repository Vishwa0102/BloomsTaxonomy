from typing import List, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
import structlog
from datetime import datetime, timedelta

from models.progress import Progress, ProgressDashboard, BloomLevelStats

logger = structlog.get_logger()

class ProgressService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.bloom_levels = ["Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create"]

    async def get_dashboard(self, user_id: str) -> ProgressDashboard:
        """Get comprehensive progress dashboard for user"""
        try:
            # Get overall stats
            overall_stats = await self.get_overall_stats(user_id)
            
            # Get Bloom level stats
            bloom_level_stats = await self.get_bloom_level_stats(user_id)
            
            # Get recent quiz attempts
            recent_attempts = await self.get_recent_quiz_attempts(user_id)
            
            # Get improvement trends
            improvement_trends = await self.get_improvement_trends(user_id)
            
            return ProgressDashboard(
                user_id=user_id,
                overall_stats=overall_stats,
                bloom_level_stats=bloom_level_stats,
                recent_quiz_attempts=recent_attempts,
                improvement_trends=improvement_trends
            )
            
        except Exception as e:
            logger.error("Failed to get progress dashboard", user_id=user_id, error=str(e))
            raise

    async def get_overall_stats(self, user_id: str) -> Dict[str, Any]:
        """Get overall user statistics"""
        try:
            # Aggregate progress across all Bloom levels
            pipeline = [
                {"$match": {"user_id": ObjectId(user_id)}},
                {"$group": {
                    "_id": None,
                    "total_questions": {"$sum": "$total_questions"},
                    "correct_answers": {"$sum": "$correct_answers"},
                    "total_score": {"$sum": "$total_score"},
                    "bloom_levels_attempted": {"$sum": 1}
                }}
            ]
            
            result = await self.db.progress.aggregate(pipeline).to_list(1)
            
            if result:
                stats = result[0]
                accuracy = (stats["correct_answers"] / stats["total_questions"] * 100) if stats["total_questions"] > 0 else 0
                average_score = (stats["total_score"] / stats["total_questions"]) if stats["total_questions"] > 0 else 0
                
                return {
                    "total_questions_attempted": stats["total_questions"],
                    "total_correct_answers": stats["correct_answers"],
                    "overall_accuracy_percentage": round(accuracy, 2),
                    "overall_average_score": round(average_score, 2),
                    "bloom_levels_attempted": stats["bloom_levels_attempted"],
                    "total_bloom_levels": len(self.bloom_levels)
                }
            else:
                return {
                    "total_questions_attempted": 0,
                    "total_correct_answers": 0,
                    "overall_accuracy_percentage": 0.0,
                    "overall_average_score": 0.0,
                    "bloom_levels_attempted": 0,
                    "total_bloom_levels": len(self.bloom_levels)
                }
                
        except Exception as e:
            logger.error("Failed to get overall stats", user_id=user_id, error=str(e))
            return {}

    async def get_bloom_level_stats(self, user_id: str) -> List[BloomLevelStats]:
        """Get detailed statistics for each Bloom level"""
        try:
            stats = []
            
            for bloom_level in self.bloom_levels:
                # Get progress for this Bloom level
                progress_doc = await self.db.progress.find_one({
                    "user_id": ObjectId(user_id),
                    "bloom_level": bloom_level
                })
                
                if progress_doc:
                    progress = Progress(**progress_doc)
                    accuracy = (progress.correct_answers / progress.total_questions * 100) if progress.total_questions > 0 else 0
                    
                    # Get difficulty breakdown
                    difficulty_breakdown = await self.get_difficulty_breakdown(user_id, bloom_level)
                    
                    stats.append(BloomLevelStats(
                        bloom_level=bloom_level,
                        total_questions=progress.total_questions,
                        correct_answers=progress.correct_answers,
                        accuracy_percentage=round(accuracy, 2),
                        average_score=round(progress.average_score, 2),
                        difficulty_breakdown=difficulty_breakdown
                    ))
                else:
                    stats.append(BloomLevelStats(
                        bloom_level=bloom_level,
                        total_questions=0,
                        correct_answers=0,
                        accuracy_percentage=0.0,
                        average_score=0.0,
                        difficulty_breakdown={"Easy": {}, "Medium": {}, "Hard": {}}
                    ))
            
            return stats
            
        except Exception as e:
            logger.error("Failed to get Bloom level stats", user_id=user_id, error=str(e))
            return []

    async def get_difficulty_breakdown(self, user_id: str, bloom_level: str) -> Dict[str, Dict[str, Any]]:
        """Get difficulty breakdown for a specific Bloom level"""
        try:
            pipeline = [
                {
                    "$match": {
                        "user_id": ObjectId(user_id)
                    }
                },
                {
                    "$unwind": "$question_scores"
                },
                {
                    "$match": {
                        "question_scores.bloom_level": bloom_level
                    }
                },
                {
                    "$group": {
                        "_id": "$question_scores.difficulty",
                        "total_questions": {"$sum": 1},
                        "total_score": {"$sum": "$question_scores.final_score"},
                        "correct_answers": {
                            "$sum": {
                                "$cond": [{"$gte": ["$question_scores.final_score", 6.0]}, 1, 0]
                            }
                        }
                    }
                }
            ]
            
            results = await self.db.quiz_attempts.aggregate(pipeline).to_list(None)
            
            breakdown = {"Easy": {}, "Medium": {}, "Hard": {}}
            
            for result in results:
                difficulty = result["_id"]
                total_questions = result["total_questions"]
                accuracy = (result["correct_answers"] / total_questions * 100) if total_questions > 0 else 0
                average_score = (result["total_score"] / total_questions) if total_questions > 0 else 0
                
                breakdown[difficulty] = {
                    "total_questions": total_questions,
                    "correct_answers": result["correct_answers"],
                    "accuracy_percentage": round(accuracy, 2),
                    "average_score": round(average_score, 2)
                }
            
            return breakdown
            
        except Exception as e:
            logger.error("Failed to get difficulty breakdown", 
                        user_id=user_id, 
                        bloom_level=bloom_level, 
                        error=str(e))
            return {"Easy": {}, "Medium": {}, "Hard": {}}

    async def get_recent_quiz_attempts(self, user_id: str, limit: int = 10) -> List[Dict[str, Any]]:
        """Get recent quiz attempts"""
        try:
            pipeline = [
                {"$match": {"user_id": ObjectId(user_id)}},
                {"$sort": {"submitted_at": -1}},
                {"$limit": limit},
                {
                    "$lookup": {
                        "from": "quizzes",
                        "localField": "quiz_id",
                        "foreignField": "_id",
                        "as": "quiz_info"
                    }
                },
                {
                    "$project": {
                        "quiz_title": {"$arrayElemAt": ["$quiz_info.title", 0]},
                        "total_score": 1,
                        "max_total_score": 1,
                        "percentage_score": 1,
                        "time_taken": 1,
                        "submitted_at": 1,
                        "question_count": {"$size": "$question_scores"}
                    }
                }
            ]
            
            results = await self.db.quiz_attempts.aggregate(pipeline).to_list(limit)
            
            attempts = []
            for result in results:
                attempts.append({
                    "quiz_title": result.get("quiz_title", "Unknown Quiz"),
                    "total_score": round(result["total_score"], 2),
                    "max_total_score": result["max_total_score"],
                    "percentage_score": round(result["percentage_score"], 2),
                    "question_count": result["question_count"],
                    "time_taken": result.get("time_taken"),
                    "submitted_at": result["submitted_at"].isoformat()
                })
            
            return attempts
            
        except Exception as e:
            logger.error("Failed to get recent quiz attempts", user_id=user_id, error=str(e))
            return []

    async def get_improvement_trends(self, user_id: str) -> Dict[str, List[float]]:
        """Get improvement trends over time"""
        try:
            # Get quiz attempts from last 30 days
            thirty_days_ago = datetime.utcnow() - timedelta(days=30)
            
            pipeline = [
                {
                    "$match": {
                        "user_id": ObjectId(user_id),
                        "submitted_at": {"$gte": thirty_days_ago}
                    }
                },
                {
                    "$sort": {"submitted_at": 1}
                },
                {
                    "$project": {
                        "percentage_score": 1,
                        "submitted_at": 1,
                        "question_scores": 1
                    }
                }
            ]
            
            results = await self.db.quiz_attempts.aggregate(pipeline).to_list(None)
            
            trends = {
                "overall_scores": [],
                "bloom_level_trends": {level: [] for level in self.bloom_levels}
            }
            
            for result in results:
                # Overall score trend
                trends["overall_scores"].append(result["percentage_score"])
                
                # Bloom level trends
                bloom_scores = {level: [] for level in self.bloom_levels}
                for question_score in result["question_scores"]:
                    bloom_level = question_score["bloom_level"]
                    if bloom_level in bloom_scores:
                        bloom_scores[bloom_level].append(question_score["final_score"])
                
                # Calculate average for each Bloom level in this attempt
                for bloom_level, scores in bloom_scores.items():
                    if scores:
                        avg_score = sum(scores) / len(scores)
                        trends["bloom_level_trends"][bloom_level].append(avg_score)
                    else:
                        # If no questions for this Bloom level, don't add a data point
                        pass
            
            return trends
            
        except Exception as e:
            logger.error("Failed to get improvement trends", user_id=user_id, error=str(e))
            return {"overall_scores": [], "bloom_level_trends": {}}

    async def get_bloom_level_progress(self, user_id: str) -> Dict[str, Any]:
        """Get progress specifically by Bloom's taxonomy level"""
        try:
            progress_data = {}
            
            for bloom_level in self.bloom_levels:
                progress_doc = await self.db.progress.find_one({
                    "user_id": ObjectId(user_id),
                    "bloom_level": bloom_level
                })
                
                if progress_doc:
                    progress = Progress(**progress_doc)
                    accuracy = (progress.correct_answers / progress.total_questions * 100) if progress.total_questions > 0 else 0
                    
                    progress_data[bloom_level] = {
                        "total_questions": progress.total_questions,
                        "correct_answers": progress.correct_answers,
                        "accuracy_percentage": round(accuracy, 2),
                        "average_score": round(progress.average_score, 2),
                        "last_updated": progress.last_updated.isoformat()
                    }
                else:
                    progress_data[bloom_level] = {
                        "total_questions": 0,
                        "correct_answers": 0,
                        "accuracy_percentage": 0.0,
                        "average_score": 0.0,
                        "last_updated": None
                    }
            
            return progress_data
            
        except Exception as e:
            logger.error("Failed to get Bloom level progress", user_id=user_id, error=str(e))
            return {}
