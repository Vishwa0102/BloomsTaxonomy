import React from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Alert,
  CircularProgress,
} from '@mui/material';
import { useQuery } from 'react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { format } from 'date-fns';
import axios from 'axios';

const Progress = () => {
  const { data: dashboardData, isLoading, error } = useQuery(
    'progress-dashboard',
    async () => {
      const response = await axios.get('/progress/dashboard');
      return response.data;
    }
  );

  const bloomLevelColors = {
    Remember: '#8884d8',
    Understand: '#82ca9d',
    Apply: '#ffc658',
    Analyze: '#ff7300',
    Evaluate: '#00ff00',
    Create: '#ff00ff',
  };

  if (isLoading) {
    return (
      <Container maxWidth="lg">
        <Box sx={{ mt: 4, textAlign: 'center' }}>
          <CircularProgress />
          <Typography variant="h6" sx={{ mt: 2 }}>
            Loading progress data...
          </Typography>
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg">
        <Box sx={{ mt: 4 }}>
          <Alert severity="error">
            Failed to load progress data: {error.message}
          </Alert>
        </Box>
      </Container>
    );
  }

  const overallStats = dashboardData?.overall_stats || {};
  const bloomStats = dashboardData?.bloom_level_stats || [];
  const recentAttempts = dashboardData?.recent_quiz_attempts || [];
  const trends = dashboardData?.improvement_trends || {};

  // Prepare chart data
  const bloomChartData = bloomStats.map(stat => ({
    name: stat.bloom_level,
    accuracy: stat.accuracy_percentage,
    avgScore: stat.average_score,
    questions: stat.total_questions,
    color: bloomLevelColors[stat.bloom_level],
  }));

  const radarData = bloomStats.map(stat => ({
    subject: stat.bloom_level,
    accuracy: stat.accuracy_percentage,
    avgScore: stat.average_score * 10, // Scale to 0-100 for better visualization
  }));

  const difficultyData = [];
  bloomStats.forEach(stat => {
    Object.entries(stat.difficulty_breakdown).forEach(([difficulty, data]) => {
      if (data.total_questions > 0) {
        difficultyData.push({
          name: `${stat.bloom_level} - ${difficulty}`,
          bloom_level: stat.bloom_level,
          difficulty,
          accuracy: data.accuracy_percentage,
          questions: data.total_questions,
        });
      }
    });
  });

  const trendData = trends.overall_scores?.map((score, index) => ({
    attempt: index + 1,
    score: score,
  })) || [];

  const StatCard = ({ title, value, subtitle, color = 'primary', progress }) => (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h4" color={color} fontWeight="bold" gutterBottom>
          {value}
        </Typography>
        <Typography variant="h6" gutterBottom>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
        {progress !== undefined && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{ height: 8, borderRadius: 4 }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
              {progress.toFixed(1)}%
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Learning Progress Analytics
        </Typography>
        <Typography variant="subtitle1" color="text.secondary" gutterBottom>
          Track your performance across Bloom's taxonomy levels and identify areas for improvement.
        </Typography>

        {/* Overall Statistics */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Questions Attempted"
              value={overallStats.total_questions_attempted || 0}
              subtitle="Total questions answered"
              color="primary"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Overall Accuracy"
              value={`${overallStats.overall_accuracy_percentage || 0}%`}
              subtitle="Correct answers"
              color="success"
              progress={overallStats.overall_accuracy_percentage || 0}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Average Score"
              value={`${overallStats.overall_average_score || 0}/10`}
              subtitle="Points per question"
              color="info"
              progress={(overallStats.overall_average_score || 0) * 10}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Bloom Levels"
              value={`${overallStats.bloom_levels_attempted || 0}/${overallStats.total_bloom_levels || 6}`}
              subtitle="Taxonomy levels explored"
              color="warning"
              progress={((overallStats.bloom_levels_attempted || 0) / (overallStats.total_bloom_levels || 6)) * 100}
            />
          </Grid>
        </Grid>

        {/* Charts */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          {/* Bloom Level Performance */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Performance by Bloom's Taxonomy Level
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={bloomChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#8884d8" name="Accuracy %" />
                </BarChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>

          {/* Radar Chart */}
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Skills Radar
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="subject" />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} />
                  <Radar
                    name="Accuracy"
                    dataKey="accuracy"
                    stroke="#8884d8"
                    fill="#8884d8"
                    fillOpacity={0.3}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>

          {/* Progress Trend */}
          {trendData.length > 0 && (
            <Grid item xs={12} md={8}>
              <Paper sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Score Improvement Trend
                </Typography>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="attempt" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#8884d8"
                      strokeWidth={2}
                      dot={{ fill: '#8884d8' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Paper>
            </Grid>
          )}

          {/* Recent Attempts */}
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Recent Quiz Attempts
              </Typography>
              {recentAttempts.length > 0 ? (
                <Box>
                  {recentAttempts.slice(0, 5).map((attempt, index) => (
                    <Box key={index} sx={{ mb: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                      <Typography variant="subtitle2" gutterBottom>
                        {attempt.quiz_title}
                      </Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2" color="text.secondary">
                          Score: {attempt.percentage_score}%
                        </Typography>
                        <Chip
                          label={`${attempt.question_count} questions`}
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {format(new Date(attempt.submitted_at), 'MMM dd, yyyy')}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary" textAlign="center">
                  No quiz attempts yet
                </Typography>
              )}
            </Paper>
          </Grid>
        </Grid>

        {/* Detailed Bloom Level Breakdown */}
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Detailed Performance by Bloom Level
          </Typography>
          <Grid container spacing={2}>
            {bloomStats.map((stat) => (
              <Grid item xs={12} md={6} lg={4} key={stat.bloom_level}>
                <Card sx={{ height: '100%' }}>
                  <CardContent>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                      <Chip
                        label={stat.bloom_level}
                        style={{
                          backgroundColor: bloomLevelColors[stat.bloom_level],
                          color: 'white',
                        }}
                      />
                    </Box>
                    <Typography variant="h4" color="primary" gutterBottom>
                      {stat.accuracy_percentage.toFixed(1)}%
                    </Typography>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      {stat.correct_answers} / {stat.total_questions} questions correct
                    </Typography>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Average Score: {stat.average_score.toFixed(1)}/10
                    </Typography>
                    
                    {/* Difficulty breakdown */}
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="caption" color="text.secondary" gutterBottom>
                        By Difficulty:
                      </Typography>
                      {Object.entries(stat.difficulty_breakdown).map(([difficulty, data]) => (
                        data.total_questions > 0 && (
                          <Box key={difficulty} sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                            <Typography variant="caption">
                              {difficulty}:
                            </Typography>
                            <Typography variant="caption">
                              {data.accuracy_percentage.toFixed(1)}% ({data.correct_answers}/{data.total_questions})
                            </Typography>
                          </Box>
                        )
                      ))}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Paper>
      </Box>
    </Container>
  );
};

export default Progress;
