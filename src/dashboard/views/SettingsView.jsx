import { useState } from 'react';
import DashboardIcon from '../components/DashboardIcon.jsx';
import { pluralize } from '../../lib/format.js';

const PRIVACY_NOTES = [
  {
    title: 'Stored only in this browser',
    description:
      "Projects, checkpoints, and pending drafts are saved with chrome.storage.local in this Chrome profile. No ReCap server, account, analytics, or external AI service is involved.",
  },
  {
    title: 'No encryption claimed',
    description:
      'Chrome local extension storage is not encrypted at rest. Anyone with access to this browser profile can read the saved checkpoints, so avoid capturing sensitive secrets.',
  },
  {
    title: 'You control the data',
    description:
      'Edit or delete individual checkpoints in Checkpoints, delete a project and its checkpoints in Projects, or clear everything stored by ReCap below.',
  },
];

export default function SettingsView({ workspace, actions }) {
  const projects = workspace?.projects ?? [];
  const checkpoints = workspace?.checkpoints ?? [];
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleClearAll() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await actions.clearAllData();
      setConfirmClear(false);
      setMessage('All ReCap projects, checkpoints, and pending drafts were removed from this browser profile.');
    } catch (clearError) {
      setError(
        clearError?.message || 'ReCap could not clear local data.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="view">
      <section className="panel privacy-banner">
        <div className="privacy-banner__icon" aria-hidden="true">
          <DashboardIcon name="settings" size={24} />
        </div>
        <div>
          <p className="eyebrow">Privacy status</p>
          <h2>Local-only, not encrypted.</h2>
          <p>
            ReCap currently stores {pluralize(projects.length, 'project')} and{' '}
            {pluralize(checkpoints.length, 'checkpoint')} in Chrome&apos;s local
            extension storage for this profile. Conversation text is only read
            when you click Capture Conversation on a ChatGPT tab.
          </p>
        </div>
      </section>

      <div className="privacy-grid">
        {PRIVACY_NOTES.map((note) => (
          <article className="panel info-card" key={note.title}>
            <h3>{note.title}</h3>
            <p>{note.description}</p>
          </article>
        ))}
      </div>

      <section className="panel danger-zone">
        <div>
          <h2>Clear local ReCap data</h2>
          <p>
            Removes all projects, saved checkpoints, and any pending draft from
            this browser profile. This cannot be undone.
          </p>
        </div>
        {confirmClear ? (
          <div className="confirm-strip" role="alert">
            <span>Delete all ReCap data stored in this browser profile?</span>
            <div className="confirm-strip__actions">
              <button
                type="button"
                className="button button--danger button--inline"
                disabled={busy}
                onClick={handleClearAll}
              >
                {busy ? 'Clearing…' : 'Delete everything'}
              </button>
              <button
                type="button"
                className="button button--secondary button--inline"
                disabled={busy}
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="button button--danger button--inline"
            onClick={() => {
              setMessage('');
              setError('');
              setConfirmClear(true);
            }}
          >
            Clear all local data
          </button>
        )}
      </section>

      {message ? (
        <p className="form-success" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
