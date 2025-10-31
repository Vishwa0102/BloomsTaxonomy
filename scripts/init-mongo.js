// MongoDB initialization script
db = db.getSiblingDB('bloom_taxonomy');

// Create collections with validation
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['email', 'username', 'hashed_password'],
      properties: {
        email: { bsonType: 'string' },
        username: { bsonType: 'string' },
        hashed_password: { bsonType: 'string' },
        full_name: { bsonType: 'string' },
        is_active: { bsonType: 'bool' },
        created_at: { bsonType: 'date' },
        updated_at: { bsonType: 'date' }
      }
    }
  }
});

db.createCollection('contents', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['user_id', 'title', 'content_type', 'filename'],
      properties: {
        user_id: { bsonType: 'objectId' },
        title: { bsonType: 'string' },
        content_type: { bsonType: 'string', enum: ['pdf', 'txt'] },
        filename: { bsonType: 'string' },
        file_size: { bsonType: 'int' },
        processed_text: { bsonType: 'string' },
        word_count: { bsonType: 'int' },
        processing_status: { bsonType: 'string', enum: ['pending', 'processing', 'completed', 'failed'] }
      }
    }
  }
});

db.createCollection('questions', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['content_id', 'user_id', 'question_text', 'reference_answer', 'bloom_level', 'difficulty'],
      properties: {
        content_id: { bsonType: 'objectId' },
        user_id: { bsonType: 'objectId' },
        question_text: { bsonType: 'string' },
        reference_answer: { bsonType: 'string' },
        bloom_level: { bsonType: 'string', enum: ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'] },
        difficulty: { bsonType: 'string', enum: ['Easy', 'Medium', 'Hard'] },
        keywords: { bsonType: 'array' }
      }
    }
  }
});

db.createCollection('quizzes');
db.createCollection('quiz_attempts');
db.createCollection('progress');

// Create indexes
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ username: 1 }, { unique: true });

db.contents.createIndex({ user_id: 1, created_at: -1 });
db.contents.createIndex({ title: 1 });

db.questions.createIndex({ content_id: 1, bloom_level: 1 });
db.questions.createIndex({ user_id: 1, difficulty: 1 });
db.questions.createIndex({ bloom_level: 1 });
db.questions.createIndex({ difficulty: 1 });

db.quizzes.createIndex({ user_id: 1, created_at: -1 });
db.quiz_attempts.createIndex({ user_id: 1, quiz_id: 1 });
db.quiz_attempts.createIndex({ user_id: 1, submitted_at: -1 });

db.progress.createIndex({ user_id: 1, bloom_level: 1 }, { unique: true });

print('MongoDB initialized successfully with collections and indexes');
