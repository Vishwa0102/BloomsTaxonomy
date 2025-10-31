import React from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  LinearProgress,
} from '@mui/material';
import {
  ExpandMore,
  CheckCircle,
  Cancel,
  Warning,
  Home,
  Refresh,
  TrendingUp,
} from '@mui/icons-material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

const QuizResults = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { quizId } = useParams();
  
  const attemptData = location.state?.attemptData;

  if (!attemptData) {
    return (
      <Container maxWidth="md">
        <Box sx={{ mt: 4 }}>
          <Alert severity="error">
            No quiz results found. Please take the quiz first.
          </Alert>
          <Button
            variant="contained"
            onClick={() => navigate('/dashboard')}
            sx={{ mt: 2 }}
          >
            Go to Dashboard
          </Button>
        </Box>
      </Container>
    );
  }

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

  const getScoreColor = (score) => {
    if (score >= 8) return 'success';
    if (score >= 6) return 'warning';
    return 'error';
  };

  const getScoreIcon = (score) => {
    if (score >= 6) return <CheckCircle color="success" />;
    if (score >= 4) return <Warning color="warning" />;
    return <Cancel color="error" />;
  };

  // Calculate statistics
  const bloomLevelStats = {};
  const difficultyStats = {};
  
  attemptData.question_scores.forEach(score => {
    // Bloom level stats
    if (!bloomLevelStats[score.bloom_level]) {
      bloomLevelStats[score.bloom_level] = { total: 0, correct: 0, totalScore: 0 };
    }
    bloomLevelStats[score.bloom_level].total++;
    bloomLevelStats[score.bloom_level].totalScore += score.final_score;
    if (score.final_score >= 6) bloomLevelStats[score.bloom_level].correct++;

    // Difficulty stats
    if (!difficultyStats[score.difficulty]) {
      difficultyStats[score.difficulty] = { total: 0, correct: 0, totalScore: 0 };
    }
    difficultyStats[score.difficulty].total++;
    difficultyStats[score.difficulty].totalScore += score.final_score;
    if (score.final_score >= 6) difficultyStats[score.difficulty].correct++;
  });

  const bloomChartData = Object.entries(bloomLevelStats).map(([level, stats]) => ({
    name: level,
    accuracy: ((stats.correct / stats.total) * 100).toFixed(1),
    avgScore: (stats.totalScore / stats.total).toFixed(1),
    color: bloomLevelColors[level],
  }));

  const difficultyChartData = Object.entries(difficultyStats).map(([difficulty, stats]) => ({
    name: difficulty,
    accuracy: ((stats.correct / stats.total) * 100).toFixed(1),
    avgScore: (stats.totalScore / stats.total).toFixed(1),
  }));

  const overallData = [
    { name: 'Correct', value: attemptData.question_scores.filter(s => s.final_score >= 6).length, color: '#4caf50' },
    { name: 'Incorrect', value: attemptData.question_scores.filter(s => s.final_score < 6).length, color: '#f44336' },
  ];

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        {/* Header */}
        <Paper sx={{ p: 3, mb: 3, textAlign: 'center' }}>
          <Typography variant="h4" gutterBottom>
            Quiz Results
          </Typography>
          <Typography variant="h2" color="primary" gutterBottom>
            {attemptData.percentage_score.toFixed(1)}%
          </Typography>
          <Typography variant="h6" color="text.secondary">
            {attemptData.total_score.toFixed(1)} / {attemptData.max_total_score} points
          </Typography>
          
          {attemptData.time_taken && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Completed in {Math.floor(attemptData.time_taken / 60)}m {attemptData.time_taken % 60}s
            </Typography>
          )}
        </Paper>

        {/* Statistics Overview */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Performance by Bloom's Taxonomy
              </Typography>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={bloomChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>

          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Overall Performance
              </Typography>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={overallData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {overallData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>
        </Grid>

        {/* Detailed Question Results */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Question-by-Question Results
          </Typography>
          
          {attemptData.question_scores.map((score, index) => (
            <Accordion key={index} sx={{ mb: 1 }}>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', gap: 2 }}>
                  {getScoreIcon(score.final_score)}
                  <Typography variant="subtitle1" sx={{ flexGrow: 1 }}>
                    Question {index + 1}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Chip
                      label={score.bloom_level}
                      size="small"
                      style={{
                        backgroundColor: bloomLevelColors[score.bloom_level],
                        color: 'white',
                      }}
                    />
                    <Chip
                      label={score.difficulty}
                      size="small"
                      color={getDifficultyColor(score.difficulty)}
                    />
                    <Chip
                      label={`${score.final_score.toFixed(1)}/10`}
                      size="small"
                      color={getScoreColor(score.final_score)}
                    />
                  </Box>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" gutterBottom>
                      Question:
                    </Typography>
                    <Typography variant="body2" paragraph>
                      {score.question_text}
                    </Typography>
                  </Grid>
                  
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      Your Answer:
                    </Typography>
                    <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                      <Typography variant="body2">
                        {score.user_answer || 'No answer provided'}
                      </Typography>
                    </Paper>
                  </Grid>
                  
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      Reference Answer:
                    </Typography>
                    <Paper sx={{ p: 2, bgcolor: 'primary.light', color: 'primary.contrastText' }}>
                      <Typography variant="body2">
                        {score.reference_answer}
                      </Typography>
                    </Paper>
                  </Grid>
                  
                  <Grid item xs={12}>
                    <Alert severity={score.final_score >= 6 ? 'success' : 'warning'}>
                      <Typography variant="body2">
                        <strong>Feedback:</strong> {score.explanation}
                      </Typography>
                      {score.reasoning_flag && (
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          <strong>Note:</strong> This Hard question requires detailed reasoning.
                        </Typography>
                      )}
                    </Alert>
                  </Grid>
                  
                  <Grid item xs={12}>
                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                      <Typography variant="caption">
                        Similarity Score: {(score.similarity_score * 100).toFixed(1)}%
                      </Typography>
                      <Typography variant="caption">
                        Keyword Score: {(score.keyword_score * 100).toFixed(1)}%
                      </Typography>
                      <Typography variant="caption">
                        Final Score: {score.final_score.toFixed(1)}/10
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>
          ))}
        </Paper>

        {/* Action Buttons */}
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            onClick={() => navigate('/dashboard')}
            startIcon={<Home />}
          >
            Dashboard
          </Button>
          <Button
            variant="outlined"
            onClick={() => navigate(`/quiz/${quizId}/take`)}
            startIcon={<Refresh />}
          >
            Retake Quiz
          </Button>
          <Button
            variant="outlined"
            onClick={() => navigate('/progress')}
            startIcon={<TrendingUp />}
          >
            View Progress
          </Button>
        </Box>
      </Box>
    </Container>
  );
};

export default QuizResults;
