import React, { useState } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Card,
  CardContent,
  TextField,
} from '@mui/material';
import {
  Visibility,
  Quiz,
  FilterList,
  Clear,
} from '@mui/icons-material';
import { useQuery } from 'react-query';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import axios from 'axios';

const QuestionList = () => {
  const [filters, setFilters] = useState({
    bloom_level: '',
    difficulty: '',
    content_id: '',
  });
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  const navigate = useNavigate();

  const { data: questions, isLoading } = useQuery(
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

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const clearFilters = () => {
    setFilters({
      bloom_level: '',
      difficulty: '',
      content_id: '',
    });
  };

  const handleView = (question) => {
    setSelectedQuestion(question);
    setViewDialogOpen(true);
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

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <div>
            <Typography variant="h4" gutterBottom>
              Question Bank
            </Typography>
            <Typography variant="subtitle1" color="text.secondary">
              Browse and manage your generated questions.
            </Typography>
          </div>
          <Button
            variant="contained"
            onClick={() => navigate('/quiz/create')}
            startIcon={<Quiz />}
          >
            Create Quiz
          </Button>
        </Box>

        {/* Filters */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <FilterList sx={{ mr: 1 }} />
            <Typography variant="h6">Filters</Typography>
          </Box>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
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
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Difficulty</InputLabel>
                <Select
                  value={filters.difficulty}
                  onChange={(e) => handleFilterChange('difficulty', e.target.value)}
                >
                  <MenuItem value="">All Difficulties</MenuItem>
                  <MenuItem value="Easy">Easy</MenuItem>
                  <MenuItem value="Medium">Medium</MenuItem>
                  <MenuItem value="Hard">Hard</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <FormControl fullWidth size="small">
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
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <Button
                variant="outlined"
                onClick={clearFilters}
                startIcon={<Clear />}
                fullWidth
              >
                Clear
              </Button>
            </Grid>
          </Grid>
        </Paper>

        {/* Questions Table */}
        {questions && questions.length > 0 ? (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Question</TableCell>
                  <TableCell>Bloom Level</TableCell>
                  <TableCell>Difficulty</TableCell>
                  <TableCell>Content</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {questions.map((question) => {
                  const content = contents?.find(c => c.id === question.content_id);
                  return (
                    <TableRow key={question.id} hover>
                      <TableCell sx={{ maxWidth: 300 }}>
                        <Typography variant="body2" noWrap>
                          {question.question_text}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={question.bloom_level}
                          size="small"
                          style={{
                            backgroundColor: bloomLevelColors[question.bloom_level],
                            color: 'white',
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={question.difficulty}
                          size="small"
                          color={getDifficultyColor(question.difficulty)}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" noWrap>
                          {content?.title || 'Unknown'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {format(new Date(question.created_at), 'MMM dd, yyyy')}
                      </TableCell>
                      <TableCell align="center">
                        <IconButton
                          size="small"
                          onClick={() => handleView(question)}
                          title="View Details"
                        >
                          <Visibility />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Paper sx={{ p: 4, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No questions found
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              {Object.values(filters).some(f => f) 
                ? 'Try adjusting your filters or generate new questions.'
                : 'Generate your first questions from uploaded content.'
              }
            </Typography>
            <Button
              variant="contained"
              onClick={() => navigate('/questions/generate')}
            >
              Generate Questions
            </Button>
          </Paper>
        )}

        {/* View Question Dialog */}
        <Dialog
          open={viewDialogOpen}
          onClose={() => setViewDialogOpen(false)}
          maxWidth="md"
          fullWidth
        >
          <DialogTitle>Question Details</DialogTitle>
          <DialogContent>
            {selectedQuestion && (
              <Box>
                <Card sx={{ mb: 2 }}>
                  <CardContent>
                    <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                      <Chip
                        label={selectedQuestion.bloom_level}
                        style={{
                          backgroundColor: bloomLevelColors[selectedQuestion.bloom_level],
                          color: 'white',
                        }}
                      />
                      <Chip
                        label={selectedQuestion.difficulty}
                        color={getDifficultyColor(selectedQuestion.difficulty)}
                      />
                    </Box>
                    <Typography variant="h6" gutterBottom>
                      Question:
                    </Typography>
                    <Typography variant="body1" paragraph>
                      {selectedQuestion.question_text}
                    </Typography>
                    <Typography variant="h6" gutterBottom>
                      Reference Answer:
                    </Typography>
                    <Typography variant="body1" paragraph>
                      {selectedQuestion.reference_answer}
                    </Typography>
                    {selectedQuestion.keywords && selectedQuestion.keywords.length > 0 && (
                      <>
                        <Typography variant="h6" gutterBottom>
                          Keywords:
                        </Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 2 }}>
                          {selectedQuestion.keywords.map((keyword, index) => (
                            <Chip key={index} label={keyword} size="small" variant="outlined" />
                          ))}
                        </Box>
                      </>
                    )}
                  </CardContent>
                </Card>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
};

export default QuestionList;
