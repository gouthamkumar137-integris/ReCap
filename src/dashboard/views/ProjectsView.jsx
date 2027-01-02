import { useState } from 'react';
import EmptyState from '../components/EmptyState.jsx';
import { formatTimestamp, pluralize } from '../../lib/format.js';

export default function ProjectsView({ workspace, actions }) {
  const projects = workspace?.projects ?? [];
  const checkpoints = workspace?.checkpoints ?? [];
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [actionError, setActionError] = useState('');

  async function handleCreate(event) {
    event.preventDefault();
    if (busy) {
      return;
    }

    setError('');
    setBusy(true);
    try {
      await actions.addProject({ name, description });
      setName('');
      setDescription('');
    } catch (submitError) {
      setError(
        submitError?.message || 'ReCap could not create that project.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(projectId) {
    setActionError('');
    setBusy(true);
    try {
      await actions.removeProject(projectId);
      setConfirmDeleteId('');
    } catch (deleteError) {
      setActionError(
        deleteError?.message || 'ReCap could not delete that project.',
      );
    } finally {
      setBusy(false);
    }
  }

  function checkpointCountFor(projectId) {
    return checkpoints.filter(
      (checkpoint) => checkpoint.projectId === projectId,
    ).length;
  }

  return (
    <div className="view">
      <section className="panel form-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">New project</p>
            <h2>Create a project</h2>
          </div>
        </div>
        <form className="project-form" onSubmit={handleCreate}>
          <div className="form-grid form-grid--project">
            <label className="field">
              <span className="field__label">Project name</span>
              <input
                className="input"
                type="text"
                value={name}
                maxLength={80}
                required
                placeholder="e.g. Thesis research"
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Description (optional)</span>
              <input
                className="input"
                type="text"
                value={description}
                maxLength={500}
                placeholder="A short note about this work"
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>
          </div>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="form-actions">
            <button
              type="submit"
              className="button button--primary button--inline"
              disabled={busy}
            >
              {busy ? 'Saving…' : 'Create project'}
            </button>
          </div>
        </form>
      </section>

      {actionError ? (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState
          icon="projects"
          eyebrow="Projects"
          title="No projects yet"
          description="Projects group related checkpoints so each piece of work keeps one clear history. Create a project above, or create one while reviewing a captured draft."
          footnote="Every saved checkpoint belongs to a project."
        />
      ) : (
        <ul className="card-list">
          {projects.map((project) => {
            const count = checkpointCountFor(project.id);
            const isConfirming = confirmDeleteId === project.id;

            return (
              <li className="panel project-card" key={project.id}>
                <div className="project-card__body">
                  <h3>{project.name}</h3>
                  {project.description ? (
                    <p className="project-card__description">
                      {project.description}
                    </p>
                  ) : null}
                  <p className="meta-line">
                    {pluralize(count, 'checkpoint')} · Created{' '}
                    {formatTimestamp(project.createdAt)}
                  </p>
                  {isConfirming ? (
                    <div className="confirm-strip" role="alert">
                      <span>
                        Delete this project and its {pluralize(count, 'checkpoint')}?
                        This cannot be undone.
                      </span>
                      <div className="confirm-strip__actions">
                        <button
                          type="button"
                          className="button button--danger button--inline"
                          disabled={busy}
                          onClick={() => handleDelete(project.id)}
                        >
                          Delete project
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
                  ) : (
                    <div className="card-actions">
                      <a
                        className="button button--secondary button--inline"
                        href="#/checkpoints"
                      >
                        View checkpoints
                      </a>
                      <button
                        type="button"
                        className="button button--ghost button--inline"
                        onClick={() => setConfirmDeleteId(project.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
