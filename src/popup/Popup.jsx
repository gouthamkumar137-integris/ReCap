import { useState } from 'react';
import { stageCaptureForReview } from '../lib/capture-flow.js';
import { openDashboardTab } from '../lib/extension.js';
import { CHECKPOINTS_HASH } from '../lib/messages.js';

const STATUS_COPY = {
  idle: 'Ready to capture the active ChatGPT conversation tab.',
  working:
    'Reading visible messages and building a local draft. The draft is staged locally for review and not saved as a checkpoint yet.',
};

export default function Popup() {
  const [isCapturing, setIsCapturing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [dashboardError, setDashboardError] = useState(false);

  async function handleCapture() {
    if (isCapturing) {
      return;
    }

    setErrorMessage('');
    setDashboardError(false);
    setIsCapturing(true);

    try {
      await stageCaptureForReview();
      const opened = openDashboardTab(undefined, {
        hash: CHECKPOINTS_HASH,
      });

      if (!opened) {
        setErrorMessage(
          'The draft was staged, but ReCap could not open the dashboard. Open the dashboard manually to review it.',
        );
        return;
      }

      if (typeof window !== 'undefined' && typeof window.close === 'function') {
        window.close();
      }
    } catch (error) {
      setErrorMessage(
        error?.message ||
          'ReCap could not capture this conversation. Try again.',
      );
    } finally {
      setIsCapturing(false);
    }
  }

  function handleOpenDashboard() {
    setDashboardError(
      !openDashboardTab(undefined, { hash: CHECKPOINTS_HASH }),
    );
  }

  return (
    <main className="popup">
      <header className="popup__brand">
        <img
          className="popup__logo"
          src="/branding/recap-logo.png"
          alt="ReCap"
          width="1315"
          height="402"
        />
      </header>

      <section className="popup__intro" aria-labelledby="popup-heading">
        <p className="eyebrow">AI Conversation Continuity</p>
        <h1 id="popup-heading">Continue where your last chat stopped.</h1>
        <p className="popup__description">
          Capture the visible messages from your current ChatGPT conversation,
          review a structured draft in the dashboard, and continue in a new
          chat.
        </p>
      </section>

      <div className="popup__actions">
        <button
          type="button"
          className="button button--primary"
          onClick={handleCapture}
          disabled={isCapturing}
          aria-describedby="capture-status"
        >
          {isCapturing ? 'Capturing…' : 'Capture Conversation'}
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={handleOpenDashboard}
          disabled={isCapturing}
        >
          Open dashboard
        </button>
      </div>

      {errorMessage ? (
        <p className="popup__error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {dashboardError ? (
        <p className="popup__error" role="alert">
          The dashboard can only be opened from the installed extension.
        </p>
      ) : null}

      <footer className="popup__status" id="capture-status" role="status">
        <span className="status-dot" aria-hidden="true" />
        <p>
          <strong>
            {isCapturing ? 'Capturing conversation…' : 'Local capture and drafts.'}
          </strong>{' '}
          {isCapturing ? STATUS_COPY.working : STATUS_COPY.idle} Drafts use
          simple local rules, not AI summarization.
        </p>
      </footer>
    </main>
  );
}
