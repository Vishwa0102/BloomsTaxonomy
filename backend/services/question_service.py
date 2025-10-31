import os
import re
import random
from typing import List, Optional, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from transformers import T5ForConditionalGeneration, T5Tokenizer
import torch
import structlog
from datetime import datetime

from models.question import Question, QuestionGenerate, QuestionDistribution
from models.content import Content

logger = structlog.get_logger()

class QuestionService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.model = None
        self.tokenizer = None
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.bloom_levels = ["Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create"]
        self.load_model()

    def load_model(self):
        """Load Flan-T5 model for question generation"""
        try:
            model_name = "google/flan-t5-base"
            logger.info("Loading Flan-T5 model", model=model_name)
            
            self.tokenizer = T5Tokenizer.from_pretrained(model_name)
            self.model = T5ForConditionalGeneration.from_pretrained(model_name)
            self.model.to(self.device)
            self.model.eval()
            
            logger.info("Flan-T5 model loaded successfully")
        except Exception as e:
            logger.error("Failed to load Flan-T5 model", error=str(e))
            raise

    def get_question_generation_prompt(self, text: str, bloom_level: str, difficulty: str) -> str:
        """Generate prompt for question generation based on Bloom's taxonomy level"""
        
        bloom_prompts = {
            "Remember": f"Generate a {difficulty.lower()} factual recall question about the following text that tests memory and recognition of key information:",
            "Understand": f"Generate a {difficulty.lower()} comprehension question about the following text that tests understanding and explanation of concepts:",
            "Apply": f"Generate a {difficulty.lower()} application question about the following text that tests the ability to use knowledge in new situations:",
            "Analyze": f"Generate a {difficulty.lower()} analysis question about the following text that tests the ability to break down information and examine relationships:",
            "Evaluate": f"Generate a {difficulty.lower()} evaluation question about the following text that tests the ability to make judgments and assess value:",
            "Create": f"Generate a {difficulty.lower()} synthesis question about the following text that tests the ability to combine elements and create new ideas:"
        }
        
        base_prompt = bloom_prompts.get(bloom_level, bloom_prompts["Remember"])
        
        if difficulty == "Hard":
            base_prompt += " The question should require detailed reasoning and explanation."
        
        return f"{base_prompt}\n\nText: {text[:1000]}...\n\nQuestion:"

    def get_bloom_classification_prompt(self, question: str) -> str:
        """Generate prompt for classifying question into Bloom's taxonomy level"""
        return f"""Classify this question according to Bloom's taxonomy. Respond with only one word from: Remember, Understand, Apply, Analyze, Evaluate, Create

Question: {question}

Classification:"""

    async def generate_question_with_answer(self, text: str, bloom_level: str, difficulty: str) -> Dict[str, Any]:
        """Generate a single question with reference answer"""
        try:
            # Generate question
            question_prompt = self.get_question_generation_prompt(text, bloom_level, difficulty)
            
            inputs = self.tokenizer.encode(question_prompt, return_tensors="pt", max_length=512, truncation=True)
            inputs = inputs.to(self.device)
            
            with torch.no_grad():
                outputs = self.model.generate(
                    inputs,
                    max_length=150,
                    num_return_sequences=1,
                    temperature=0.7,
                    do_sample=True,
                    pad_token_id=self.tokenizer.eos_token_id
                )
            
            question_text = self.tokenizer.decode(outputs[0], skip_special_tokens=True)
            question_text = question_text.strip()
            
            # Generate reference answer
            answer_prompt = f"Answer this question based on the given text:\n\nText: {text[:800]}...\n\nQuestion: {question_text}\n\nAnswer:"
            
            answer_inputs = self.tokenizer.encode(answer_prompt, return_tensors="pt", max_length=512, truncation=True)
            answer_inputs = answer_inputs.to(self.device)
            
            with torch.no_grad():
                answer_outputs = self.model.generate(
                    answer_inputs,
                    max_length=200,
                    num_return_sequences=1,
                    temperature=0.5,
                    do_sample=True,
                    pad_token_id=self.tokenizer.eos_token_id
                )
            
            reference_answer = self.tokenizer.decode(answer_outputs[0], skip_special_tokens=True)
            reference_answer = reference_answer.strip()
            
            # Verify Bloom level classification
            classification_prompt = self.get_bloom_classification_prompt(question_text)
            class_inputs = self.tokenizer.encode(classification_prompt, return_tensors="pt", max_length=256, truncation=True)
            class_inputs = class_inputs.to(self.device)
            
            with torch.no_grad():
                class_outputs = self.model.generate(
                    class_inputs,
                    max_length=10,
                    num_return_sequences=1,
                    temperature=0.1,
                    do_sample=False,
                    pad_token_id=self.tokenizer.eos_token_id
                )
            
            classified_level = self.tokenizer.decode(class_outputs[0], skip_special_tokens=True).strip()
            
            # Use classified level if it's valid, otherwise keep original
            if classified_level in self.bloom_levels:
                final_bloom_level = classified_level
            else:
                final_bloom_level = bloom_level
            
            # Extract keywords from reference answer
            keywords = self.extract_keywords(reference_answer)
            
            return {
                "question_text": question_text,
                "reference_answer": reference_answer,
                "bloom_level": final_bloom_level,
                "difficulty": difficulty,
                "keywords": keywords,
                "generation_metadata": {
                    "original_bloom_level": bloom_level,
                    "classified_bloom_level": classified_level,
                    "text_length": len(text)
                }
            }
            
        except Exception as e:
            logger.error("Failed to generate question", bloom_level=bloom_level, difficulty=difficulty, error=str(e))
            raise

    def extract_keywords(self, text: str) -> List[str]:
        """Extract keywords from text for grading purposes"""
        # Simple keyword extraction - remove common words and extract meaningful terms
        stop_words = {
            'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
            'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
            'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those'
        }
        
        # Clean and split text
        words = re.findall(r'\b[a-zA-Z]{3,}\b', text.lower())
        keywords = [word for word in words if word not in stop_words]
        
        # Return unique keywords, limited to top 10
        return list(set(keywords))[:10]

    async def generate_questions(self, question_data: QuestionGenerate, user_id: str) -> List[Question]:
        """Generate questions based on content and distribution"""
        start_time = datetime.utcnow()
        
        try:
            # Get content
            content_data = await self.db.contents.find_one({
                "_id": ObjectId(question_data.content_id),
                "user_id": ObjectId(user_id)
            })
            
            if not content_data:
                raise ValueError("Content not found")
            
            content = Content(**content_data)
            
            # Prepare generation plan
            total_questions = question_data.distribution.Easy + question_data.distribution.Medium + question_data.distribution.Hard
            
            if total_questions == 0:
                raise ValueError("At least one question must be requested")
            
            if total_questions > 50:
                raise ValueError("Maximum 50 questions can be generated at once")
            
            # Create generation plan with bloom level distribution
            generation_plan = []
            bloom_levels = question_data.bloom_levels or self.bloom_levels
            
            for difficulty, count in [("Easy", question_data.distribution.Easy), 
                                    ("Medium", question_data.distribution.Medium), 
                                    ("Hard", question_data.distribution.Hard)]:
                if count > 0:
                    # Distribute questions across bloom levels
                    bloom_distribution = self.distribute_across_bloom_levels(count, bloom_levels)
                    for bloom_level, bloom_count in bloom_distribution.items():
                        for _ in range(bloom_count):
                            generation_plan.append((bloom_level, difficulty))
            
            # Shuffle the plan for variety
            random.shuffle(generation_plan)
            
            # Generate questions
            questions = []
            text_chunks = self.split_text_into_chunks(content.processed_text)
            
            for i, (bloom_level, difficulty) in enumerate(generation_plan):
                # Use different text chunks for variety
                text_chunk = text_chunks[i % len(text_chunks)]
                
                try:
                    question_data_dict = await self.generate_question_with_answer(
                        text_chunk, bloom_level, difficulty
                    )
                    
                    # Create question document
                    question_doc = {
                        "content_id": ObjectId(question_data.content_id),
                        "user_id": ObjectId(user_id),
                        "question_text": question_data_dict["question_text"],
                        "reference_answer": question_data_dict["reference_answer"],
                        "bloom_level": question_data_dict["bloom_level"],
                        "difficulty": question_data_dict["difficulty"],
                        "keywords": question_data_dict["keywords"],
                        "generation_metadata": question_data_dict["generation_metadata"],
                        "created_at": datetime.utcnow()
                    }
                    
                    # Insert into database
                    result = await self.db.questions.insert_one(question_doc)
                    question_doc["_id"] = result.inserted_id
                    
                    questions.append(Question(**question_doc))
                    
                except Exception as e:
                    logger.error("Failed to generate individual question", 
                               bloom_level=bloom_level, 
                               difficulty=difficulty, 
                               error=str(e))
                    continue
            
            generation_time = (datetime.utcnow() - start_time).total_seconds()
            
            logger.info("Questions generated successfully", 
                       content_id=question_data.content_id,
                       requested_count=total_questions,
                       generated_count=len(questions),
                       generation_time=generation_time)
            
            return questions
            
        except Exception as e:
            logger.error("Question generation failed", 
                        content_id=question_data.content_id,
                        error=str(e))
            raise

    def distribute_across_bloom_levels(self, total_count: int, bloom_levels: List[str]) -> Dict[str, int]:
        """Distribute questions across Bloom's taxonomy levels"""
        distribution = {}
        base_count = total_count // len(bloom_levels)
        remainder = total_count % len(bloom_levels)
        
        for i, level in enumerate(bloom_levels):
            distribution[level] = base_count + (1 if i < remainder else 0)
        
        return distribution

    def split_text_into_chunks(self, text: str, chunk_size: int = 800) -> List[str]:
        """Split text into chunks for question generation"""
        sentences = text.split('. ')
        chunks = []
        current_chunk = ""
        
        for sentence in sentences:
            if len(current_chunk) + len(sentence) < chunk_size:
                current_chunk += sentence + ". "
            else:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                current_chunk = sentence + ". "
        
        if current_chunk:
            chunks.append(current_chunk.strip())
        
        # Ensure we have at least one chunk
        if not chunks:
            chunks = [text[:chunk_size]]
        
        return chunks

    async def get_question(self, question_id: str, user_id: str) -> Optional[Question]:
        """Get question by ID"""
        try:
            question_data = await self.db.questions.find_one({
                "_id": ObjectId(question_id),
                "user_id": ObjectId(user_id)
            })
            if question_data:
                return Question(**question_data)
            return None
        except Exception as e:
            logger.error("Failed to get question", question_id=question_id, error=str(e))
            return None

    async def list_questions(
        self, 
        user_id: str, 
        content_id: Optional[str] = None,
        bloom_level: Optional[str] = None,
        difficulty: Optional[str] = None
    ) -> List[Question]:
        """List questions with optional filters"""
        try:
            query = {"user_id": ObjectId(user_id)}
            
            if content_id:
                query["content_id"] = ObjectId(content_id)
            if bloom_level:
                query["bloom_level"] = bloom_level
            if difficulty:
                query["difficulty"] = difficulty
            
            cursor = self.db.questions.find(query).sort("created_at", -1)
            
            questions = []
            async for question_data in cursor:
                questions.append(Question(**question_data))
            
            return questions
        except Exception as e:
            logger.error("Failed to list questions", user_id=user_id, error=str(e))
            return []
