import { useState, useRef, useCallback } from 'react';
import './App.css';

const OPTIONS = [
  { id: 'layout',      label: 'Layout',      icon: '⊞', desc: 'Structural layout' },
  { id: 'styles',      label: 'Styles',      icon: '◈', desc: 'Colors & typography' },
  { id: 'content',     label: 'Content',     icon: '≡', desc: 'Text & copy' },
  { id: 'responsive',  label: 'Responsive',  icon: '⊡', desc: 'Mobile-ready' },
  { id: 'interactive', label: 'Interactive', icon: '◎', desc: 'Nav & buttons' },
];

const EXAMPLE_URLS = [
  'https://stripe.com',
  'https://linear.app',
  'https://vercel.com',
  'https://tailwindcss.com',
];

const STEPS = [
  { id: 'search',   label: 'Searching web',     icon: '🔍' },
  { id: 'analyze',  label: 'Analysing design',  icon: '🎨' },
  { id: 'generate', label: 'Writing HTML/CSS',  icon: '⚡' },
  { id: 'render',   label: 'Rendering preview', icon: '✨' },
];

export default function App() {
  const [url, setUrl] = useState('');
  const [activeOpts, setActiveOpts] = useState(new Set(['layout', 'styles', 'content']));
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [statusMsg, setStatusMsg] = useState('');
  const [activeStep, setActiveStep] = useState(0);
  const [html, setHtml] = useState('');
  const [activeTab, setActiveTab] = useState('preview');
  const [copied, setCopied] = useState(false);
  const [cloneCount, setCloneCount] = useState(0);

  const abortRef = useRef(null);

  const toggleOpt = (id) => {
    setActiveOpts(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const startClone = useCallback(async () => {
    const trimmed = url.trim();
    if (!trimmed.startsWith('http')) {
      setStatusMsg('Enter a valid URL starting with https://');
      setStatus('error');
      return;
    }

    setStatus('loading');
    setHtml('');
    setActiveStep(0);
    setStatusMsg('Connecting to AI agent…');
    setActiveTab('preview');

    const controller = new AbortController();
    abortRef.current = controller;

    let accumulated = '';
    let capturing = false;

    try {
      const resp = await fetch('/clone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed, options: [...activeOpts] }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || 'Server error');
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          if (line.startsWith('event: ')) {
            continue;
          }
          if (line.startsWith('data: ')) {
            try {
              const payload = JSON.parse(line.slice(6));
              const prevLine = lines[lines.indexOf(line) - 1] || '';
              const eventName = prevLine.startsWith('event: ') ? prevLine.slice(7).trim() : '';

              if (eventName === 'status') {
                setStatusMsg(payload.message);
                if (payload.message.includes('Search')) setActiveStep(0);
                else if (payload.message.includes('Analys')) setActiveStep(1);
                else if (payload.message.includes('Generat') || payload.message.includes('clone')) setActiveStep(2);
              } else if (eventName === 'chunk') {
                accumulated += payload.text;
                if (!capturing) {
                  const si = accumulated.indexOf('<!DOCTYPE html>') !== -1
                    ? accumulated.indexOf('<!DOCTYPE html>')
                    : accumulated.indexOf('<html');
                  if (si !== -1) {
                    capturing = true;
                    accumulated = accumulated.slice(si);
                    setActiveStep(2);
                  }
                }
                if (capturing) setHtml(accumulated);
              } else if (eventName === 'done') {
                setActiveStep(3);
                setStatus('done');
                setCloneCount(c => c + 1);
              } else if (eventName === 'error') {
                throw new Error(payload.message);
              }
            } catch (parseErr) {
              // ignore malformed SSE
            }
          }
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setStatusMsg(err.message || 'Something went wrong.');
      setStatus('error');
    }
  }, [url, activeOpts]);

  const cancelClone = () => {
    abortRef.current?.abort();
    setStatus('idle');
    setStatusMsg('');
  };

  const copyHTML = async () => {
    await navigator.clipboard.writeText(html);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadHTML = () => {
    try {
      const hostname = new URL(url).hostname.replace(/\./g, '-');
      const a = document.createElement('a');
      a.href = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
      a.download = `${hostname}-clone.html`;
      a.click();
    } catch {
      const a = document.createElement('a');
      a.href = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
      a.download = 'clone.html';
      a.click();
    }
  };

  const openInTab = () => {
    const blob = new Blob([html], { type: 'text/html' });
    window.open(URL.createObjectURL(blob), '_blank');
  };

  const reset = () => {
    setStatus('idle');
    setHtml('');
    setStatusMsg('');
    setActiveStep(0);
  };

  return (
    <div className="app">
      {/* Background mesh */}
      <div className="bg-mesh" aria-hidden="true">
        <div className="mesh-orb mesh-orb-1" />
        <div className="mesh-orb mesh-orb-2" />
        <div className="mesh-orb mesh-orb-3" />
      </div>

      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <div className="logo-mark">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect x="2" y="2" width="7" height="7" rx="1.5" fill="currentColor" opacity="0.9"/>
                <rect x="11" y="2" width="7" height="7" rx="1.5" fill="currentColor" opacity="0.5"/>
                <rect x="2" y="11" width="7" height="7" rx="1.5" fill="currentColor" opacity="0.5"/>
                <rect x="11" y="11" width="7" height="7" rx="1.5" fill="currentColor" opacity="0.9"/>
              </svg>
            </div>
            <span className="logo-name">Cloner</span>
            <span className="logo-badge">AI</span>
          </div>
          <nav className="header-nav">
            {cloneCount > 0 && (
              <span className="stat-pill">
                <span className="stat-dot" />
                {cloneCount} clone{cloneCount !== 1 ? 's' : ''} generated
              </span>
            )}
          </nav>
        </div>
      </header>

      <main className="main">
        {/* Hero */}
        <section className="hero">
          <h1 className="hero-title">
            Clone any website
            <span className="hero-accent"> instantly</span>
          </h1>
          <p className="hero-sub">
            Paste a URL — the AI visits the page, analyses its design, and produces a pixel-perfect HTML clone.
          </p>
        </section>

        {/* Input card */}
        <div className="input-card">
          <div className="url-field">
            <div className="url-icon">
              <GlobeIcon />
            </div>
            <input
              type="url"
              className="url-input"
              placeholder="https://example.com"
              value={url}
              onChange={e => setUrl(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && status !== 'loading' && startClone()}
              disabled={status === 'loading'}
              autoFocus
            />
            {url && status !== 'loading' && (
              <button className="clear-btn" onClick={() => setUrl('')} aria-label="Clear URL">
                <XIcon />
              </button>
            )}
          </div>

          {/* Example URLs */}
          <div className="examples-row">
            <span className="examples-label">Try:</span>
            {EXAMPLE_URLS.map(u => (
              <button key={u} className="example-chip" onClick={() => setUrl(u)}>
                {u.replace('https://', '')}
              </button>
            ))}
          </div>

          {/* Options */}
          <div className="options-grid">
            {OPTIONS.map(opt => (
              <button
                key={opt.id}
                className={`option-btn ${activeOpts.has(opt.id) ? 'active' : ''}`}
                onClick={() => toggleOpt(opt.id)}
                disabled={status === 'loading'}
              >
                <span className="option-icon">{opt.icon}</span>
                <span className="option-label">{opt.label}</span>
                <span className="option-desc">{opt.desc}</span>
                <span className="option-check">{activeOpts.has(opt.id) ? '✓' : ''}</span>
              </button>
            ))}
          </div>

          {/* Action buttons */}
          <div className="action-row">
            {status === 'loading' ? (
              <button className="clone-btn cancel" onClick={cancelClone}>
                <StopIcon /> Cancel
              </button>
            ) : (
              <button
                className="clone-btn primary"
                onClick={startClone}
                disabled={!url.trim()}
              >
                <SparkleIcon />
                Clone website
                <ArrowIcon />
              </button>
            )}
          </div>
        </div>

        {/* Progress */}
        {status === 'loading' && (
          <div className="progress-card">
            <div className="progress-steps">
              {STEPS.map((step, i) => (
                <div
                  key={step.id}
                  className={`progress-step ${i < activeStep ? 'done' : i === activeStep ? 'active' : 'pending'}`}
                >
                  <div className="step-indicator">
                    {i < activeStep ? (
                      <span className="step-check">✓</span>
                    ) : i === activeStep ? (
                      <span className="step-spinner" />
                    ) : (
                      <span className="step-num">{i + 1}</span>
                    )}
                  </div>
                  <div className="step-info">
                    <span className="step-icon">{step.icon}</span>
                    <span className="step-label">{step.label}</span>
                  </div>
                  {i < STEPS.length - 1 && <div className="step-connector" />}
                </div>
              ))}
            </div>
            <p className="progress-msg">{statusMsg}</p>
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div className="error-card">
            <span className="error-icon">⚠</span>
            <p>{statusMsg}</p>
            <button onClick={reset} className="retry-btn">Try again</button>
          </div>
        )}

        {/* Result */}
        {(status === 'done' || (status === 'loading' && html)) && (
          <div className="result-card">
            {/* Result header */}
            <div className="result-header">
              <div className="result-tabs">
                <button
                  className={`result-tab ${activeTab === 'preview' ? 'active' : ''}`}
                  onClick={() => setActiveTab('preview')}
                >
                  <EyeIcon /> Preview
                </button>
                <button
                  className={`result-tab ${activeTab === 'code' ? 'active' : ''}`}
                  onClick={() => setActiveTab('code')}
                >
                  <CodeIcon /> HTML
                  {html && (
                    <span className="line-count">{html.split('\n').length} lines</span>
                  )}
                </button>
              </div>
              {status === 'done' && (
                <div className="result-actions">
                  <button className="action-btn" onClick={copyHTML}>
                    <CopyIcon />
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                  <button className="action-btn" onClick={downloadHTML}>
                    <DownloadIcon /> Download
                  </button>
                  <button className="action-btn accent" onClick={openInTab}>
                    <ExternalIcon /> Open
                  </button>
                </div>
              )}
            </div>

            {/* Preview / Code */}
            <div className="result-body">
              {activeTab === 'preview' ? (
                <div className="preview-wrap">
                  {status === 'loading' && html && (
                    <div className="preview-loading-bar">
                      <div className="preview-loading-fill" />
                    </div>
                  )}
                  <iframe
                    className="preview-frame"
                    srcDoc={html}
                    sandbox="allow-scripts allow-same-origin"
                    title="Cloned website preview"
                  />
                </div>
              ) : (
                <div className="code-wrap">
                  <pre className="code-block">{html}</pre>
                </div>
              )}
            </div>

            {/* Done footer */}
            {status === 'done' && (
              <div className="result-footer">
                <span className="success-badge">✓ Clone complete</span>
                <span className="result-meta">
                  {(html.length / 1024).toFixed(1)} KB · {html.split('\n').length} lines
                </span>
                <button className="text-btn" onClick={reset}>Clone another →</button>
              </div>
            )}
          </div>
        )}

        {/* Empty state */}
        {status === 'idle' && !html && (
          <div className="empty-state">
            <div className="empty-grid">
              {[...Array(9)].map((_, i) => (
                <div key={i} className="empty-cell" style={{ animationDelay: `${i * 0.1}s` }} />
              ))}
            </div>
            <p className="empty-text">Your clone will appear here</p>
          </div>
        )}
      </main>

      <footer className="footer">
        <p>Powered by Claude AI + web search · API key stays on your server</p>
      </footer>
    </div>
  );
}

// ─── Icon components ──────────────────────────────────────────────────────────

function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M18 6 6 18M6 6l12 12"/>
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M12 5l7 7-7 7"/>
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <rect x="4" y="4" width="16" height="16" rx="2"/>
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
    </svg>
  );
}
