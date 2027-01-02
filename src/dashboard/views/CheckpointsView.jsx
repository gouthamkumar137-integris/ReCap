import { useState } from 'react';
import CheckpointForm from '../components/CheckpointForm.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  CHECKPOINT_LIST_FIELDS,
  DRAFT_NOTICE,
  linesToItems,
} from '../../lib/checkpoint.js';
import { generateContinuationPrompt } from '../../lib/continuation-prompt.js';
import { formatTimestamp, pluralize } from '../../lib/format.js';

function toCheckpointPayload(values, projectId) {
  const payload = {
    projectId,
    title: values.title,
    summary: values.summary,
  };

  for (const field of CHECKPOINT_LIST_FIELDS) {
    payload[field.key] = linesToItems(values[field.key]);
  }

  return payload;
}

function describeError(error, fallback) {
  return error?.message || fallback;
}

export default function CheckpointsView({ workspace, actions }) {
  const projects = workspace?.projects ?? [];
  const checkpoints = workspace?.checkpoints ?? [];
  const pendingDraft = workspace?.pendingDraft ?? null;
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));

  const [selectedId, setSelectedId] = useState('');
  const [formMode, setFormMode] = useState('none');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [draftError, setDraftError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [confirmDiscardDraft, setConfirmDiscardDraft] = useState(false);
  const [promptCheckpointId, setPromptCheckpointId] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [notice, setNotice] = useState('');

  const activeCheckpoint =
    checkpoints.find((checkpoint) => checkpoint.id === selectedId) ??
    checkpoints[0] ??
    null;
  const activeProject = activeCheckpoint
    ? projects.find((project) => project.id === activeCheckpoint.projectId) ??
      null
    : null;
  const promptIsOpen =
    activeCheckpoint && promptCheckpointId === activeCheckpoint.id;
  const prompt = promptIsOpen
    ? generateContinuationPrompt(activeCheckpoint, activeProject)
    : '';

  async function resolveProjectId(values) {
    if (values.projectId !== '__new__') {
      return values.projectId;
    }

    const project = await actions.addProject({
      name: values.newProjectName,
    });
    return project.id;
  }

  async function handleDraftSubmit(values) {
    if (busy) {
      return;
    }

    setDraftError('');
    setBusy(true);
    try {
      const projectId = await resolveProjectId(values);
      const saved = await actions.addCheckpoint({
        ...toCheckpointPayload(values, projectId),
        source: pendingDraft?.source ?? null,
      });

      await actions.discardPendingDraft();
      setSelectedId(saved.id);
      setFormMode('none');
      setConfirmDiscardDraft(false);
      setNotice('Draft saved as a checkpoint.');
    } catch (error) {
      setDraftError(
        describeError(error, 'ReCap could not save this draft.'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckpointSubmit(values) {
    if (busy) {
      return;
    }

    setFormError('');
    setBusy(true);
    try {
      const projectId = await resolveProjectId(values);
      const payload = toCheckpointPayload(values, projectId);

      if (formMode === 'edit' && activeCheckpoint) {
        await actions.editCheckpoint(activeCheckpoint.id, payload);
        setNotice('Checkpoint updated.');
      } else {
        const saved = await actions.addCheckpoint(payload);
        setSelectedId(saved.id);
        setNotice('Checkpoint created.');
      }

      setFormMode('none');
      setPromptCheckpointId('');
    } catch (error) {
      setFormError(
        describeError(error, 'ReCap could not save this checkpoint.'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscardDraft() {
    setDraftError('');
    setBusy(true);
    try {
      await actions.discardPendingDraft();
      setConfirmDiscardDraft(false);
      setNotice('Pending draft discarded.');
    } catch (error) {
      setDraftError(
        describeError(error, 'ReCap could not discard the draft.'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(checkpointId) {
    setDeleteError('');
    setNotice('');
    setBusy(true);
    try {
      await actions.removeCheckpoint(checkpointId);
      if (selectedId === checkpointId) {
        setSelectedId('');
      }
      if (promptCheckpointId === checkpointId) {
        setPromptCheckpointId('');
      }
      setConfirmDeleteId('');
      setNotice('Checkpoint deleted.');
    } catch (error) {
      setDeleteError(
        describeError(error, 'ReCap could not delete this checkpoint.'),
      );
    } finally {
      setBusy(false);
    }
  }

  function selectCheckpoint(checkpointId) {
    setSelectedId(checkpointId);
    setFormMode('none');
    setPromptCheckpointId('');
    setCopyStatus('');
    setConfirmDeleteId('');
    setDeleteError('');
  }

  async function handleCopyPrompt() {
    setCopyStatus('');
    try {
      if (
        typeof navigator === 'undefined' ||
        typeof navigator.clipboard?.writeText !== 'function'
      ) {
        throw new Error('Clipboard API unavailable');
      }

      await navigator.clipboard.writeText(prompt);
      setCopyStatus('Copied to clipboard.');
    } catch {
      setCopyStatus(
        'Could not copy automatically. Select the prompt text and copy it manually.',
      );
    }
  }

  return (
    <div className="view">
      {notice ? (
        <p className="form-success" role="status">
          {notice}
        </p>
      ) : null}

      {pendingDraft ? (
        <section className="panel review-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Captured draft</p>
              <h2>Review before saving</h2>
            </div>
            <span className="preview-badge">
              <span
                className="status-dot status-dot--warning"
                aria-hidden="true"
              />
              Draft · not saved
            </span>
          </div>
          <p className="section-note">
            {pendingDraft.notice || DRAFT_NOTICE}{' '}
            {pendingDraft.source?.messageCount
              ? `Extracted from ${pluralize(pendingDraft.source.messageCount, 'visible message')}.`
              : ''}{' '}
            Nothing is saved as a checkpoint until you choose Save checkpoint.
          </p>

          <CheckpointForm
            key={`draft-${pendingDraft.pendingSavedAt ?? pendingDraft.generatedAt ?? pendingDraft.title}`}
            initialValues={pendingDraft}
            projects={projects}
            onSubmit={handleDraftSubmit}
            onCancel={() => setConfirmDiscardDraft(true)}
            cancelLabel="Discard draft"
            submitLabel="Save checkpoint to project"
            busy={busy}
            error={draftError}
          />

          {confirmDiscardDraft ? (
            <div className="confirm-strip" role="alert">
              <span>Discard this captured draft without saving it?</span>
              <div className="confirm-strip__actions">
                <button
                  type="button"
                  className="button button--danger button--inline"
                  disabled={busy}
                  onClick={handleDiscardDraft}
                >
                  Discard draft
                </button>
                <button
                  type="button"
                  className="button button--secondary button--inline"
                  disabled={busy}
                  onClick={() => setConfirmDiscardDraft(false)}
                >
                  Keep reviewing
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="section-heading">
        <div>
          <p className="eyebrow">Saved checkpoints</p>
          <h2>
            {checkpoints.length > 0
              ? pluralize(checkpoints.length, 'checkpoint')
              : 'Your checkpoint history'}
          </h2>
        </div>
        {formMode === 'none' ? (
          <button
            type="button"
            className="button button--secondary button--inline"
            onClick={() => {
              setFormMode('new');
              setFormError('');
              setNotice('');
              setPromptCheckpointId('');
            }}
          >
            New checkpoint
          </button>
        ) : null}
      </div>

      {formMode === 'new' ? (
        <section className="panel form-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Manual entry</p>
              <h2>New checkpoint</h2>
            </div>
          </div>
          <CheckpointForm
            key="new-checkpoint"
            initialValues={{ projectId: projects[0]?.id ?? '__new__' }}
            projects={projects}
            onSubmit={handleCheckpointSubmit}
            onCancel={() => {
              setFormMode('none');
              setFormError('');
            }}
            submitLabel="Save checkpoint"
            busy={busy}
            error={formError}
          />
        </section>
      ) : null}

      {formMode === 'edit' && activeCheckpoint ? (
        <section className="panel form-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Editing</p>
              <h2>{activeCheckpoint.title}</h2>
            </div>
          </div>
          <CheckpointForm
            key={`edit-${activeCheckpoint.id}`}
            initialValues={activeCheckpoint}
            projects={projects}
            onSubmit={handleCheckpointSubmit}
            onCancel={() => {
              setFormMode('none');
              setFormError('');
            }}
            submitLabel="Save changes"
            busy={busy}
            error={formError}
          />
        </section>
      ) : null}

      {checkpoints.length === 0 ? (
        pendingDraft ? null : (
          <EmptyState
            icon="checkpoints"
            eyebrow="Checkpoints"
            title="No checkpoints yet"
            description="Capture a ChatGPT conversation from the ReCap popup to review a generated draft here, or create a checkpoint manually."
            footnote="Checkpoints are saved only after you review and confirm them."
          />
        )
      ) : (
        <div className="checkpoint-layout">
          <ul className="checkpoint-list" aria-label="Saved checkpoints">
            {checkpoints.map((checkpoint) => {
              const isActive = activeCheckpoint?.id === checkpoint.id;

              return (
                <li key={checkpoint.id}>
                  <button
                    type="button"
                    className={
                      isActive
                        ? 'checkpoint-item checkpoint-item--active'
                        : 'checkpoint-item'
                    }
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => selectCheckpoint(checkpoint.id)}
                  >
                    <span className="checkpoint-item__title">
                      {checkpoint.title}
                    </span>
                    <span className="checkpoint-item__meta">
                      {projectNames.get(checkpoint.projectId) ??
                        'Unknown project'}{' '}
                      · {formatTimestamp(checkpoint.updatedAt)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {activeCheckpoint ? (
            <section className="panel checkpoint-detail">
              <div className="checkpoint-detail__header">
                <div>
                  <p className="eyebrow">
                    {projectNames.get(activeCheckpoint.projectId) ??
                      'Unknown project'}
                  </p>
                  <h2>{activeCheckpoint.title}</h2>
                  <p className="meta-line">
                    Updated {formatTimestamp(activeCheckpoint.updatedAt)}
                    {activeCheckpoint.source?.messageCount
                      ? ` · Captured from ${pluralize(activeCheckpoint.source.messageCount, 'message')}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="card-actions">
                <button
                  type="button"
                  className="button button--primary button--inline"
                  onClick={() => {
                    setPromptCheckpointId(
                      promptIsOpen ? '' : activeCheckpoint.id,
                    );
                    setCopyStatus('');
                  }}
                >
                  {promptIsOpen
                    ? 'Hide continuation prompt'
                    : 'Generate continuation prompt'}
                </button>
                <button
                  type="button"
                  className="button button--secondary button--inline"
                  disabled={busy}
                  onClick={() => {
                    setFormMode('edit');
                    setFormError('');
                    setNotice('');
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="button button--ghost button--inline"
                  disabled={busy}
                  onClick={() => setConfirmDeleteId(activeCheckpoint.id)}
                >
                  Delete
                </button>
              </div>

              {confirmDeleteId === activeCheckpoint.id ? (
                <div className="confirm-strip" role="alert">
                  <span>
                    Delete this checkpoint? This cannot be undone.
                  </span>
                  <div className="confirm-strip__actions">
                    <button
                      type="button"
                      className="button button--danger button--inline"
                      disabled={busy}
                      onClick={() => handleDelete(activeCheckpoint.id)}
                    >
                      Delete checkpoint
                    </button>
                    <button
                      type="button"
                      className="button button--secondary button--inline"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId('')}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}

              {deleteError ? (
                <p className="form-error" role="alert">
                  {deleteError}
                </p>
              ) : null}

              {promptIsOpen ? (
                <div className="prompt-box">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Continuation prompt</p>
                      <h3>Ready to paste into a new chat</h3>
                    </div>
                    <button
                      type="button"
                      className="button button--secondary button--inline"
                      onClick={handleCopyPrompt}
                    >
                      Copy prompt
                    </button>
                  </div>
                  <textarea
                    className="input textarea prompt-output"
                    readOnly
                    rows={14}
                    value={prompt}
                    aria-label="Continuation prompt"
                  />
                  {copyStatus ? (
                    <p
                      className={
                        copyStatus.startsWith('Could not')
                          ? 'form-error'
                          : 'form-success'
                      }
                      role="status"
                    >
                      {copyStatus}
                    </p>
                  ) : null}
                  <p className="section-note">
                    Empty sections are omitted automatically. Review the prompt
                    for accuracy before pasting it into another conversation.
                  </p>
                </div>
              ) : null}

              <div className="checkpoint-detail__body">
                {activeCheckpoint.summary ? (
                  <section>
                    <h3>Summary</h3>
                    <p className="detail-summary">{activeCheckpoint.summary}</p>
                  </section>
                ) : null}

                {CHECKPOINT_LIST_FIELDS.map((field) => {
                  const items = activeCheckpoint[field.key] ?? [];
                  if (items.length === 0) {
                    return null;
                  }

                  return (
                    <section key={field.key}>
                      <h3>{field.label}</h3>
                      <ul className="detail-list">
                        {items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </section>
                  );
                })}

                {!activeCheckpoint.summary &&
                CHECKPOINT_LIST_FIELDS.every(
                  (field) => (activeCheckpoint[field.key] ?? []).length === 0,
                ) ? (
                  <p className="section-note">
                    This checkpoint has no summary or structured details yet.
                    Use Edit to add them.
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
