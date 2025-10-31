import os
import aiofiles
from typing import List, Optional
from fastapi import UploadFile
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
import PyPDF2
from io import BytesIO
import structlog
from datetime import datetime

from models.content import Content, ContentCreate, ContentInDB

logger = structlog.get_logger()

class ContentService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        self.upload_dir = "uploads"
        os.makedirs(self.upload_dir, exist_ok=True)

    async def extract_text_from_pdf(self, file_content: bytes) -> str:
        """Extract text from PDF file"""
        try:
            pdf_reader = PyPDF2.PdfReader(BytesIO(file_content))
            text = ""
            for page in pdf_reader.pages:
                text += page.extract_text() + "\n"
            return text.strip()
        except Exception as e:
            logger.error("Failed to extract text from PDF", error=str(e))
            raise ValueError("Failed to process PDF file")

    async def extract_text_from_txt(self, file_content: bytes) -> str:
        """Extract text from TXT file"""
        try:
            return file_content.decode('utf-8').strip()
        except UnicodeDecodeError:
            try:
                return file_content.decode('latin-1').strip()
            except Exception as e:
                logger.error("Failed to decode text file", error=str(e))
                raise ValueError("Failed to process text file")

    async def save_file(self, file: UploadFile, user_id: str) -> str:
        """Save uploaded file to disk"""
        file_extension = file.filename.split('.')[-1].lower()
        filename = f"{user_id}_{int(datetime.utcnow().timestamp())}_{file.filename}"
        file_path = os.path.join(self.upload_dir, filename)
        
        async with aiofiles.open(file_path, 'wb') as f:
            content = await file.read()
            await f.write(content)
        
        return file_path

    async def upload_content(
        self, 
        file: UploadFile, 
        title: Optional[str], 
        description: Optional[str], 
        user_id: str
    ) -> Content:
        """Upload and process content file"""
        # Validate file type
        if not file.filename:
            raise ValueError("No file provided")
        
        file_extension = file.filename.split('.')[-1].lower()
        if file_extension not in ['pdf', 'txt']:
            raise ValueError("Only PDF and TXT files are supported")

        # Read file content
        file_content = await file.read()
        file_size = len(file_content)
        
        # Validate file size (max 10MB)
        if file_size > 10 * 1024 * 1024:
            raise ValueError("File size exceeds 10MB limit")

        # Save file
        file_path = await self.save_file(file, user_id)

        # Extract text based on file type
        try:
            if file_extension == 'pdf':
                processed_text = await self.extract_text_from_pdf(file_content)
            else:  # txt
                processed_text = await self.extract_text_from_txt(file_content)
        except Exception as e:
            # Clean up saved file on processing error
            if os.path.exists(file_path):
                os.remove(file_path)
            raise e

        # Calculate word count
        word_count = len(processed_text.split())
        
        if word_count < 50:
            # Clean up saved file
            if os.path.exists(file_path):
                os.remove(file_path)
            raise ValueError("Content must contain at least 50 words")

        # Create content document
        content_data = {
            "user_id": ObjectId(user_id),
            "title": title or file.filename,
            "description": description,
            "content_type": file_extension,
            "filename": file.filename,
            "file_size": file_size,
            "file_path": file_path,
            "processed_text": processed_text,
            "word_count": word_count,
            "processing_status": "completed",
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        # Insert into database
        result = await self.db.contents.insert_one(content_data)
        content_data["_id"] = result.inserted_id

        logger.info("Content uploaded successfully", 
                   content_id=str(result.inserted_id),
                   filename=file.filename,
                   word_count=word_count)

        return Content(**content_data)

    async def get_content(self, content_id: str, user_id: str) -> Optional[Content]:
        """Get content by ID"""
        try:
            content_data = await self.db.contents.find_one({
                "_id": ObjectId(content_id),
                "user_id": ObjectId(user_id)
            })
            if content_data:
                return Content(**content_data)
            return None
        except Exception as e:
            logger.error("Failed to get content", content_id=content_id, error=str(e))
            return None

    async def list_user_content(self, user_id: str) -> List[Content]:
        """List all content for a user"""
        try:
            cursor = self.db.contents.find(
                {"user_id": ObjectId(user_id)}
            ).sort("created_at", -1)
            
            contents = []
            async for content_data in cursor:
                contents.append(Content(**content_data))
            
            return contents
        except Exception as e:
            logger.error("Failed to list user content", user_id=user_id, error=str(e))
            return []

    async def delete_content(self, content_id: str, user_id: str) -> bool:
        """Delete content and associated file"""
        try:
            # Get content first to get file path
            content = await self.get_content(content_id, user_id)
            if not content:
                return False

            # Delete from database
            result = await self.db.contents.delete_one({
                "_id": ObjectId(content_id),
                "user_id": ObjectId(user_id)
            })

            if result.deleted_count > 0:
                # Delete file from disk
                if os.path.exists(content.file_path):
                    os.remove(content.file_path)
                
                logger.info("Content deleted successfully", content_id=content_id)
                return True
            
            return False
        except Exception as e:
            logger.error("Failed to delete content", content_id=content_id, error=str(e))
            return False
