import React, { useEffect, useRef, useState } from 'react';
import api from '../utils/api';
import './ProcessingPage.css';

const MODE_STEPS = {
  raw:      ['Reading handwriting…', 'Extracting text…', 'Finalizing…'],
  enhanced: ['Reading handwriting…', 'Extracting text…', 'Correcting grammar…', 'Finalizing…'],
  alexa:    ['Reading handwriting…', 'Extracting text…', 'Correcting grammar…', 'Resolving @alexa tags…', 'Finalizing…']
};

export default function ProcessingPage({ files, mode, title, onComplete, onBack }) {
  const [status, setStatus] = useState('processing'); // processing | error
  const [error, setError] = useState('');
  const [stepIdx, setStepIdx] = useState(0);
  const steps = MODE_STEPS[mode];
  const intervalRef = useRef();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    // Simulate step progression
    let i = 0;
    intervalRef.current = setInterval(() => {
      i++;
      if (i < steps.length - 1) setStepIdx(i);
      else clearInterval(intervalRef.current);
    }, Math.max(1200, (files.length * 3000) / steps.length));

    processFiles();
    return () => clearInterval(intervalRef.current);
  }, []); // eslint-disable-line

  async function processFiles() {
    try {
      const formData = new FormData();
      files.forEach(f => formData.append('images', f));
      formData.append('mode', mode);

      const res = await api.post('/api/process', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      clearInterval(intervalRef.current);
      setStepIdx(steps.length - 1);
      setTimeout(() => onComplete(res.data.pages), 600);
    } catch (err) {
      clearInterval(intervalRef.current);
      setStatus('error');
      setError(err.response?.data?.error || err.message || 'Processing failed');
    }
  }

  const progress = Math.round(((stepIdx + 1) / steps.length) * 100);

  return (
    <div className="processing-page animate-fade-up">
      <div className="processing-card">
        {status === 'processing' && (
          <>
            <div className="ink-anim">
              <div className="ink-ring ring-1" />
              <div className="ink-ring ring-2" />
              <div className="ink-ring ring-3" />
              <span className="ink-pen">✍</span>
            </div>

            <h2 className="processing-title">Processing Your Notes</h2>
            <p className="processing-sub">
              {files.length} page{files.length !== 1 ? 's' : ''} · {modeLabel(mode)} mode · <em>"{title}"</em>
            </p>

            <div className="progress-track">
              <div className="progress-bar" style={{ width: `${progress}%` }} />
            </div>

            <div className="steps-list">
              {steps.map((s, i) => (
                <div key={i} className={`step-item ${i < stepIdx ? 'done' : ''} ${i === stepIdx ? 'active' : ''}`}>
                  <span className="step-bullet">
                    {i < stepIdx ? '✓' : i === stepIdx ? '●' : '○'}
                  </span>
                  <span>{s}</span>
                </div>
              ))}
            </div>

            <p className="processing-note">
              This may take a moment for larger documents. Please keep this tab open.
            </p>
          </>
        )}

        {status === 'error' && (
          <div className="error-state animate-fade-in">
            <div className="error-icon">⚠</div>
            <h2>Processing Failed</h2>
            <p className="error-msg">{error}</p>
            <div className="error-actions">
              <button className="outline-btn" onClick={onBack}>← Back to Upload</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function modeLabel(mode) {
  return { raw: 'Raw OCR', enhanced: 'AI Refiner', alexa: 'Smart Fill' }[mode] || mode;
}
