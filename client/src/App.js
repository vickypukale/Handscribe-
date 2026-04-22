import React, { useState } from 'react';
import UploadPage from './pages/UploadPage';
import ProcessingPage from './pages/ProcessingPage';
import PreviewPage from './pages/PreviewPage';
import './App.css';

export default function App() {
  const [step, setStep] = useState('upload'); // upload | processing | preview
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [mode, setMode] = useState('raw');
  const [processedPages, setProcessedPages] = useState([]);
  const [docTitle, setDocTitle] = useState('My Document');

  const handleStartProcessing = (files, selectedMode, title) => {
    setUploadedFiles(files);
    setMode(selectedMode);
    setDocTitle(title);
    setStep('processing');
  };

  const handleProcessingComplete = (pages) => {
    setProcessedPages(pages);
    setStep('preview');
  };

  const handleReset = () => {
    setStep('upload');
    setUploadedFiles([]);
    setProcessedPages([]);
    setMode('raw');
    setDocTitle('My Document');
  };

  return (
    <div className="app">
      <Header step={step} onReset={handleReset} />
      <main className="app-main">
        {step === 'upload' && (
          <UploadPage onStart={handleStartProcessing} />
        )}
        {step === 'processing' && (
          <ProcessingPage
            files={uploadedFiles}
            mode={mode}
            title={docTitle}
            onComplete={handleProcessingComplete}
            onBack={() => setStep('upload')}
          />
        )}
        {step === 'preview' && (
          <PreviewPage
            pages={processedPages}
            title={docTitle}
            mode={mode}
            onReset={handleReset}
          />
        )}
      </main>
    </div>
  );
}

function Header({ step, onReset }) {
  const steps = ['upload', 'processing', 'preview'];
  const stepLabels = ['Upload', 'Processing', 'Preview & Export'];
  const currentIdx = steps.indexOf(step);

  return (
    <header className="app-header">
      <div className="header-inner">
        <button className="logo" onClick={onReset}>
          <span className="logo-icon">✍</span>
          <span className="logo-text">Hand<em>Scribe</em></span>
        </button>
        <nav className="step-nav">
          {steps.map((s, i) => (
            <div key={s} className={`step-dot ${i === currentIdx ? 'active' : ''} ${i < currentIdx ? 'done' : ''}`}>
              <span className="step-num">{i < currentIdx ? '✓' : i + 1}</span>
              <span className="step-label">{stepLabels[i]}</span>
            </div>
          ))}
        </nav>
      </div>
    </header>
  );
}
