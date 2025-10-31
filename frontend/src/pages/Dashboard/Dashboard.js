import React from 'react';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  CardActions,
  Button,
  Chip,
  LinearProgress,
} from '@mui/material';
import {
  CloudUpload,
  QuestionAnswer,
  Quiz,
  TrendingUp,
  Assessment,
  Create,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import axios from 'axios';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const Dashboard = () => {
  const navigate = useNavigate();

  const { data: dashboardData, isLoading } = useQuery(
    'dashboard',
    async () => {
      const response = await axios.get('/progress/dashboard');
      return response.data;
    },
    {
      refetchInterval: 30000, // Refresh every 30 seconds
    }
  );

  const bloomLevels = ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'];
  const bloomColors = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#00ff00', '#ff00ff'];

  const quickActions = [
    {
      title: 'Upload Content',
      description: 'Upload PDF or TXT files to generate questions',
      icon: <CloudUpload />,
      color: 'primary',
      path: '/content/upload',
    },
    {
      title: 'Generate Questions',
      description: 'Create questions from your uploaded content',
      icon: <QuestionAnswer />,
      color: 'secondary',
      path: '/questions/generate',
    },
    {
      title: 'Create Quiz',
      description: 'Build a quiz from your question bank',
      icon: <Create />,
      color: 'success',
      path: '/quiz/create',
    },
    {
      title: 'View Progress',
      description: 'Analyze your learning progress',
      icon: <TrendingUp />,
      color: 'info',
      path: '/progress',
    },
  ];

  const StatCard = ({ title, value, subtitle, color = 'primary' }) => (
    <Paper sx={{ p: 2, textAlign: 'center' }}>
      <Typography variant="h4" color={color} fontWeight="bold">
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
    </Paper>
  );

  if (isLoading) {
    return (
      <Container maxWidth="lg">
        <Box sx={{ mt: 4 }}>
          <LinearProgress />
          <Typography variant="h6" sx={{ mt: 2, textAlign: 'center' }}>
            Loading dashboard...
          </Typography>
        </Box>
      </Container>
    );
  }

  const overallStats = dashboardData?.overall_stats || {};
  const bloomStats = dashboardData?.bloom_level_stats || [];
  const recentAttempts = dashboardData?.recent_quiz_attempts || [];

  const chartData = bloomStats.map((stat, index) => ({
    name: stat.bloom_level,
    accuracy: stat.accuracy_percentage,
    questions: stat.total_questions,
    color: bloomColors[index],
  }));

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Dashboard
        </Typography>
        <Typography variant="subtitle1" color="text.secondary" gutterBottom>
          Welcome back! Here's your learning progress overview.
        </Typography>

        {/* Quick Stats */}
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
              subtitle="Correct answers percentage"
              color="success"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Average Score"
              value={overallStats.overall_average_score || 0}
              subtitle="Out of 10 points"
              color="info"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Bloom Levels"
              value={`${overallStats.bloom_levels_attempted || 0}/${overallStats.total_bloom_levels || 6}`}
              subtitle="Taxonomy levels explored"
              color="warning"
            />
          </Grid>
        </Grid>

        {/* Quick Actions */}
        <Typography variant="h5" gutterBottom sx={{ mt: 4 }}>
          Quick Actions
        </Typography>
        <Grid container spacing={3} sx={{ mb: 4 }}>
          {quickActions.map((action, index) => (
            <Grid item xs={12} sm={6} md={3} key={index}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flexGrow: 1, textAlign: 'center' }}>
                  <Box sx={{ color: `${action.color}.main`, mb: 2 }}>
                    {React.cloneElement(action.icon, { fontSize: 'large' })}
                  </Box>
                  <Typography variant="h6" gutterBottom>
                    {action.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {action.description}
                  </Typography>
                </CardContent>
                <CardActions sx={{ justifyContent: 'center', pb: 2 }}>
                  <Button
                    variant="contained"
                    color={action.color}
                    onClick={() => navigate(action.path)}
                  >
                    Get Started
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* Charts */}
        <Grid container spacing={3}>
          {/* Bloom's Taxonomy Performance */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Performance by Bloom's Taxonomy Level
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>

          {/* Recent Quiz Attempts */}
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
                        {new Date(attempt.submitted_at).toLocaleDateString()}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary" textAlign="center">
                  No quiz attempts yet. Start by creating your first quiz!
                </Typography>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default Dashboard;
