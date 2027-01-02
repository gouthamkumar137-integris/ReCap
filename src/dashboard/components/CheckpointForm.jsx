import { useState } from 'react';
import { CHECKPOINT_LIST_FIELDS } from '../../lib/checkpoint.js';

function createInitialValues(initial = {}) {
  const values = {
    title: initial.title ?? '',
    summary: initial.summary ?? '',
    projectId: initial.projectId ?? '',
    newProjectName: initial.newProjectName ?? '',
  };

  for (const field of CHECKPOINT_LIST_FIELDS) {
    const current = initial[field.key];
    values[field.key] = Array.isArray(current)
      ? current.join('\n')
      : typeof current === 'string'
        ? current
        : '';
  }

  return values;
}

export default function CheckpointForm({
  initialValues,
  projects = [],
  onSubmit,
  onCancel,
  submitLabel = 'Save checkpoint',
  cancelLabel = 'Cancel',
  busy = false,
  error = '',
  notice = '',
  allowCreateProject = true,
}) {
  const [values, setValues] = useState(() => createInitialValues(initialValues));
  const hasProjects = projects.length > 0;
  const defaultProjectId =
    values.projectId || (hasProjects ? projects[0].id : '__new__');
  const usingNewProject = defaultProjectId === '__new__';

  function updateField(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (busy) {
      return;
    }

    onSubmit({
      title: values.title,
      summary: values.summary,
      projectId: usingNewProject ? '__new__' : defaultProjectId,
      newProjectName: usingNewProject ? values.newProjectName : '',
      requirements: values.requirements,
      constraints: values.constraints,
      decisions: values.decisions,
      completedTasks: values.completedTasks,
      pendingTasks: values.pendingTasks,
      unresolvedQuestions: values.unresolvedQuestions,
    });
  }

  return (
    <form className="checkpoint-form" onSubmit={handleSubmit}>
      {notice ? <p className="form-notice">{notice}</p> : null}

      <div className="form-grid">
        <label className="field">
          <span className="field__label">Checkpoint title</span>
          <input
            className="input"
            type="text"
            value={values.title}
            maxLength={140}
            required
            onChange={(event) => updateField('title', event.target.value)}
            placeholder="What does this checkpoint capture?"
          />
        </label>

        <label className="field">
          <span className="field__label">Project</span>
          <select
            className="input"
            value={usingNewProject ? '__new__' : defaultProjectId}
            onChange={(event) =>
              updateField('projectId', event.target.value)
            }
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
            {allowCreateProject || !hasProjects ? (
              <option value="__new__">
                {hasProjects ? 'Create a new project…' : 'Create first project…'}
              </option>
            ) : null}
          </select>
        </label>
      </div>

      {usingNewProject ? (
        <label className="field">
          <span className="field__label">New project name</span>
          <input
            className="input"
            type="text"
            value={values.newProjectName}
            maxLength={80}
            required
            onChange={(event) =>
              updateField('newProjectName', event.target.value)
            }
            placeholder="e.g. Thesis research"
          />
        </label>
      ) : null}

      <label className="field">
        <span className="field__label">Summary</span>
        <textarea
          className="input textarea"
          rows={3}
          value={values.summary}
          maxLength={2000}
          onChange={(event) => updateField('summary', event.target.value)}
          placeholder="Short overview of the conversation state"
        />
      </label>

      <div className="form-grid form-grid--two">
        {CHECKPOINT_LIST_FIELDS.map((field) => (
          <label className="field" key={field.key}>
            <span className="field__label">{field.label}</span>
            <textarea
              className="input textarea"
              rows={4}
              value={values[field.key]}
              onChange={(event) =>
                updateField(field.key, event.target.value)
              }
              placeholder={field.placeholder}
            />
          </label>
        ))}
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
          {busy ? 'Saving…' : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            className="button button--secondary button--inline"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
        ) : null}
      </div>
    </form>
  );
}
