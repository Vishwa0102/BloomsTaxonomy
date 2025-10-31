import React, { useState } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  TextField,
  Button,
  Alert,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Chip,
  Card,
  CardContent,
} from '@mui/material';
import {
  Add,
  Remove,
  Quiz,
  Timer,
  Shuffle,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import axios from 'axios';

const QuizCreation = () => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    question_ids: [],
    time_limit: null,
    shuffle_questions: true,
  });
  const [filters, setFilters] = useState({
    bloom_level: '',
    difficulty: '',
    content_id: '',
  });

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const { data: questions, isLoading: questionsLoading } = useQuery(
    ['questions', filters],
    async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });
      
      const response = await axios.get(`/questions/list?${params}`);
      return response.data;
    }
  );

  const { data: contents } = useQuery(
    'contents',
    async () => {
      const response = await axios.get('/content/list');
      return response.data;
    }
  );

  const createQuizMutation = useMutation(
    async (quizData) => {
      const response = await axios.post('/quiz/create', quizData);
      return response.data;
    },
    {
      onSuccess: (data) => {
        enqueueSnackbar('Quiz created successfully!', { variant: 'success' });
        navigate(`/quiz/${data.id}/take`);
      },
      onError: (error) => {
        enqueueSnackbar(
          error.response?.data?.detail || 'Failed to create quiz',
          { variant: 'error' }
        );
      },
    }
  );

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const toggleQuestionSelection = (questionId) => {
    setFormData(prev => ({
      ...prev,
      question_ids: prev.question_ids.includes(questionId)
        ? prev.question_ids.filter(id => id !== questionId)
        : [...prev.question_ids, questionId],
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      enqueueSnackbar('Please enter a quiz title', { variant: 'warning' });
      return;
    }

    if (formData.question_ids.length === 0) {
      enqueueSnackbar('Please select at least one question', { variant: 'warning' });
      return;
    }

    createQuizMutation.mutate(formData);
  };

  const selectedQuestions = questions?.filter(q => formData.question_ids.includes(q.id)) || [];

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

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Create Quiz
        </Typography>
        <Typography variant="subtitle1" color="text.secondary" gutterBottom>
          Build a custom quiz from your question bank.
        </Typography>

        <Box component="form" onSubmit={handleSubmit}>
          {/* Quiz Details */}
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              Quiz Details
            </Typography>
            
            <TextField
              fullWidth
              label="Quiz Title"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              required
              sx={{ mb: 2 }}
              disabled={createQuizMutation.isLoading}
            />
            
            <TextField
              fullWidth
              label="Description (optional)"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              multiline
              rows={3}
              sx={{ mb: 2 }}
              disabled={createQuizMutation.isLoading}
            />

            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <TextField
                label="Time Limit (minutes)"
                type="number"
                value={formData.time_limit || ''}
                onChange={(e) => handleInputChange('time_limit', e.target.value ? parseInt(e.target.value) : null)}
                inputProps={{ min: 1, max: 180 }}
                sx={{ width: 200 }}
                disabled={createQuizMutation.isLoading}
                helperText="Optional"
              />
              
              <FormControlLabel
                control={
                  <Checkbox
                    checked={formData.shuffle_questions}
                    onChange={(e) => handleInputChange('shuffle_questions', e.target.checked)}
                    disabled={createQuizMutation.isLoading}
                  />
                }
                label="Shuffle Questions"
              />
            </Box>
          </Paper>

          {/* Question Selection */}
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              Select Questions ({formData.question_ids.length} selected)
            </Typography>

            {/* Filters */}
            <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>Bloom Level</InputLabel>
                <Select
                  value={filters.bloom_level}
                  onChange={(e) => handleFilterChange('bloom_level', e.target.value)}
                >
                  <MenuItem value="">All Levels</MenuItem>
                  {Object.keys(bloomLevelColors).map((level) => (
                    <MenuItem key={level} value={level}>
                      {level}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>Difficulty</InputLabel>
                <Select
                  value={filters.difficulty}
                  onChange={(e) => handleFilterChange('difficulty', e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="Easy">Easy</MenuItem>
                  <MenuItem value="Medium">Medium</MenuItem>
                  <MenuItem value="Hard">Hard</MenuItem>
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>Content</InputLabel>
                <Select
                  value={filters.content_id}
                  onChange={(e) => handleFilterChange('content_id', e.target.value)}
                >
                  <MenuItem value="">All Content</MenuItem>
                  {contents?.map((content) => (
                    <MenuItem key={content.id} value={content.id}>
                      {content.title}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            {/* Available Questions */}
            {questionsLoading ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <CircularProgress />
              </Box>
            ) : questions && questions.length > 0 ? (
              <List sx={{ maxHeight: 400, overflow: 'auto' }}>
                {questions.map((question) => (
                  <ListItem
                    key={question.id}
                    sx={{
                      border: '1px solid',
                      borderColor: 'grey.200',
                      borderRadius: 1,
                      mb: 1,
                      backgroundColor: formData.question_ids.includes(question.id) ? 'primary.light' : 'background.paper',
                    }}
                  >
                    <ListItemText
                      primary={
                        <Box>
                          <Typography variant="body1" gutterBottom>
                            {question.question_text}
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
                      }
                    />
                    <ListItemSecondaryAction>
                      <IconButton
                        onClick={() => toggleQuestionSelection(question.id)}
                        color={formData.question_ids.includes(question.id) ? 'primary' : 'default'}
                      >
                        {formData.question_ids.includes(question.id) ? <Remove /> : <Add />}
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                ))}
              </List>
            ) : (
              <Alert severity="info">
                No questions available. Generate questions from your content first.
              </Alert>
            )}
          </Paper>

          {/* Selected Questions Summary */}
          {selectedQuestions.length > 0 && (
            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="h6" gutterBottom>
                Quiz Preview ({selectedQuestions.length} questions)
              </Typography>
              
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                {Object.keys(bloomLevelColors).map(level => {
                  const count = selectedQuestions.filter(q => q.bloom_level === level).length;
                  return count > 0 ? (
                    <Chip
                      key={level}
                      label={`${level}: ${count}`}
                      size="small"
                      style={{
                        backgroundColor: bloomLevelColors[level],
                        color: 'white',
                      }}
                    />
                  ) : null;
                })}
              </Box>

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {['Easy', 'Medium', 'Hard'].map(difficulty => {
                  const count = selectedQuestions.filter(q => q.difficulty === difficulty).length;
                  return count > 0 ? (
                    <Chip
                      key={difficulty}
                      label={`${difficulty}: ${count}`}
                      size="small"
                      color={getDifficultyColor(difficulty)}
                    />
                  ) : null;
                })}
              </Box>
            </Paper>
          )}

          {/* Submit Button */}
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              onClick={() => navigate('/questions/list')}
              disabled={createQuizMutation.isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={createQuizMutation.isLoading || formData.question_ids.length === 0}
              startIcon={createQuizMutation.isLoading ? <CircularProgress size={20} /> : <Quiz />}
            >
              {createQuizMutation.isLoading ? 'Creating Quiz...' : 'Create & Take Quiz'}
            </Button>
          </Box>
        </Box>
      </Box>
    </Container>
  );
};

export default QuizCreation;
