import React, { useState } from 'react';
import api from '../utils/api';
import './PreviewPage.css';

const MODE_BADGE = {
  raw: { label: 'Raw OCR', color: '#6b5b4e' },
  enhanced: { label: 'AI Refined', color: '#2c4a7c' },
  alexa: { label: 'Smart Fill', color: '#4a7c2c' }
};

export default function PreviewPage({ pages, title, mode, onReset }) {
  const [activePage, setActivePage] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [editedPages, setEditedPages] = useState(() => pages.map(p => ({ ...p })));

  const badge = MODE_BADGE[mode] || MODE_BADGE.raw;

  async function handleDownload() {
    setDownloading(true);
    try {
          const res = await api.post('/api/generate-docx', { pages: editedPages, title }, {
          responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/\s+/g, '_')}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Download failed: ' + (err.message || 'Unknown error'));
    } finally {
      setDownloading(false);
    }
  }

  const currentPage = pages[activePage];

  return (
    <div className="preview-page animate-fade-up">
      {/* Left: Document Preview */}
      <div className="preview-main">
        <div className="preview-toolbar">
          <div className="preview-meta">
            <h2 className="preview-doc-title">{title}</h2>
            <span className="mode-badge" style={{ '--badge-color': badge.color }}>
              {badge.label}
            </span>
          </div>
          <div className="toggle-group">
            <button
              className={`toggle-btn ${!showRaw ? 'active' : ''}`}
              onClick={() => setShowRaw(false)}
            >
              Final
            </button>
            {mode !== 'raw' && (
              <button
                className={`toggle-btn ${showRaw ? 'active' : ''}`}
                onClick={() => setShowRaw(true)}
              >
                Raw OCR
              </button>
            )}
          </div>
        </div>

        {/* Paper preview */}
        <div className="paper-container">
          <div className="paper-sheet">
            <div className="paper-header">
              <span className="paper-title-small">{title}</span>
              {pages.length > 1 && (
                <span className="paper-page-num">Page {activePage + 1} of {pages.length}</span>
              )}
            </div>
              <div
                className="paper-body"
                contentEditable={!showRaw}
                suppressContentEditableWarning
                onBlur={(e) => {
                  const updated = editedPages.map((p, i) =>
                    i === activePage ? { ...p, finalText: e.currentTarget.innerText } : p
                  );
                  setEditedPages(updated);
                }}
                dangerouslySetInnerHTML={{
                  __html: (showRaw ? currentPage.rawText : editedPages[activePage].finalText)
                    .split('\n')
                    .map(line => `<p class="paper-line${line.trim() === '' ? ' empty-line' : ''}">${line || '\u00A0'}</p>`)
                    .join('')
                }}
              />
            <div className="paper-footer">
              <span>HandScribe</span>
              <span>{activePage + 1}</span>
            </div>
          </div>

          {/* Page shadow stack for multi-page feel */}
          {pages.length > 1 && (
            <>
              <div className="paper-shadow s1" />
              <div className="paper-shadow s2" />
            </>
          )}
        </div>
      </div>

      {/* Right: Sidebar */}
      <div className="preview-sidebar">
        <div className="sidebar-section">
          <h3 className="sidebar-heading">Pages</h3>
          <div className="page-thumbs">
            {pages.map((p, i) => (
              <button
                key={i}
                className={`thumb-btn ${i === activePage ? 'active' : ''}`}
                onClick={() => setActivePage(i)}
              >
                <div className="thumb-preview">
                  <div className="thumb-lines">
                    {p.finalText.split('\n').slice(0, 8).map((l, j) => (
                      <div key={j} className="thumb-line" style={{ width: `${Math.min(100, 40 + (l.length % 60))}%` }} />
                    ))}
                  </div>
                </div>
                <span className="thumb-label">Page {i + 1}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-section">
          <h3 className="sidebar-heading">Document Info</h3>
          <div className="doc-stats">
            <div className="stat-row">
              <span className="stat-key">Pages</span>
              <span className="stat-val">{pages.length}</span>
            </div>
            <div className="stat-row">
              <span className="stat-key">Words</span>
              <span className="stat-val">
                {editedPages.reduce((acc, p) => acc + p.finalText.split(/\s+/).filter(Boolean).length, 0)}
              </span>
            </div>
            <div className="stat-row">
              <span className="stat-key">Mode</span>
              <span className="stat-val">{badge.label}</span>
            </div>
          </div>
        </div>

        <div className="sidebar-actions">
          <button
            className="download-btn"
            onClick={handleDownload}
            disabled={downloading}
          >
            {downloading ? (
              <><span className="spin-icon">◌</span> Generating…</>
            ) : (
              <><span>⬇</span> Download .docx</>
            )}
          </button>
          <button className="reset-btn" onClick={onReset}>
            ← Start Over
          </button>
        </div>
      </div>
    </div>
  );
}
