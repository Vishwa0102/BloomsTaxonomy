import os
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
import bcrypt
from motor.motor_asyncio import AsyncIOMotorDatabase
import structlog

from models.user import User, UserCreate, UserLogin, UserInDB, Token

logger = structlog.get_logger()

class AuthService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.db = db
        # Use simpler bcrypt configuration to avoid version issues
        self.pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
        self.secret_key = os.getenv("JWT_SECRET_KEY", "your-secret-key-change-in-production")
        self.algorithm = os.getenv("JWT_ALGORITHM", "HS256")
        self.access_token_expire_minutes = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "30"))

    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        """Verify a password against its hash"""
        # Truncate password to 72 bytes to match hashing behavior
        if len(plain_password.encode('utf-8')) > 72:
            plain_password = plain_password.encode('utf-8')[:72].decode('utf-8', errors='ignore')
        
        try:
            # Try passlib first
            return self.pwd_context.verify(plain_password, hashed_password)
        except Exception as e:
            logger.warning("Passlib verification failed, trying direct bcrypt", error=str(e))
            try:
                # Fallback to direct bcrypt verification
                password_bytes = plain_password.encode('utf-8')
                hashed_bytes = hashed_password.encode('utf-8')
                return bcrypt.checkpw(password_bytes, hashed_bytes)
            except Exception as e2:
                logger.error("Both password verification methods failed", 
                           passlib_error=str(e), bcrypt_error=str(e2))
                return False

    def get_password_hash(self, password: str) -> str:
        """Hash a password"""
        # Ensure password is a string and handle encoding properly
        if not isinstance(password, str):
            password = str(password)
        
        # Log password processing (without sensitive data)
        logger.info("Processing password for hashing", 
                   password_length=len(password), 
                   password_bytes=len(password.encode('utf-8')))
        
        # Ensure password is within bcrypt limits (72 bytes)
        password_bytes = password.encode('utf-8')
        if len(password_bytes) > 72:
            logger.warning("Password too long, truncating", original_length=len(password_bytes))
            # Truncate at byte level, then decode back to string
            password = password_bytes[:72].decode('utf-8', errors='ignore')
        
        # Additional safety: ensure password is not empty after processing
        if not password:
            raise ValueError("Password cannot be empty after processing")
        
        try:
            # Use a simple approach - just hash the string directly
            hashed = self.pwd_context.hash(password)
            logger.info("Password hashed successfully")
            return hashed
        except Exception as e:
            logger.error("Passlib password hashing failed", 
                        error=str(e), 
                        error_type=type(e).__name__,
                        password_length=len(password),
                        password_bytes_length=len(password.encode('utf-8')))
            
            # Try direct bcrypt as fallback
            try:
                logger.info("Trying direct bcrypt as fallback")
                password_bytes = password.encode('utf-8')
                salt = bcrypt.gensalt()
                hashed_bytes = bcrypt.hashpw(password_bytes, salt)
                hashed_str = hashed_bytes.decode('utf-8')
                logger.info("Direct bcrypt hashing successful")
                return hashed_str
            except Exception as e2:
                logger.error("Direct bcrypt hashing also failed", error=str(e2))
                raise ValueError(f"Unable to hash password with any method: passlib={str(e)}, bcrypt={str(e2)}")

    def create_access_token(self, data: dict, expires_delta: Optional[timedelta] = None) -> str:
        """Create JWT access token"""
        to_encode = data.copy()
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(minutes=self.access_token_expire_minutes)
        
        to_encode.update({"exp": expire})
        encoded_jwt = jwt.encode(to_encode, self.secret_key, algorithm=self.algorithm)
        return encoded_jwt

    async def get_user_by_email(self, email: str) -> Optional[UserInDB]:
        """Get user by email"""
        user_data = await self.db.users.find_one({"email": email})
        if user_data:
            return UserInDB(**user_data)
        return None

    async def get_user_by_username(self, username: str) -> Optional[UserInDB]:
        """Get user by username"""
        user_data = await self.db.users.find_one({"username": username})
        if user_data:
            return UserInDB(**user_data)
        return None

    async def create_user(self, user_create: UserCreate) -> UserInDB:
        """Create a new user"""
        # Check if user already exists
        existing_user = await self.get_user_by_email(user_create.email)
        if existing_user:
            raise ValueError("Email already registered")
        
        existing_username = await self.get_user_by_username(user_create.username)
        if existing_username:
            raise ValueError("Username already taken")

        # Create user document
        user_dict = user_create.dict()
        user_dict["hashed_password"] = self.get_password_hash(user_create.password)
        del user_dict["password"]
        user_dict["created_at"] = datetime.utcnow()
        user_dict["updated_at"] = datetime.utcnow()
        user_dict["is_active"] = True

        # Insert user
        result = await self.db.users.insert_one(user_dict)
        user_dict["_id"] = result.inserted_id

        return UserInDB(**user_dict)

    async def authenticate_user(self, user_login: UserLogin) -> Token:
        """Authenticate user and return token"""
        user = await self.get_user_by_email(user_login.email)
        if not user or not self.verify_password(user_login.password, user.hashed_password):
            raise ValueError("Invalid email or password")
        
        if not user.is_active:
            raise ValueError("User account is disabled")

        # Create access token
        access_token_expires = timedelta(minutes=self.access_token_expire_minutes)
        access_token = self.create_access_token(
            data={"sub": user.email}, expires_delta=access_token_expires
        )

        return Token(
            access_token=access_token,
            token_type="bearer",
            expires_in=self.access_token_expire_minutes * 60
        )

    async def register_user(self, user_create: UserCreate) -> Token:
        """Register a new user and return token"""
        user = await self.create_user(user_create)
        
        # Create access token
        access_token_expires = timedelta(minutes=self.access_token_expire_minutes)
        access_token = self.create_access_token(
            data={"sub": user.email}, expires_delta=access_token_expires
        )

        return Token(
            access_token=access_token,
            token_type="bearer",
            expires_in=self.access_token_expire_minutes * 60
        )

    async def get_current_user(self, token: str) -> Optional[User]:
        """Get current user from JWT token"""
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])
            email: str = payload.get("sub")
            if email is None:
                return None
        except JWTError:
            return None

        user = await self.get_user_by_email(email)
        if user is None:
            return None
        
        return User(**user.dict())

    async def refresh_token(self, user: User) -> Token:
        """Refresh JWT token"""
        access_token_expires = timedelta(minutes=self.access_token_expire_minutes)
        access_token = self.create_access_token(
            data={"sub": user.email}, expires_delta=access_token_expires
        )

        return Token(
            access_token=access_token,
            token_type="bearer",
            expires_in=self.access_token_expire_minutes * 60
        )
