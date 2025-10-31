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
  TextField,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Visibility,
  Delete,
  QuestionAnswer,
  PictureAsPdf,
  Description,
  Add,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { format } from 'date-fns';
import axios from 'axios';

const ContentList = () => {
  const [selectedContent, setSelectedContent] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const { data: contents, isLoading, error } = useQuery(
    'contents',
    async () => {
      const response = await axios.get('/content/list');
      return response.data;
    }
  );

  const deleteMutation = useMutation(
    async (contentId) => {
      await axios.delete(`/content/${contentId}`);
    },
    {
      onSuccess: () => {
        enqueueSnackbar('Content deleted successfully', { variant: 'success' });
        queryClient.invalidateQueries('contents');
        setDeleteDialogOpen(false);
        setSelectedContent(null);
      },
      onError: (error) => {
        enqueueSnackbar(
          error.response?.data?.detail || 'Failed to delete content',
          { variant: 'error' }
        );
      },
    }
  );

  const handleView = (content) => {
    setSelectedContent(content);
    setViewDialogOpen(true);
  };

  const handleDelete = (content) => {
    setSelectedContent(content);
    setDeleteDialogOpen(true);
  };

  const handleGenerateQuestions = (contentId) => {
    navigate(`/questions/generate?contentId=${contentId}`);
  };

  const getFileIcon = (contentType) => {
    if (contentType === 'pdf') {
      return <PictureAsPdf color="error" />;
    }
    return <Description color="primary" />;
  };

  const getStatusChip = (status) => {
    const statusConfig = {
      completed: { color: 'success', label: 'Processed' },
      processing: { color: 'warning', label: 'Processing' },
      failed: { color: 'error', label: 'Failed' },
      pending: { color: 'default', label: 'Pending' },
    };

    const config = statusConfig[status] || statusConfig.pending;
    return <Chip size="small" color={config.color} label={config.label} />;
  };

  if (isLoading) {
    return (
      <Container maxWidth="lg">
        <Box sx={{ mt: 4, textAlign: 'center' }}>
          <CircularProgress />
          <Typography variant="h6" sx={{ mt: 2 }}>
            Loading content...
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
            Failed to load content: {error.message}
          </Alert>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <div>
            <Typography variant="h4" gutterBottom>
              Content Library
            </Typography>
            <Typography variant="subtitle1" color="text.secondary">
              Manage your uploaded content and generate questions.
            </Typography>
          </div>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => navigate('/content/upload')}
          >
            Upload Content
          </Button>
        </Box>

        {contents && contents.length > 0 ? (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Type</TableCell>
                  <TableCell>Title</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Word Count</TableCell>
                  <TableCell>Upload Date</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {contents.map((content) => (
                  <TableRow key={content.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        {getFileIcon(content.content_type)}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="subtitle2">
                        {content.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {content.filename}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {getStatusChip(content.processing_status)}
                    </TableCell>
                    <TableCell>
                      {content.word_count?.toLocaleString() || 'N/A'}
                    </TableCell>
                    <TableCell>
                      {format(new Date(content.created_at), 'MMM dd, yyyy')}
                    </TableCell>
                    <TableCell align="center">
                      <IconButton
                        size="small"
                        onClick={() => handleView(content)}
                        title="View Details"
                      >
                        <Visibility />
                      </IconButton>
                      {content.processing_status === 'completed' && (
                        <IconButton
                          size="small"
                          onClick={() => handleGenerateQuestions(content.id)}
                          title="Generate Questions"
                          color="primary"
                        >
                          <QuestionAnswer />
                        </IconButton>
                      )}
                      <IconButton
                        size="small"
                        onClick={() => handleDelete(content)}
                        title="Delete"
                        color="error"
                      >
                        <Delete />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Paper sx={{ p: 4, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No content uploaded yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Upload your first PDF or TXT file to get started with question generation.
            </Typography>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => navigate('/content/upload')}
            >
              Upload Content
            </Button>
          </Paper>
        )}

        {/* View Content Dialog */}
        <Dialog
          open={viewDialogOpen}
          onClose={() => setViewDialogOpen(false)}
          maxWidth="md"
          fullWidth
        >
          <DialogTitle>Content Details</DialogTitle>
          <DialogContent>
            {selectedContent && (
              <Box>
                <TextField
                  fullWidth
                  label="Title"
                  value={selectedContent.title}
                  margin="normal"
                  InputProps={{ readOnly: true }}
                />
                <TextField
                  fullWidth
                  label="Description"
                  value={selectedContent.description || 'No description'}
                  margin="normal"
                  multiline
                  rows={2}
                  InputProps={{ readOnly: true }}
                />
                <TextField
                  fullWidth
                  label="Filename"
                  value={selectedContent.filename}
                  margin="normal"
                  InputProps={{ readOnly: true }}
                />
                <TextField
                  fullWidth
                  label="Content Type"
                  value={selectedContent.content_type.toUpperCase()}
                  margin="normal"
                  InputProps={{ readOnly: true }}
                />
                <TextField
                  fullWidth
                  label="Word Count"
                  value={selectedContent.word_count?.toLocaleString() || 'N/A'}
                  margin="normal"
                  InputProps={{ readOnly: true }}
                />
                <TextField
                  fullWidth
                  label="Processing Status"
                  value={selectedContent.processing_status}
                  margin="normal"
                  InputProps={{ readOnly: true }}
                />
                <TextField
                  fullWidth
                  label="Upload Date"
                  value={format(new Date(selectedContent.created_at), 'PPpp')}
                  margin="normal"
                  InputProps={{ readOnly: true }}
                />
                {selectedContent.error_message && (
                  <TextField
                    fullWidth
                    label="Error Message"
                    value={selectedContent.error_message}
                    margin="normal"
                    error
                    InputProps={{ readOnly: true }}
                  />
                )}
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
            {selectedContent?.processing_status === 'completed' && (
              <Button
                variant="contained"
                onClick={() => {
                  setViewDialogOpen(false);
                  handleGenerateQuestions(selectedContent.id);
                }}
              >
                Generate Questions
              </Button>
            )}
          </DialogActions>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog
          open={deleteDialogOpen}
          onClose={() => setDeleteDialogOpen(false)}
        >
          <DialogTitle>Confirm Delete</DialogTitle>
          <DialogContent>
            <Typography>
              Are you sure you want to delete "{selectedContent?.title}"?
              This action cannot be undone and will also delete all associated questions.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={() => deleteMutation.mutate(selectedContent?.id)}
              color="error"
              variant="contained"
              disabled={deleteMutation.isLoading}
            >
              {deleteMutation.isLoading ? <CircularProgress size={20} /> : 'Delete'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
};

export default ContentList;
