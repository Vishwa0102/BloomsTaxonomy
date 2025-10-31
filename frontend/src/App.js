import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Box } from '@mui/material';
import { useAuth } from './contexts/AuthContext';
import Navbar from './components/Layout/Navbar';
import Sidebar from './components/Layout/Sidebar';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import Dashboard from './pages/Dashboard/Dashboard';
import ContentUpload from './pages/Content/ContentUpload';
import ContentList from './pages/Content/ContentList';
import QuestionGeneration from './pages/Questions/QuestionGeneration';
import QuestionList from './pages/Questions/QuestionList';
import QuizCreation from './pages/Quiz/QuizCreation';
import QuizTaking from './pages/Quiz/QuizTaking';
import QuizResults from './pages/Quiz/QuizResults';
import Progress from './pages/Progress/Progress';
import LoadingSpinner from './components/Common/LoadingSpinner';

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Box sx={{ display: 'flex' }}>
      <Navbar />
      <Sidebar />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          mt: 8,
          ml: { sm: 30 },
          backgroundColor: 'background.default',
          minHeight: '100vh',
        }}
      >
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/content/upload" element={<ContentUpload />} />
          <Route path="/content/list" element={<ContentList />} />
          <Route path="/questions/generate" element={<QuestionGeneration />} />
          <Route path="/questions/list" element={<QuestionList />} />
          <Route path="/quiz/create" element={<QuizCreation />} />
          <Route path="/quiz/:quizId/take" element={<QuizTaking />} />
          <Route path="/quiz/:quizId/results" element={<QuizResults />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Box>
    </Box>
  );
}

export default App;
