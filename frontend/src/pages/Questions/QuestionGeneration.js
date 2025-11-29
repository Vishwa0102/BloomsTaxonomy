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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Card,
  CardContent,
  Chip,
  LinearProgress,
} from '@mui/material';
import { QuestionAnswer, Psychology, Create, Download } from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import axios from 'axios';
import jsPDF from 'jspdf';

const QuestionGeneration = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const [formData, setFormData] = useState({
    content_id: searchParams.get('contentId') || '',
    distribution: {
      Easy: 2,
      Medium: 2,
      Hard: 1,
    },
    bloom_levels: ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'],
  });

  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [generationProgress, setGenerationProgress] = useState(0);

  const { data: contents, isLoading: contentsLoading } = useQuery(
    'contents',
    async () => {
      const response = await axios.get('/content/list');
      return response.data.filter(content => content.processing_status === 'completed');
    }
  );

  const generateMutation = useMutation(
    async (questionData) => {
      const response = await axios.post('/questions/generate', questionData);
      return response.data;
    },
    {
      onSuccess: (data) => {
        setGeneratedQuestions(data);
        enqueueSnackbar(`Generated ${data.length} questions successfully!`, { variant: 'success' });
        queryClient.invalidateQueries('questions');
      },
      onError: (error) => {
        enqueueSnackbar(
          error.response?.data?.detail || 'Failed to generate questions',
          { variant: 'error' }
        );
      },
    }
  );

  useEffect(() => {
    if (generateMutation.isLoading) {
      const interval = setInterval(() => {
        setGenerationProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 10;
        });
      }, 1000);

      return () => clearInterval(interval);
    } else {
      setGenerationProgress(0);
    }
  }, [generateMutation.isLoading]);

  const handleInputChange = (field, value) => {
    if (field.startsWith('distribution.')) {
      const difficultyLevel = field.split('.')[1];
      setFormData(prev => ({
        ...prev,
        distribution: {
          ...prev.distribution,
          [difficultyLevel]: parseInt(value) || 0,
        },
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value,
      }));
    }
  };

  const handleBloomLevelChange = (event) => {
    setFormData(prev => ({
      ...prev,
      bloom_levels: event.target.value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const totalQuestions = Object.values(formData.distribution).reduce((sum, count) => sum + count, 0);
    
    if (totalQuestions === 0) {
      enqueueSnackbar('Please specify at least one question to generate', { variant: 'warning' });
      return;
    }

    if (totalQuestions > 20) {
      enqueueSnackbar('Maximum 20 questions can be generated at once', { variant: 'warning' });
      return;
    }

    if (!formData.content_id || formData.content_id === '') {
      enqueueSnackbar('Please select content to generate questions from', { variant: 'warning' });
      return;
    }

    generateMutation.mutate(formData);
  };

  const downloadQuestionsAsPDF = () => {
    if (!generatedQuestions || generatedQuestions.length === 0) {
      enqueueSnackbar('No questions to download', { variant: 'warning' });
      return;
    }

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      const margin = 20;
      const lineHeight = 7;
      let yPosition = margin;

      // Title
      doc.setFontSize(20);
      doc.setFont(undefined, 'bold');
      doc.text('Generated Questions', pageWidth / 2, yPosition, { align: 'center' });
      yPosition += lineHeight * 2;

      // Content info
      if (selectedContent) {
        doc.setFontSize(12);
        doc.setFont(undefined, 'normal');
        doc.text(`Content: ${selectedContent.title}`, margin, yPosition);
        yPosition += lineHeight;
        doc.text(`Word Count: ${selectedContent.word_count?.toLocaleString()} words`, margin, yPosition);
        yPosition += lineHeight * 2;
      }

      // Generation info
      doc.text(`Total Questions: ${generatedQuestions.length}`, margin, yPosition);
      yPosition += lineHeight;
      doc.text(`Generated on: ${new Date().toLocaleDateString()}`, margin, yPosition);
      yPosition += lineHeight * 2;

      // Questions
      generatedQuestions.forEach((question, index) => {
        // Check if we need a new page
        if (yPosition > pageHeight - 60) {
          doc.addPage();
          yPosition = margin;
        }

        // Question number and difficulty/bloom level
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(`Question ${index + 1}`, margin, yPosition);
        
        // Difficulty and Bloom level chips
        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        const difficultyText = `[${question.difficulty}] [${question.bloom_level}]`;
        doc.text(difficultyText, pageWidth - margin - doc.getTextWidth(difficultyText), yPosition);
        yPosition += lineHeight * 1.5;

        // Question text
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        const questionLines = doc.splitTextToSize(`Q: ${question.question_text}`, pageWidth - 2 * margin);
        questionLines.forEach(line => {
          if (yPosition > pageHeight - 40) {
            doc.addPage();
            yPosition = margin;
          }
          doc.text(line, margin, yPosition);
          yPosition += lineHeight;
        });
        yPosition += lineHeight * 0.5;

        // Reference answer
        doc.setFont(undefined, 'normal');
        const answerLines = doc.splitTextToSize(`Answer: ${question.reference_answer}`, pageWidth - 2 * margin);
        answerLines.forEach(line => {
          if (yPosition > pageHeight - 30) {
            doc.addPage();
            yPosition = margin;
          }
          doc.text(line, margin, yPosition);
          yPosition += lineHeight;
        });
        yPosition += lineHeight * 1.5;
      });

      // Save the PDF
      const fileName = selectedContent 
        ? `${selectedContent.title.replace(/[^a-z0-9]/gi, '_')}_Questions.pdf`
        : 'Generated_Questions.pdf';
      
      doc.save(fileName);
      enqueueSnackbar('Questions downloaded successfully!', { variant: 'success' });
    } catch (error) {
      console.error('Error generating PDF:', error);
      enqueueSnackbar('Failed to generate PDF', { variant: 'error' });
    }
  };

  const selectedContent = contents?.find(content => content._id === formData.content_id);
  const totalQuestions = Object.values(formData.distribution).reduce((sum, count) => sum + count, 0);

  const bloomLevelColors = {
    Remember: '#8884d8',
    Understand: '#82ca9d',
    Apply: '#ffc658',
    Analyze: '#ff7300',
    Evaluate: '#00ff00',
    Create: '#ff00ff',
  };

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Generate Questions
        </Typography>
        <Typography variant="subtitle1" color="text.secondary" gutterBottom>
          Create AI-powered questions based on Bloom's taxonomy from your content.
        </Typography>

        <Grid container spacing={3}>
          {/* Configuration Form */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Question Configuration
              </Typography>

              <Box component="form" onSubmit={handleSubmit}>
                {/* Content Selection */}
                <FormControl fullWidth sx={{ mb: 3 }}>
                  <InputLabel id="content-select-label">Select Content</InputLabel>
                  <Select
                    labelId="content-select-label"
                    label="Select Content"
                    value={formData.content_id || ''}
                    onChange={(e) => handleInputChange('content_id', e.target.value)}
                    disabled={contentsLoading || generateMutation.isLoading}
                    displayEmpty
                  >
                    <MenuItem value="">
                      <em>Select Content</em>
                    </MenuItem>
                    {contents?.map((content) => (
                      <MenuItem key={content._id} value={content._id}>
                        {content.title} ({content.word_count} words)
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {/* Difficulty Distribution */}
                <Typography variant="subtitle1" gutterBottom>
                  Question Distribution by Difficulty
                </Typography>
                <Grid container spacing={2} sx={{ mb: 3 }}>
                  {['Easy', 'Medium', 'Hard'].map((difficulty) => (
                    <Grid item xs={4} key={difficulty}>
                      <TextField
                        fullWidth
                        label={difficulty}
                        type="number"
                        value={formData.distribution[difficulty]}
                        onChange={(e) => handleInputChange(`distribution.${difficulty}`, e.target.value)}
                        inputProps={{ min: 0, max: 10 }}
                        disabled={generateMutation.isLoading}
                      />
                    </Grid>
                  ))}
                </Grid>

                {/* Bloom's Taxonomy Levels */}
                <FormControl fullWidth sx={{ mb: 3 }}>
                  <InputLabel>Bloom's Taxonomy Levels</InputLabel>
                  <Select
                    multiple
                    value={formData.bloom_levels}
                    onChange={handleBloomLevelChange}
                    disabled={generateMutation.isLoading}
                    renderValue={(selected) => (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {selected.map((value) => (
                          <Chip
                            key={value}
                            label={value}
                            size="small"
                            style={{ backgroundColor: bloomLevelColors[value], color: 'white' }}
                          />
                        ))}
                      </Box>
                    )}
                  >
                    {Object.keys(bloomLevelColors).map((level) => (
                      <MenuItem key={level} value={level}>
                        {level}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {/* Summary */}
                <Alert severity="info" sx={{ mb: 3 }}>
                  <Typography variant="body2">
                    <strong>Total Questions:</strong> {totalQuestions}
                    {selectedContent && (
                      <>
                        <br />
                        <strong>Selected Content:</strong> {selectedContent.title}
                        <br />
                        <strong>Word Count:</strong> {selectedContent.word_count?.toLocaleString()}
                      </>
                    )}
                  </Typography>
                </Alert>

                {/* Generate Button */}
                <Button
                  type="submit"
                  variant="contained"
                  fullWidth
                  size="large"
                  disabled={generateMutation.isLoading || totalQuestions === 0}
                  startIcon={generateMutation.isLoading ? <CircularProgress size={20} /> : <Psychology />}
                >
                  {generateMutation.isLoading ? 'Generating Questions...' : 'Generate Questions'}
                </Button>

                {/* Progress Bar */}
                {generateMutation.isLoading && (
                  <Box sx={{ mt: 2 }}>
                    <LinearProgress variant="determinate" value={generationProgress} />
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                      AI is analyzing your content and generating questions...
                    </Typography>
                  </Box>
                )}
              </Box>
            </Paper>
          </Grid>

          {/* Generated Questions Preview */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Generated Questions
              </Typography>

              {generatedQuestions.length > 0 ? (
                <Box>
                  {generatedQuestions.map((question, index) => (
                    <Card key={question.id} sx={{ mb: 2 }}>
                      <CardContent>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                          <Typography variant="subtitle2" color="text.secondary">
                            Question {index + 1}
                          </Typography>
                          <Box>
                            <Chip
                              label={question.bloom_level}
                              size="small"
                              style={{
                                backgroundColor: bloomLevelColors[question.bloom_level],
                                color: 'white',
                                mr: 1,
                              }}
                            />
                            <Chip
                              label={question.difficulty}
                              size="small"
                              color={
                                question.difficulty === 'Easy' ? 'success' :
                                question.difficulty === 'Medium' ? 'warning' : 'error'
                              }
                            />
                          </Box>
                        </Box>
                        <Typography variant="body1" gutterBottom>
                          <strong>Q:</strong> {question.question_text}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          <strong>Reference Answer:</strong> {question.reference_answer}
                        </Typography>
                      </CardContent>
                    </Card>
                  ))}

                  <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
                    <Button
                      variant="contained"
                      onClick={() => navigate('/questions/list')}
                      startIcon={<QuestionAnswer />}
                    >
                      View Question Bank
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={downloadQuestionsAsPDF}
                      startIcon={<Download />}
                      color="secondary"
                    >
                      Download PDF
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ py: 4 }}>
                  Generated questions will appear here after you click "Generate Questions"
                </Typography>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default QuestionGeneration;
