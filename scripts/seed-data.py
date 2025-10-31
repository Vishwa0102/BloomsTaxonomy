#!/usr/bin/env python3
"""
Seed script to populate the database with sample data for testing
"""

import asyncio
import os
import sys
from datetime import datetime
from pathlib import Path

# Add the backend directory to the Python path
backend_dir = Path(__file__).parent.parent / "backend"
sys.path.insert(0, str(backend_dir))

from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from bson import ObjectId

# Database configuration
MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://admin:password123@localhost:27017/bloom_taxonomy?authSource=admin")
DATABASE_NAME = "bloom_taxonomy"

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def create_sample_users(db):
    """Create sample users"""
    users = [
        {
            "email": "demo@example.com",
            "username": "demo_user",
            "full_name": "Demo User",
            "hashed_password": pwd_context.hash("demo123"),
            "is_active": True,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        },
        {
            "email": "teacher@example.com",
            "username": "teacher",
            "full_name": "Teacher Demo",
            "hashed_password": pwd_context.hash("teacher123"),
            "is_active": True,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        },
        {
            "email": "student@example.com",
            "username": "student",
            "full_name": "Student Demo",
            "hashed_password": pwd_context.hash("student123"),
            "is_active": True,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }
    ]
    
    for user in users:
        existing = await db.users.find_one({"email": user["email"]})
        if not existing:
            result = await db.users.insert_one(user)
            print(f"Created user: {user['email']} with ID: {result.inserted_id}")
        else:
            print(f"User already exists: {user['email']}")
    
    return await db.users.find().to_list(None)

async def create_sample_content(db, users):
    """Create sample content"""
    demo_user = next(user for user in users if user["email"] == "demo@example.com")
    
    sample_contents = [
        {
            "user_id": demo_user["_id"],
            "title": "Introduction to Machine Learning",
            "description": "Basic concepts and principles of machine learning",
            "content_type": "txt",
            "filename": "ml_intro.txt",
            "file_size": 2048,
            "file_path": "uploads/sample_ml_intro.txt",
            "processed_text": """Machine Learning is a subset of artificial intelligence that focuses on the development of algorithms and statistical models that enable computer systems to improve their performance on a specific task through experience. 

Key concepts in machine learning include:

1. Supervised Learning: Learning with labeled examples where the algorithm learns to map inputs to outputs based on training data.

2. Unsupervised Learning: Finding patterns in data without labeled examples, such as clustering and dimensionality reduction.

3. Reinforcement Learning: Learning through interaction with an environment, receiving rewards or penalties for actions.

4. Neural Networks: Computing systems inspired by biological neural networks, consisting of interconnected nodes that process information.

5. Deep Learning: A subset of machine learning using neural networks with multiple layers to model and understand complex patterns.

Applications of machine learning include image recognition, natural language processing, recommendation systems, autonomous vehicles, and medical diagnosis. The field continues to evolve rapidly with new techniques and applications being developed regularly.""",
            "word_count": 156,
            "processing_status": "completed",
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        },
        {
            "user_id": demo_user["_id"],
            "title": "Photosynthesis Process",
            "description": "The process by which plants convert light energy into chemical energy",
            "content_type": "txt",
            "filename": "photosynthesis.txt",
            "file_size": 1536,
            "file_path": "uploads/sample_photosynthesis.txt",
            "processed_text": """Photosynthesis is the biological process by which plants, algae, and certain bacteria convert light energy from the sun into chemical energy stored in glucose molecules. This process is fundamental to life on Earth as it produces oxygen and serves as the primary source of energy for most ecosystems.

The process occurs in two main stages:

Light-dependent reactions (Photo): These occur in the thylakoid membranes of chloroplasts. Chlorophyll absorbs light energy, which is used to split water molecules, releasing oxygen as a byproduct and generating ATP and NADPH.

Light-independent reactions (Synthesis): Also known as the Calvin cycle, these reactions occur in the stroma of chloroplasts. Carbon dioxide from the atmosphere is fixed into organic molecules using the ATP and NADPH produced in the light-dependent reactions.

The overall equation for photosynthesis is:
6CO2 + 6H2O + light energy → C6H12O6 + 6O2

Factors affecting photosynthesis include light intensity, carbon dioxide concentration, temperature, and water availability. Understanding photosynthesis is crucial for agriculture, environmental science, and developing sustainable energy solutions.""",
            "word_count": 178,
            "processing_status": "completed",
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }
    ]
    
    content_ids = []
    for content in sample_contents:
        existing = await db.contents.find_one({"title": content["title"], "user_id": content["user_id"]})
        if not existing:
            result = await db.contents.insert_one(content)
            content_ids.append(result.inserted_id)
            print(f"Created content: {content['title']} with ID: {result.inserted_id}")
        else:
            content_ids.append(existing["_id"])
            print(f"Content already exists: {content['title']}")
    
    return content_ids

