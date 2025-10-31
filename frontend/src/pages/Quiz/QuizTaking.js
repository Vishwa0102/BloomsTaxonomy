import React, { useState, useEffect } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  TextField,
  Button,
  Alert,
  CircularProgress,
  LinearProgress,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Timer,
  Send,
  Warning,
} from '@mui/icons-material';
import { useQuery, useMutation } from 'react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import axios from 'axios';

const QuizTaking = () => {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const [answers, setAnswers] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [startTime] = useState(Date.now());
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);

  const { data: quiz, isLoading, error } = useQuery(
    ['quiz', quizId],
    async () => {
      const response = await axios.get(`/quiz/${quizId}`);
      return response.data;
    }
  );

  const { data: questions } = useQuery(
    ['quiz-questions', quiz?.question_ids],
    async () => {
      if (!quiz?.question_ids) return [];
      
      const questionPromises = quiz.question_ids.map(async (questionId) => {
        const response = await axios.get(`/questions/${questionId}`);
        return response.data;
      });
      
      return Promise.all(questionPromises);
    },
    {
      enabled: !!quiz?.question_ids,
    }
  );

  const submitMutation = useMutation(
    async (submissionData) => {
      const response = await axios.post(`/quiz/${quizId}/submit`, submissionData);
      return response.data;
    },
    {
      onSuccess: (data) => {
        enqueueSnackbar('Quiz submitted successfully!', { variant: 'success' });
        navigate(`/quiz/${quizId}/results`, { state: { attemptData: data } });
      },
      onError: (error) => {
        enqueueSnackbar(
          error.response?.data?.detail || 'Failed to submit quiz',
          { variant: 'error' }
        );
      },
    }
  );

  // Timer effect
  useEffect(() => {
    if (quiz?.time_limit) {
      setTimeRemaining(quiz.time_limit * 60); // Convert minutes to seconds
      
      const timer = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [quiz]);

  const handleAnswerChange = (questionId, answer) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer,
    }));
  };

  const handleAutoSubmit = () => {
    const submissionData = {
      answers: Object.entries(answers).map(([question_id, answer_text]) => ({
        question_id,
        answer_text: answer_text || '',
      })),
      time_taken: Math.floor((Date.now() - startTime) / 1000),
    };

    submitMutation.mutate(submissionData);
    enqueueSnackbar('Time is up! Quiz submitted automatically.', { variant: 'warning' });
  };

  const handleSubmit = () => {
    const unansweredQuestions = questions?.filter(q => !answers[q.id]?.trim()) || [];
    
    if (unansweredQuestions.length > 0) {
      setSubmitDialogOpen(true);
      return;
    }

    submitQuiz();
  };

  const submitQuiz = () => {
    const submissionData = {
      answers: questions?.map(question => ({
        question_id: question.id,
        answer_text: answers[question.id] || '',
      })) || [],
      time_taken: Math.floor((Date.now() - startTime) / 1000),
    };

    submitMutation.mutate(submissionData);
    setSubmitDialogOpen(false);
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = () => {
    if (!questions) return 0;
    const answeredCount = questions.filter(q => answers[q.id]?.trim()).length;
    return (answeredCount / questions.length) * 100;
  };

  const bloomLevelColors = {
    Remember: '#8884d8',
    Understand: '#82ca9d',
    Apply: '#ffc658',
    Analyze: '#ff7300',
    Evaluate: '#00ff00',
    Create: '#ff00ff',
  };

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'Easy': return 'success';
      case 'Medium': return 'warning';
      case 'Hard': return 'error';
      default: return 'default';
    }
  };

  if (isLoading) {
    return (
      <Container maxWidth="md">
        <Box sx={{ mt: 4, textAlign: 'center' }}>
          <CircularProgress />
          <Typography variant="h6" sx={{ mt: 2 }}>
            Loading quiz...
          </Typography>
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="md">
        <Box sx={{ mt: 4 }}>
          <Alert severity="error">
            Failed to load quiz: {error.message}
          </Alert>
        </Box>
      </Container>
    );
  }

  if (!quiz || !questions) {
    return (
      <Container maxWidth="md">
        <Box sx={{ mt: 4 }}>
          <Alert severity="error">
            Quiz not found or no questions available.
          </Alert>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ mt: 4, mb: 4 }}>
        {/* Quiz Header */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h4" gutterBottom>
            {quiz.title}
          </Typography>
          {quiz.description && (
            <Typography variant="body1" color="text.secondary" paragraph>
              {quiz.description}
            </Typography>
          )}
          
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {questions.length} questions
            </Typography>
            {timeRemaining !== null && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Timer color={timeRemaining < 300 ? 'error' : 'primary'} />
                <Typography 
                  variant="h6" 
                  color={timeRemaining < 300 ? 'error' : 'primary'}
                >
                  {formatTime(timeRemaining)}
                </Typography>
              </Box>
            )}
          </Box>

          {/* Progress Bar */}
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Progress: {Math.round(getProgressPercentage())}% complete
            </Typography>
            <LinearProgress 
              variant="determinate" 
              value={getProgressPercentage()} 
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Box>
        </Paper>

        {/* Questions */}
        {questions.map((question, index) => (
          <Card key={question.id} sx={{ mb: 3 }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Typography variant="h6" color="primary">
                  Question {index + 1}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Chip
                    label={question.bloom_level}
                    size="small"
                    style={{
                      backgroundColor: bloomLevelColors[question.bloom_level],
                      color: 'white',
                    }}
                  />
                  <Chip
                    label={question.difficulty}
                    size="small"
                    color={getDifficultyColor(question.difficulty)}
                  />
                </Box>
              </Box>

              <Typography variant="body1" paragraph>
                {question.question_text}
              </Typography>

              <TextField
                fullWidth
                multiline
                rows={4}
                placeholder="Enter your answer here..."
                value={answers[question.id] || ''}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                disabled={submitMutation.isLoading}
                sx={{ mt: 2 }}
              />

              {question.difficulty === 'Hard' && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  <Typography variant="body2">
                    <strong>Hard Question:</strong> Please provide detailed reasoning and explanation in your answer.
                  </Typography>
                </Alert>
              )}
            </CardContent>
          </Card>
        ))}

        {/* Submit Button */}
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <Button
            variant="contained"
            size="large"
            onClick={handleSubmit}
            disabled={submitMutation.isLoading}
            startIcon={submitMutation.isLoading ? <CircularProgress size={20} /> : <Send />}
            sx={{ minWidth: 200 }}
          >
            {submitMutation.isLoading ? 'Submitting...' : 'Submit Quiz'}
          </Button>
        </Box>

        {/* Submit Confirmation Dialog */}
        <Dialog open={submitDialogOpen} onClose={() => setSubmitDialogOpen(false)}>
          <DialogTitle>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Warning color="warning" />
              Confirm Submission
            </Box>
          </DialogTitle>
          <DialogContent>
            <Typography>
              You have unanswered questions. Are you sure you want to submit the quiz?
              Unanswered questions will be marked as incorrect.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSubmitDialogOpen(false)}>
              Continue Answering
            </Button>
            <Button onClick={submitQuiz} variant="contained" color="warning">
              Submit Anyway
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
};

export default QuizTaking;
