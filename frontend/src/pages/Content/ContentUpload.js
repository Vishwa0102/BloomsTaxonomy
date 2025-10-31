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
  Card,
  CardContent,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  CloudUpload,
  PictureAsPdf,
  Description,
  CheckCircle,
  Error,
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import { useMutation, useQueryClient } from 'react-query';
import { useSnackbar } from 'notistack';
import axios from 'axios';

const ContentUpload = () => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
  });
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [error, setError] = useState('');

  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const uploadMutation = useMutation(
    async (fileData) => {
      const formDataToSend = new FormData();
      formDataToSend.append('file', fileData.file);
      formDataToSend.append('title', fileData.title);
      formDataToSend.append('description', fileData.description);

      const response = await axios.post('/content/upload', formDataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    },
    {
      onSuccess: (data) => {
        enqueueSnackbar('Content uploaded successfully!', { variant: 'success' });
        queryClient.invalidateQueries('contents');
        setUploadedFiles(prev => prev.map(file => 
          file.name === data.filename 
            ? { ...file, status: 'success', id: data.id }
            : file
        ));
        setFormData({ title: '', description: '' });
      },
      onError: (error) => {
        const errorMessage = error.response?.data?.detail || 'Upload failed';
        setError(errorMessage);
        enqueueSnackbar(errorMessage, { variant: 'error' });
        setUploadedFiles(prev => prev.map(file => 
          file.status === 'uploading' 
            ? { ...file, status: 'error', error: errorMessage }
            : file
        ));
      },
    }
  );

  const onDrop = (acceptedFiles, rejectedFiles) => {
    setError('');
    
    if (rejectedFiles.length > 0) {
      setError('Please upload only PDF or TXT files (max 10MB each)');
      return;
    }

    const newFiles = acceptedFiles.map(file => ({
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      status: 'ready',
    }));

    setUploadedFiles(prev => [...prev, ...newFiles]);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'text/plain': ['.txt'],
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: true,
  });

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleUpload = async (fileItem) => {
    setUploadedFiles(prev => prev.map(file => 
      file.name === fileItem.name 
        ? { ...file, status: 'uploading' }
        : file
    ));

    uploadMutation.mutate({
      file: fileItem.file,
      title: formData.title || fileItem.name,
      description: formData.description,
    });
  };

  const removeFile = (fileName) => {
    setUploadedFiles(prev => prev.filter(file => file.name !== fileName));
  };

  const getFileIcon = (file) => {
    if (file.type === 'application/pdf') {
      return <PictureAsPdf color="error" />;
    }
    return <Description color="primary" />;
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle color="success" />;
      case 'error':
        return <Error color="error" />;
      case 'uploading':
        return <CircularProgress size={24} />;
      default:
        return null;
    }
  };

  return (
    <Container maxWidth="md">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Upload Content
        </Typography>
        <Typography variant="subtitle1" color="text.secondary" gutterBottom>
          Upload PDF or TXT files to generate questions from your content.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {/* Upload Form */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Content Details
          </Typography>
          <Box sx={{ mb: 3 }}>
            <TextField
              fullWidth
              label="Title (optional)"
              name="title"
              value={formData.title}
              onChange={handleInputChange}
              sx={{ mb: 2 }}
              helperText="If not provided, filename will be used"
            />
            <TextField
              fullWidth
              label="Description (optional)"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              multiline
              rows={3}
              helperText="Brief description of the content"
            />
          </Box>

          {/* Dropzone */}
          <Card
            {...getRootProps()}
            sx={{
              border: '2px dashed',
              borderColor: isDragActive ? 'primary.main' : 'grey.300',
              backgroundColor: isDragActive ? 'primary.light' : 'grey.50',
              cursor: 'pointer',
              p: 4,
              textAlign: 'center',
              transition: 'all 0.3s ease',
              '&:hover': {
                borderColor: 'primary.main',
                backgroundColor: 'primary.light',
              },
            }}
          >
            <input {...getInputProps()} />
            <CloudUpload sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              {isDragActive ? 'Drop files here' : 'Drag & drop files here'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              or click to select files
            </Typography>
            <Typography variant="caption" display="block" sx={{ mt: 1 }}>
              Supported formats: PDF, TXT (max 10MB each)
            </Typography>
          </Card>
        </Paper>

        {/* File List */}
        {uploadedFiles.length > 0 && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Files to Upload
            </Typography>
            <List>
              {uploadedFiles.map((file, index) => (
                <ListItem
                  key={index}
                  sx={{
                    border: '1px solid',
                    borderColor: 'grey.200',
                    borderRadius: 1,
                    mb: 1,
                  }}
                >
                  <ListItemIcon>
                    {getFileIcon(file)}
                  </ListItemIcon>
                  <ListItemText
                    primary={file.name}
                    secondary={`${(file.size / 1024 / 1024).toFixed(2)} MB`}
                  />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getStatusIcon(file.status)}
                    {file.status === 'ready' && (
                      <>
                        <Button
                          variant="contained"
                          size="small"
                          onClick={() => handleUpload(file)}
                          disabled={uploadMutation.isLoading}
                        >
                          Upload
                        </Button>
                        <Button
                          variant="outlined"
                          size="small"
                          onClick={() => removeFile(file.name)}
                          disabled={uploadMutation.isLoading}
                        >
                          Remove
                        </Button>
                      </>
                    )}
                    {file.status === 'error' && (
                      <Button
                        variant="outlined"
                        size="small"
                        color="error"
                        onClick={() => removeFile(file.name)}
                      >
                        Remove
                      </Button>
                    )}
                  </Box>
                </ListItem>
              ))}
            </List>
          </Paper>
        )}
      </Box>
    </Container>
  );
};

export default ContentUpload;
