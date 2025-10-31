import os
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.server_api import ServerApi
import structlog

logger = structlog.get_logger()

class Database:
    client: AsyncIOMotorClient = None
    database = None

db = Database()

async def get_database():
    """Get database instance"""
    return db.database

async def connect_to_mongo():
    """Create database connection"""
    mongodb_url = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
    database_name = os.getenv("DATABASE_NAME", "bloom_taxonomy")
    
    try:
        # Create MongoDB client
        db.client = AsyncIOMotorClient(
            mongodb_url,
            server_api=ServerApi('1'),
            maxPoolSize=10,
            minPoolSize=1,
            maxIdleTimeMS=30000,
            serverSelectionTimeoutMS=5000,
        )
        
        # Get database
        db.database = db.client[database_name]
        
        # Test connection
        await db.client.admin.command('ping')
        logger.info("Successfully connected to MongoDB", database=database_name)
        
        # Create indexes
        await create_indexes()
        
    except Exception as e:
        logger.error("Failed to connect to MongoDB", error=str(e))
        raise

async def close_mongo_connection():
    """Close database connection"""
    if db.client:
        db.client.close()
        logger.info("MongoDB connection closed")

async def create_indexes():
    """Create database indexes for optimal performance"""
    try:
        # Users collection indexes
        await db.database.users.create_index("email", unique=True)
        await db.database.users.create_index("username", unique=True)
        
        # Contents collection indexes
        await db.database.contents.create_index([("user_id", 1), ("created_at", -1)])
        await db.database.contents.create_index("title")
        
        # Questions collection indexes
        await db.database.questions.create_index([("content_id", 1), ("bloom_level", 1)])
        await db.database.questions.create_index([("user_id", 1), ("difficulty", 1)])
        await db.database.questions.create_index("bloom_level")
        await db.database.questions.create_index("difficulty")
        
        # Quizzes collection indexes
        await db.database.quizzes.create_index([("user_id", 1), ("created_at", -1)])
        await db.database.quizzes.create_index("title")
        
        # Quiz attempts collection indexes
        await db.database.quiz_attempts.create_index([("user_id", 1), ("quiz_id", 1)])
        await db.database.quiz_attempts.create_index([("user_id", 1), ("submitted_at", -1)])
        
        # Progress collection indexes
        await db.database.progress.create_index([("user_id", 1), ("bloom_level", 1)], unique=True)
        
        logger.info("Database indexes created successfully")
        
    except Exception as e:
        logger.error("Failed to create database indexes", error=str(e))
        raise
