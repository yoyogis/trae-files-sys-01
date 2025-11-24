import React, { useState, useEffect } from 'react';
import './FileManager.css';

interface File {
  id: number;
  filename: string;
  originalName: string;
  path: string;
  size: number;
  mimetype: string;
  uploadTime: string;
}

const FileManager: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/files');
      const data = await response.json();
      setFiles(data);
    } catch (error) {
      console.error('Error fetching files:', error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('http://localhost:3001/api/files', {
        method: 'POST',
        body: formData,
      });
      if (response.ok) {
        fetchFiles();
        e.target.value = '';
      }
    } catch (error) {
      console.error('Error uploading file:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = async (file: File) => {
    setSelectedFile(file);
    setIsEditing(false);

    // 如果是文本文件，获取内容
    if (file.mimetype.startsWith('text/') || file.originalName.endsWith('.md')) {
      try {
        const response = await fetch(`http://localhost:3001/api/files/${file.id}/content`);
        const data = await response.json();
        setFileContent(data.content);
      } catch (error) {
        console.error('Error fetching file content:', error);
      }
    }
  };

  const handleEditFile = () => {
    setIsEditing(true);
  };

  const handleSaveFile = async () => {
    if (!selectedFile) return;

    try {
      const response = await fetch(`http://localhost:3001/api/files/${selectedFile.id}/content`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content: fileContent }),
      });
      if (response.ok) {
        setIsEditing(false);
      }
    } catch (error) {
      console.error('Error saving file:', error);
    }
  };

  const handleDeleteFile = async (id: number) => {
    if (window.confirm('Are you sure you want to delete this file?')) {
      try {
        const response = await fetch(`http://localhost:3001/api/files/${id}`, {
          method: 'DELETE',
        });
        if (response.ok) {
          fetchFiles();
          if (selectedFile?.id === id) {
            setSelectedFile(null);
          }
        }
      } catch (error) {
        console.error('Error deleting file:', error);
      }
    }
  };

  const handleDownloadFile = (id: number) => {
    window.open(`http://localhost:3001/api/files/${id}/download`, '_blank');
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatUploadTime = (time: string): string => {
    return new Date(time).toLocaleString();
  };

  const renderFilePreview = () => {
    if (!selectedFile) return null;

    const fileUrl = `http://localhost:3001/uploads/${selectedFile.filename}`;

    switch (true) {
      case selectedFile.mimetype.startsWith('image/'):
        return <img src={fileUrl} alt={selectedFile.originalName} className="preview-image" />;
      case selectedFile.mimetype.startsWith('video/'):
        return <video src={fileUrl} controls className="preview-video" />;
      case selectedFile.mimetype.startsWith('audio/'):
        return <audio src={fileUrl} controls className="preview-audio" />;
      case selectedFile.mimetype === 'application/pdf':
        return <iframe src={fileUrl} className="preview-pdf" title={selectedFile.originalName} />;
      case selectedFile.mimetype.startsWith('text/') || selectedFile.originalName.endsWith('.md'):
        if (isEditing) {
          return (
            <div>
              <textarea
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                className="edit-textarea"
                rows={20}
              />
              <button onClick={handleSaveFile} className="save-btn">Save</button>
            </div>
          );
        } else {
          return (
            <div>
              <pre className="preview-text">{fileContent}</pre>
              <button onClick={handleEditFile} className="edit-btn">Edit</button>
            </div>
          );
        }
      default:
        return <div>Preview not available for this file type</div>;
    }
  };

  return (
    <div className="file-manager">
      <div className="header">
        <h1>File Manager</h1>
        <div className="upload-section">
          <input
            type="file"
            onChange={handleFileUpload}
            disabled={isUploading}
            className="file-input"
          />
          {isUploading && <span>Uploading...</span>}
        </div>
      </div>

      <div className="main-content">
        <div className="file-list">
          <h2>Files</h2>
          {files.length === 0 ? (
            <p>No files uploaded yet</p>
          ) : (
            <ul>
              {files.map((file) => (
                <li
                  key={file.id}
                  className={`file-item ${selectedFile?.id === file.id ? 'selected' : ''}`}
                  onClick={() => handleFileSelect(file)}
                >
                  <div className="file-info">
                    <div className="file-name">{file.originalName}</div>
                    <div className="file-meta">
                      <span>{formatFileSize(file.size)}</span>
                      <span>{formatUploadTime(file.uploadTime)}</span>
                    </div>
                  </div>
                  <div className="file-actions">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadFile(file.id);
                      }}
                      className="action-btn download-btn"
                    >
                      Download
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFile(file.id);
                      }}
                      className="action-btn delete-btn"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="file-preview">
          <h2>{selectedFile ? selectedFile.originalName : 'Preview'}</h2>
          {selectedFile ? renderFilePreview() : <p>Select a file to preview</p>}
        </div>
      </div>
    </div>
  );
};

export default FileManager;
