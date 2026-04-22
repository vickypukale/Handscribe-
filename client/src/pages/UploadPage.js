import React, { useState, useCallback, useRef } from 'react';
import './UploadPage.css';

const MODES = [
  {
    id: 'raw',
    icon: '◎',
    label: 'Raw OCR',
    tagline: 'Exact transcription',
    desc: 'Captures your handwriting exactly as-is, preserving every word, line break, and spacing — no corrections made.'
  },
  {
    id: 'enhanced',
    icon: '✦',
    label: 'AI Refiner',
    tagline: 'Grammar corrected',
    desc: 'Transcribes and then fixes spelling mistakes and grammatical errors while keeping your original structure and formatting intact.'
  },
  {
    id: 'alexa',
    icon: '◈',
    label: 'Smart Fill',
    tagline: 'Alexa tags resolved',
    desc: 'Everything in AI Refiner mode, plus replaces @alexa ... ~@alexa tags with AI-generated answers inline in the document.'
  }
];

export default function UploadPage({ onStart }) {
  const [files, setFiles] = useState([]);
  const [mode, setMode] = useState('raw');
  const [title, setTitle] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef();

  const addFiles = useCallback((newFiles) => {
    const imageFiles = Array.from(newFiles).filter(f => f.type.startsWith('image/'));
    setFiles(prev => {
      const existing = new Set(prev.map(f => f.name + f.size));
      const unique = imageFiles.filter(f => !existing.has(f.name + f.size));
      return [...prev, ...unique];
    });
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  }, [addFiles]);

  const handleDragOver = (e) => { e.preventDefault(); setDragging(true); };
  const handleDragLeave = () => setDragging(false);

  const removeFile = (idx) => setFiles(prev => prev.filter((_, i) => i !== idx));

  const moveFile = (idx, dir) => {
    setFiles(prev => {
      const arr = [...prev];
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= arr.length) return arr;
      [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
      return arr;
    });
  };

  const handleSubmit = () => {
    if (files.length === 0) return;
    onStart(files, mode, title.trim() || 'My Document');
  };

  return (
    <div className="upload-page animate-fade-up">
      <div className="upload-hero">
        <h1 className="upload-title">Bring Your Notes to Life</h1>
        <p className="upload-subtitle">
          Upload photos of handwritten text. HandScribe converts them into a beautifully formatted Word document.
        </p>
      </div>

      {/* Drop Zone */}
      <div
        className={`drop-zone ${dragging ? 'dragging' : ''} ${files.length > 0 ? 'has-files' : ''}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => files.length === 0 && inputRef.current?.click()}
      >
        {files.length === 0 ? (
          <div className="drop-empty">
            <div className="drop-icon">📸</div>
            <p className="drop-primary">Drop images here</p>
            <p className="drop-secondary">or <button className="link-btn" onClick={() => inputRef.current?.click()}>browse files</button></p>
            <p className="drop-hint">JPG, PNG, WEBP supported · Multiple pages OK</p>
          </div>
        ) : (
          <div className="file-grid">
            {files.map((file, idx) => (
              <FileCard
                key={`${file.name}-${file.size}`}
                file={file}
                idx={idx}
                total={files.length}
                onRemove={() => removeFile(idx)}
                onMoveUp={() => moveFile(idx, -1)}
                onMoveDown={() => moveFile(idx, 1)}
              />
            ))}
            <div className="add-more-card" onClick={() => inputRef.current?.click()}>
              <span>+ Add More</span>
            </div>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={e => addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <div className="config-section animate-fade-up delay-1">
          {/* Document Title */}
          <div className="config-group">
            <label className="config-label">Document Title</label>
            <input
              className="title-input"
              type="text"
              placeholder="My Document"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>

          {/* Mode Selection */}
          <div className="config-group">
            <label className="config-label">Processing Mode</label>
            <div className="mode-grid">
              {MODES.map(m => (
                <button
                  key={m.id}
                  className={`mode-card ${mode === m.id ? 'selected' : ''}`}
                  onClick={() => setMode(m.id)}
                >
                  <span className="mode-icon">{m.icon}</span>
                  <span className="mode-label">{m.label}</span>
                  <span className="mode-tagline">{m.tagline}</span>
                  <span className="mode-desc">{m.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Alexa tip */}
          {mode === 'alexa' && (
            <div className="alexa-tip animate-fade-in">
              <span className="tip-icon">◈</span>
              <div>
                <strong>Smart Fill Tag Syntax</strong>
                <p>In your handwritten notes, write: <code>@alexa What is photosynthesis? ~@alexa</code> — the tag will be replaced with a concise AI-generated answer.</p>
              </div>
            </div>
          )}

          {/* Submit */}
          <button
            className="submit-btn"
            onClick={handleSubmit}
            disabled={files.length === 0}
          >
            <span>Process {files.length} Page{files.length !== 1 ? 's' : ''}</span>
            <span className="btn-arrow">→</span>
          </button>
        </div>
      )}
    </div>
  );
}

function FileCard({ file, idx, total, onRemove, onMoveUp, onMoveDown }) {
  const [preview] = useState(() => URL.createObjectURL(file));
  return (
    <div className="file-card">
      <div className="file-thumb">
        <img src={preview} alt={file.name} />
        <span className="page-badge">p.{idx + 1}</span>
      </div>
      <div className="file-info">
        <span className="file-name">{file.name}</span>
      </div>
      <div className="file-actions">
        <button onClick={onMoveUp} disabled={idx === 0} title="Move up">↑</button>
        <button onClick={onMoveDown} disabled={idx === total - 1} title="Move down">↓</button>
        <button className="remove-btn" onClick={onRemove} title="Remove">✕</button>
      </div>
    </div>
  );
}
