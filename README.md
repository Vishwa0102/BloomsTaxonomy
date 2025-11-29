# Bloom's Taxonomy Q&A Generator

A comprehensive web application that ingests educational content and generates questions tagged with Bloom's taxonomy levels, allowing learners to take quizzes with intelligent grading.

## Features

- **Content Ingestion**: Upload PDF/TXT files for question generation
- **AI-Powered Question Generation**: Uses Flan-T5 for generating questions across Bloom's taxonomy levels
- **Intelligent Grading**: SBERT-based similarity scoring with keyword overlap validation
- **Progress Tracking**: Comprehensive dashboard showing learning progress by Bloom's level
- **Secure Authentication**: JWT-based user authentication
- **Containerized Deployment**: Docker support for easy deployment

## Architecture

- **Backend**: FastAPI (Python) with MongoDB
- **Frontend**: React with modern UI components
- **AI Models**: Flan-T5 for question generation, sentence-transformers for grading
- **Database**: MongoDB Atlas for production, local MongoDB for development

## Quick Start

### Development Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd BloomTaxonomy
```

2. Start the development environment:
```bash
docker-compose up -d
```

3. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Documentation: http://localhost:8000/docs

### Manual Setup

#### Backend Setup
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

#### Frontend Setup
```bash
cd frontend
npm install
npm start
```

## API Endpoints

### Authentication
- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /auth/refresh` - Refresh JWT token

### Content Management
- `POST /content/upload` - Upload PDF/TXT content
- `GET /content/list` - List uploaded content
- `GET /content/{content_id}` - Get content details

### Question Generation
- `POST /questions/generate` - Generate questions from content
- `GET /questions/list` - List generated questions
- `GET /questions/{question_id}` - Get question details

### Quiz Management
- `POST /quiz/create` - Create a new quiz
- `GET /quiz/{quiz_id}` - Get quiz details
- `POST /quiz/{quiz_id}/submit` - Submit quiz answers

### Progress Tracking
- `GET /progress/dashboard` - Get user progress dashboard
- `GET /progress/bloom-levels` - Get progress by Bloom's taxonomy level

## Configuration

### Environment Variables

Create a `.env` file in the backend directory:

```env
MONGODB_URL=mongodb://localhost:27017
DATABASE_NAME=bloom_taxonomy
JWT_SECRET_KEY=your-secret-key
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
HUGGINGFACE_API_KEY=your-huggingface-key
```

### Model Configuration

- **Question Generation**: Flan-T5-base
- **Answer Grading**: all-mpnet-base-v2
- **Similarity Thresholds**: HIGH=0.78, LOW=0.4

## Deployment

### AWS Deployment
See `docs/aws-deployment.md` for detailed AWS deployment instructions.

### GCP Deployment
See `docs/gcp-deployment.md` for detailed GCP deployment instructions.

## Testing

### Backend Tests
```bash
cd backend
pytest tests/
```

### Frontend Tests
```bash
cd frontend
npm test
```

### API Testing
Import the Postman collection from `docs/api-collection.json`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details
"# BloomsTaxonomy" 