async def create_sample_questions(db, users, content_ids):
    """Create sample questions"""
    demo_user = next(user for user in users if user["email"] == "demo@example.com")
    
    sample_questions = [
        # Machine Learning Questions
        {
            "content_id": content_ids[0],
            "user_id": demo_user["_id"],
            "question_text": "What is machine learning?",
            "reference_answer": "Machine learning is a subset of artificial intelligence that focuses on developing algorithms and statistical models that enable computer systems to improve their performance on specific tasks through experience.",
            "bloom_level": "Remember",
            "difficulty": "Easy",
            "keywords": ["machine learning", "artificial intelligence", "algorithms", "experience"],
            "generation_metadata": {"sample_data": True},
            "created_at": datetime.utcnow()
        },
        {
            "content_id": content_ids[0],
            "user_id": demo_user["_id"],
            "question_text": "Explain the difference between supervised and unsupervised learning.",
            "reference_answer": "Supervised learning uses labeled examples to learn mappings from inputs to outputs, while unsupervised learning finds patterns in data without labeled examples, such as clustering and dimensionality reduction.",
            "bloom_level": "Understand",
            "difficulty": "Medium",
            "keywords": ["supervised", "unsupervised", "labeled", "patterns", "clustering"],
            "generation_metadata": {"sample_data": True},
            "created_at": datetime.utcnow()
        },
        {
            "content_id": content_ids[0],
            "user_id": demo_user["_id"],
            "question_text": "How would you apply reinforcement learning to develop an autonomous vehicle system?",
            "reference_answer": "Reinforcement learning could be applied to autonomous vehicles by having the system learn through interaction with driving environments, receiving rewards for safe driving behaviors and penalties for unsafe actions, gradually improving its decision-making capabilities.",
            "bloom_level": "Apply",
            "difficulty": "Hard",
            "keywords": ["reinforcement learning", "autonomous vehicle", "rewards", "penalties", "decision-making"],
            "generation_metadata": {"sample_data": True},
            "created_at": datetime.utcnow()
        },
        # Photosynthesis Questions
        {
            "content_id": content_ids[1],
            "user_id": demo_user["_id"],
            "question_text": "What is photosynthesis?",
            "reference_answer": "Photosynthesis is the biological process by which plants, algae, and certain bacteria convert light energy from the sun into chemical energy stored in glucose molecules.",
            "bloom_level": "Remember",
            "difficulty": "Easy",
            "keywords": ["photosynthesis", "plants", "light energy", "chemical energy", "glucose"],
            "generation_metadata": {"sample_data": True},
            "created_at": datetime.utcnow()
        },
        {
            "content_id": content_ids[1],
            "user_id": demo_user["_id"],
            "question_text": "Analyze the relationship between the light-dependent and light-independent reactions in photosynthesis.",
            "reference_answer": "The light-dependent reactions produce ATP and NADPH using light energy, which are then used in the light-independent reactions (Calvin cycle) to fix carbon dioxide into organic molecules. This creates a dependency where the products of the first stage fuel the second stage.",
            "bloom_level": "Analyze",
            "difficulty": "Hard",
            "keywords": ["light-dependent", "light-independent", "ATP", "NADPH", "Calvin cycle", "carbon dioxide"],
            "generation_metadata": {"sample_data": True},
            "created_at": datetime.utcnow()
        }
    ]
    
    question_ids = []
    for question in sample_questions:
        result = await db.questions.insert_one(question)
        question_ids.append(result.inserted_id)
        print(f"Created question: {question['question_text'][:50]}... with ID: {result.inserted_id}")
    
    return question_ids

async def create_sample_quiz(db, users, question_ids):
    """Create a sample quiz"""
    demo_user = next(user for user in users if user["email"] == "demo@example.com")
    
    sample_quiz = {
        "user_id": demo_user["_id"],
        "title": "Introduction to Science and Technology",
        "description": "A sample quiz covering basic concepts in machine learning and photosynthesis",
        "question_ids": question_ids,
        "time_limit": 1800,  # 30 minutes
        "shuffle_questions": True,
        "created_at": datetime.utcnow()
    }
    
    existing = await db.quizzes.find_one({"title": sample_quiz["title"], "user_id": sample_quiz["user_id"]})
    if not existing:
        result = await db.quizzes.insert_one(sample_quiz)
        print(f"Created quiz: {sample_quiz['title']} with ID: {result.inserted_id}")
        return result.inserted_id
    else:
        print(f"Quiz already exists: {sample_quiz['title']}")
        return existing["_id"]

async def create_sample_progress(db, users):
    """Create sample progress data"""
    demo_user = next(user for user in users if user["email"] == "demo@example.com")
    
    bloom_levels = ["Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create"]
    
    for i, bloom_level in enumerate(bloom_levels):
        progress = {
            "user_id": demo_user["_id"],
            "bloom_level": bloom_level,
            "total_questions": (i + 1) * 2,
            "correct_answers": i + 1,
            "total_score": (i + 1) * 15.5,
            "average_score": 7.75,
            "last_updated": datetime.utcnow()
        }
        
        existing = await db.progress.find_one({"user_id": progress["user_id"], "bloom_level": progress["bloom_level"]})
        if not existing:
            result = await db.progress.insert_one(progress)
            print(f"Created progress for {bloom_level}: {result.inserted_id}")
        else:
            print(f"Progress already exists for {bloom_level}")

async def main():
    """Main function to seed the database"""
    print("Starting database seeding...")
    
    # Connect to MongoDB
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DATABASE_NAME]
    
    try:
        # Test connection
        await client.admin.command('ping')
        print("Connected to MongoDB successfully")
        
        # Create sample data
        users = await create_sample_users(db)
        content_ids = await create_sample_content(db, users)
        question_ids = await create_sample_questions(db, users, content_ids)
        quiz_id = await create_sample_quiz(db, users, question_ids)
        await create_sample_progress(db, users)
        
        print("\nDatabase seeding completed successfully!")
        print("\nSample login credentials:")
        print("Email: demo@example.com, Password: demo123")
        print("Email: teacher@example.com, Password: teacher123")
        print("Email: student@example.com, Password: student123")
        
    except Exception as e:
        print(f"Error seeding database: {e}")
    finally:
        client.close()

if __name__ == "__main__":
    asyncio.run(main())
